const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function client(path = 'lib/contentStore.ts') {
  const storage = new Map();
  const writes = [];
  const requests = [];
  let respond = async () => { throw new TypeError('offline'); };
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(code, {
    exports, require: name => name === './authSync' ? { getStoredToken: () => 'admin-test-token' } : require(name),
    window: {}, localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => { writes.push(key); storage.set(key, value); } },
    AbortSignal, JSON, Date, Error, TypeError,
    fetch: async (url, options) => { requests.push({ url, options }); return respond(url, options); },
  });
  return { api: exports, storage, writes, requests, respond: handler => { respond = handler; } };
}
const reply = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) });
const payload = { action: 'upsert_content', type: 'news', idempotencyKey: 'retry-key-1', content: { title: 'Real title', summary: 'Summary', bodyMarkdown: '## Real content', status: 'draft' } };

test('failed save never writes an optimistic local publication and sends retry identity', async () => {
  const c = client();
  c.respond(async () => reply({ ok: false, error: { message: 'database unavailable' } }, 503));
  const result = await c.api.adminUpsertContent(payload);
  assert.equal(result.ok, false);
  assert.match(result.message, /database unavailable/);
  assert.equal(c.writes.length, 0);
  assert.equal(c.requests[0].options.headers['Idempotency-Key'], 'retry-key-1');
  assert.equal(c.requests[0].options.headers.Authorization, 'Bearer admin-test-token');
});
test('HTTP 200 with application error is still a failed save', async () => {
  const c = client(); c.respond(async () => reply({ ok: false, error: 'not saved' }));
  assert.equal((await c.api.adminUpsertContent(payload)).ok, false);
  assert.equal(c.writes.length, 0);
});
test('PHP source or static HTML cannot masquerade as a working backend', async () => {
  const c = client(); c.respond(async () => ({ ok: true, status: 200, text: async () => '<?php echo "not executed";' }));
  assert.equal((await c.api.adminUpsertContent(payload)).ok, false);
  assert.equal(c.writes.length, 0);
});
test('a deliberately empty server collection stays empty, including cached reads', async () => {
  const c = client(); c.respond(async () => reply({ ok: true, data: { blogPosts: [], newsArticles: [], categories: [] } }));
  const store = await c.api.fetchContentStore();
  assert.equal(store.source, 'mysql');
  assert.equal(store.blogPosts.length, 0); assert.equal(store.newsArticles.length, 0);
  assert.equal(c.api.getLocalContentStore().blogPosts.length, 0);
});
test('admin drafts can be returned by the server but are never cached as public articles', async () => {
  const c = client();
  c.respond(async () => reply({ ok: true, data: { blogPosts: [{ id: 'draft', status: 'draft' }, { id: 'public', status: 'published' }], newsArticles: [] } }));
  const store = await c.api.fetchContentStore(); assert.equal(store.blogPosts.length, 2);
  assert.deepEqual(JSON.parse(c.storage.get('roham_cms_blog_posts_v2')).map(item => item.id), ['public']);
});
test('unavailable API never resurrects previously cached news in public lists', async () => {
  const c = client();
  c.storage.set('roham_cms_news_articles_v2', JSON.stringify([{ id: 'deleted-news', status: 'published' }]));
  const store = await c.api.fetchContentStore();
  assert.equal(store.source, 'unavailable');
  assert.equal(store.newsArticles.length, 0);
  assert.equal(store.blogPosts.length, 0);
  assert.ok(store.error);
});
test('empty authoritative server response replaces an old nonempty news cache', async () => {
  const c = client();
  c.storage.set('roham_cms_news_articles_v2', JSON.stringify([{ id: 'deleted-news', status: 'published' }]));
  c.respond(async () => reply({ ok: true, data: { blogPosts: [], newsArticles: [], categories: [] } }));
  assert.equal((await c.api.fetchContentStore()).newsArticles.length, 0);
  assert.deepEqual(JSON.parse(c.storage.get('roham_cms_news_articles_v2')), []);
});
test('failed delete does not update cache or report success', async () => {
  const c = client(); c.storage.set('roham_cms_blog_posts_v2', JSON.stringify([{ id: 'article', status: 'published' }]));
  const result = await c.api.adminDeleteBlogPost('article');
  assert.equal(result.ok, false); assert.equal(result.blogPosts[0].id, 'article');
  assert.equal(c.storage.get('roham_cms_blog_posts_v2').includes('article'), true);
});
test('generation returns an actionable failure when PHP is unavailable', async () => {
  const c = client('lib/publisher.ts'); c.respond(async () => ({ ok: true, status: 200, text: async () => '<html>PHP unavailable</html>' }));
  await assert.rejects(c.api.generatePublisherDraft({ type: 'news', sourceType: 'markdown', markdownContent: 'source', categoryId: 'security-alerts', sourceUrl: '' }), /PHP/);
});
test('generation refuses an incomplete success response before it reaches the editor', async () => {
  const c = client('lib/publisher.ts'); c.respond(async () => reply({ ok: true, draft: null }));
  await assert.rejects(c.api.generatePublisherDraft({ type: 'news' }), /ناقص/);
});
