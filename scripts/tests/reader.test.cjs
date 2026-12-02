const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(path) {
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require, Map, JSON, Error });
  return exports;
}
const text = load('lib/readerText.ts');
const backup = load('lib/exportImport.ts');
test('Persian and Arabic spelling, marks and half-spaces match', () => {
  assert.equal(text.matchesSearch('كتاب امنيت سایبری و یادداشت‌ها', 'کتاب امنیت یادداشت ها'), true);
  assert.equal(text.matchesSearch('hello world', 'world missing'), false);
});
test('repeated quote keeps its selected occurrence and survives text inserted before it', () => {
  const source = 'first quote then second quote end';
  const anchor = { start: 24, end: 29, prefix: 'second ', suffix: ' end' };
  assert.equal(text.locateQuote(source, 'quote', anchor), 24);
  assert.equal(text.locateQuote('intro ' + source, 'quote', anchor), 30);
  assert.equal(text.locateQuote(source, 'missing', anchor), -1);
  assert.equal(text.locateQuote(source, 'quote'), 6);
});
test('normalized search maps a result back to original text offsets', () => {
  const source = 'یک كِتاب و یادداشت‌ها';
  const result = text.findSearchRange(source, 'کتاب');
  assert.equal(source.slice(result.start, result.end), 'كِتاب');
});
test('import refuses incomplete words instead of crashing CSV and search later', () => {
  assert.throws(() => backup.parseImportPayload(JSON.stringify({ type: 'reader-library', savedWords: [{ id:'1', word:'word', savedAt:'now' }] })));
});
test('backup roundtrip preserves selected occurrence and source identifiers', () => {
  const h = { id:'h1',bookId:'en',chapterId:'ch-1',text:'quote',color:'yellow',createdAt:'now',anchor:{start:24,end:29,prefix:'second ',suffix:' end'} };
  const w = { id:'w1',word:'word',translation:'واژه',explanation:'',bookTitle:'Book',bookId:'en',chapterId:'ch-1',savedAt:'now' };
  const result = backup.parseImportPayload(JSON.stringify(backup.buildExportPayload([h],[w])));
  assert.equal(result.highlights[0].anchor.start,24);
  assert.equal(result.savedWords[0].chapterId,'ch-1');
});
test('merge does not duplicate repeated ids inside an imported backup', () => {
  const result = backup.mergeById([{id:'a',value:1}], [{id:'a',value:2},{id:'b'},{id:'b'}]);
  assert.equal(result.length,2); assert.equal(result[0].value,1);
});


test('newer cloud edits replace older local notes without duplicating ids', () => {
  const result = backup.mergeById([{ id:'a', note:'old', updatedAt:'2026-01-01T00:00:00Z' }], [{ id:'a', note:'edited', updatedAt:'2026-02-01T00:00:00Z' }]);
  assert.equal(result.length,1); assert.equal(result[0].note,'edited');
});
test('malformed anchors and future backups are rejected', () => {
  assert.throws(() => backup.parseImportPayload(JSON.stringify({type:'reader-library',version:99})));
  assert.throws(() => backup.parseImportPayload(JSON.stringify({type:'reader-library',highlights:'broken'})));
});

test('a missing saved quote never degrades into highlighting its first common word', () => {
  assert.equal(text.quoteRange({ textContent:'known text' }, 'known missing'), null);
});

const interaction = load('lib/readerInteraction.ts');
test('delegated word lookup keeps technical names and returns no Persian token', () => {
  assert.equal(interaction.wordAtOffset('Learn Attack-Surface now', 10).word, 'Attack-Surface');
  assert.equal(interaction.wordAtOffset('متن فارسی', 2), null);
});
test('bidi isolation leaves boundary punctuation in the Persian stream', () => {
  const source = 'بررسی (Attack Surface) و تحلیل.';
  const runs = interaction.bidiRuns(source, true);
  assert.equal(runs.map(run => run.text).join(''), source);
  assert.equal(runs.find(run => run.ltr).text, 'Attack Surface');
  assert.equal(runs[0].text, 'بررسی (');
  assert.equal(interaction.bidiRuns('many English words here', false).length, 1);
});
