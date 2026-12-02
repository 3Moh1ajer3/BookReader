const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { execFileSync } = require("node:child_process");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ROOT = path.resolve(__dirname, "../..");
const cache = new Map();
function load(file) {
  file = path.resolve(ROOT, file);
  if (cache.has(file)) return cache.get(file);
  const exports = {}; cache.set(file, exports);
  const native = createRequire(file);
  const resolve = name => {
    if (name.startsWith(".") || name.startsWith("@/")) {
      const target = name.startsWith("@/") ? path.join(ROOT, name.slice(2)) : path.resolve(path.dirname(file), name);
      for (const extension of [".tsx", ".ts"]) if (fs.existsSync(target + extension)) return load(target + extension);
    }
    return native(name);
  };
  const result = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  vm.runInNewContext(result.outputText, { exports, require: resolve, Map, URLSearchParams });
  return exports;
}
const { ReaderMarkdown, safeReaderUrl } = load("components/ReaderMarkdown.tsx");
const render = content => renderToStaticMarkup(React.createElement(ReaderMarkdown, { content, theme: "light", renderText: text => text, onImage() {} }));

test("Persian Markdown headings at every level, CRLF and nested formatting render structurally", () => {
  const html = render("# عنوان\r\nمتن **پررنگ و *تأکید***\r\n\r\n##### عنوان پنجم\n###### عنوان ششم\n\n> نقل قول\n>\n> - مورد\n>   - زیرمورد");
  assert.match(html, /<h1[^>]*>عنوان<\/h1>/);
  assert.match(html, /<h5[^>]*>عنوان پنجم<\/h5>/);
  assert.match(html, /<h6[^>]*>عنوان ششم<\/h6>/);
  assert.match(html, /<strong>پررنگ و <em>تأکید<\/em><\/strong>/);
  assert.match(html, /<blockquote/); assert.match(html, /<ul/);
});
test("GFM tables keep empty cells and code stays LTR without changing preprocessor directives", () => {
  const html = render("| نام | کد |\n| --- | --- |\n| مقدار | |\n\n~~~c\n#include <stdio.h>\n#define VALUE 1\n~~~\n\nمتن `x < y` پایان");
  assert.match(html, /<table dir="ltr" class="font-mono/);
  assert.match(html, /<td[^>]*><\/td>/);
  assert.match(html, /#include|#<\/span>include/);
  assert.match(html, /<code[^>]*dir="ltr"/);
  assert.doesNotMatch(html, /<h1[^>]*>include/);
});
test("Markdown cannot inject raw HTML or dangerous links", () => {
  const html = render('<script>alert(1)</script>\n\n[link](javascript:alert%281%29)\n\n![x](data:text/html,bad)');
  assert.doesNotMatch(html, /<script|href="javascript|src="data:/);
  assert.equal(safeReaderUrl("//untrusted.example/image"), undefined);
  assert.equal(safeReaderUrl("java\nscript:alert(1)"), undefined);
  assert.equal(safeReaderUrl("jav&#x61;script:alert(1)"), undefined);
  assert.equal(safeReaderUrl("/books/a/1.png"), "/books/a/1.png");
});
test("editions match by stable chapter identity rather than array order", () => {
  const { correspondingChapter, editionsOf, readerUrl } = load("lib/bookCatalog.ts");
  const edition = { id: "fa", workId: "work", chapters: [{id:"intro"}, {id:"fa-two",canonicalId:"two"}] };
  assert.equal(correspondingChapter({ id:"two" }, edition).id, "fa-two");
  assert.equal(editionsOf([edition, {id:"other"}], edition).length,1);
  assert.equal(readerUrl("new-book", "a b"), "/book?book=new-book&chapter=a+b");
});
test("library cards come from the catalog and include an unrelated new book", () => {
  const { ReaderLibraryHome } = load("components/ReaderLibraryHome.tsx");
  const first = {id:"alpha",title:"Alpha book",author:"Writer",description:"First book",language:"en",coverGradient:"from-slate-900",chapters:[{id:"one",title:"One",content:"text",readingTimeMinutes:1}]};
  const second = {...first,id:"beta",title:"کتاب تازه",language:"fa"};
  const html=renderToStaticMarkup(React.createElement(ReaderLibraryHome,{book:first,books:[first,second],preferences:{theme:"light"},highlightsCount:0,savedWordsCount:0}));
  assert.match(html,/Alpha book/); assert.match(html,/کتاب تازه/);
  assert.doesNotMatch(html,/From Day Zero/);
});
test("three editions appear as one work card and keep the selected edition", () => {
  const { groupBooks } = load("lib/bookCatalog.ts");
  const { ReaderLibraryHome } = load("components/ReaderLibraryHome.tsx");
  const base = {workId:"shared",author:"Writer",description:"Book",coverGradient:"from-slate-900",chapters:[{id:"one",title:"One",content:"text",readingTimeMinutes:1}]};
  const books = [{...base,id:"en",title:"Original",language:"en"},{...base,id:"fa",title:"ترجمه فارسی",language:"fa"},{...base,id:"fa-alt",title:"ترجمه دوم",language:"fa"}];
  const groups = groupBooks(books,"fa-alt");
  assert.equal(groups.length,1); assert.equal(groups[0].editions.length,3); assert.equal(groups[0].book.id,"fa-alt");
  const html=renderToStaticMarkup(React.createElement(ReaderLibraryHome,{book:books[2],books,preferences:{theme:"light"},highlightsCount:0,savedWordsCount:0}));
  assert.equal((html.match(/<h2\b/g)||[]).length,1);
  assert.match(html,/ترجمه دوم/);
});
test("a long chapter keeps DOM size bounded instead of wrapping every word", () => {
  const { ChapterViewer } = load("components/ChapterViewer.tsx");
  const content = "security research ".repeat(6000);
  const html = renderToStaticMarkup(React.createElement(ChapterViewer, {
    chapter:{id:"long",title:"Long chapter",content,readingTimeMinutes:50},bookId:"test",highlights:[],
    preferences:{theme:"light",fontSize:18,lineHeight:1.8,fontFamily:"sans",contentWidth:"normal",tapToTranslate:true},
    onWordClick(){},onSelectionAction(){}
  }));
  assert.ok((html.match(/<span\b/g)||[]).length < 30);
  assert.ok(html.includes(content));
});
test("pipeline validates output boundaries and duplicate chapters", () => {
  const { validateBookConfig } = require("../pipeline/lib/common");
  const config = { id:"test", source:{chapters:[{id:"one",file:"chapter1",title:"One",pages:[1,2]}]}, output:{ book:{id:"test",title:"Test",language:"en"}, exportName:"TEST_BOOK",chapterDir:"../outside",indexFile:"data/test.ts" } };
  assert.throws(() => validateBookConfig(config), /inside data/);
  config.output.chapterDir = "data/books/test";
  config.source.chapters.push({...config.source.chapters[0]});
  assert.throws(() => validateBookConfig(config), /duplicate/i);
});

function fixturePdf() {
  const stream = "BT /F1 18 Tf 30 170 Td (Test heading) Tj /F1 12 Tf 0 -30 Td (A paragraph of selectable book text for extraction.) Tj 0 -20 Td (Another line to verify repeatable PDF import.) Tj ET";
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let pdf = "%PDF-1.4\n", offsets=[0];
  objects.forEach((object,index) => {offsets.push(Buffer.byteLength(pdf));pdf+=`${index+1} 0 obj\n${object}\nendobj\n`;});
  const xref=Buffer.byteLength(pdf); pdf+=`xref\n0 8\n0000000000 65535 f \n${offsets.slice(1).map(offset=>String(offset).padStart(10,"0")+" 00000 n ").join("\n")}\ntrailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}
test("a second PDF can be initialized, extracted, built, registered and rebuilt without UI edits", {timeout:120000}, () => {
  const tempRoot=path.join(ROOT,"tmp_books");fs.mkdirSync(tempRoot,{recursive:true});
  const fixture=fs.mkdtempSync(path.join(tempRoot,"pipeline-test-"));
  try {
    fs.cpSync(path.join(ROOT,"scripts/pipeline"),path.join(fixture,"scripts/pipeline"),{recursive:true});
    fs.mkdirSync(path.join(fixture,"data"));
    fs.writeFileSync(path.join(fixture,"books.config.json"),JSON.stringify({books:[]}));
    fs.writeFileSync(path.join(fixture,"data/sampleBooks.ts"),'export const SAMPLE_BOOKS = [\n];\n');
    fs.writeFileSync(path.join(fixture,"fixture.pdf"),fixturePdf());
    const run=(script,args=[])=>execFileSync(process.execPath,[`scripts/pipeline/${script}.js`,...args],{cwd:fixture,encoding:"utf8",timeout:60000});
    run("initBook",["--id","test-book","--pdf","fixture.pdf","--title","Test","--author","Author"]);
    run("extractPdf",["--book","test-book"]);
    const markdown=fs.readFileSync(path.join(fixture,"tmp_books/test-book/chapter1.md"),"utf8");
    assert.match(markdown,/selectable book text/); assert.match(markdown,/source-page:2/);
    run("buildBook",["--book","test-book","--reviewed","--register"]);
    const chapterFile=path.join(fixture,"data/books/test-book/chapter1.ts");
    const first=fs.readFileSync(chapterFile,"utf8");
    assert.match(first,/sourcePages: \[1,2\]/);
    assert.match(first,/contentUrl: /);
    assert.doesNotMatch(first,/selectable book text/);
    assert.match(JSON.parse(fs.readFileSync(path.join(fixture,"public/books/test-book/chapters/chapter1.json"),"utf8")).content,/selectable book text/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(fixture,"public/books/test-book/search.json"),"utf8")).chapters.length,1);
    run("validateBook",["--dir","data/books/test-book"]);
    run("buildBook",["--book","test-book","--reviewed","--register"]);
    assert.equal(fs.readFileSync(chapterFile,"utf8"),first);
    const registry = fs.readFileSync(path.join(fixture,"data/sampleBooks.ts"),"utf8");
    assert.equal(registry.match(/TEST_BOOK_BOOK,/g).length,1);
    assert.match(registry,/^import /);
    assert.equal(ts.transpileModule(registry,{reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2020}}).diagnostics.length,0);
    const config=JSON.parse(fs.readFileSync(path.join(fixture,"books.config.json"),"utf8"));
    config.books[0].source.mode="facsimile";
    fs.writeFileSync(path.join(fixture,"books.config.json"),JSON.stringify(config));
    run("extractPdf",["--book","test-book"]);
    assert.equal(fs.readFileSync(path.join(fixture,"public/books/test-book/pages/1.png")).subarray(1,4).toString(),"PNG");
    fs.copyFileSync(path.join(fixture,"public/books/test-book/pages/1.png"), path.join(tempRoot,"reader-import-preview.png"));
    assert.match(fs.readFileSync(path.join(fixture,"tmp_books/test-book/chapter1.md"),"utf8"),/!\[صفحه 2\]/);
    // Existing published ids are retained when the corresponding manifest omitted them.
    config.books[0].source.chapters[0].id=undefined;
    fs.writeFileSync(path.join(fixture,"books.config.json"),JSON.stringify(config));
    run("buildBook",["--book","test-book","--reviewed"]);
    assert.match(fs.readFileSync(chapterFile,"utf8"),/id: "ch-1"/);
  } finally {
    assert.ok(path.resolve(fixture).startsWith(path.resolve(tempRoot)+path.sep));
    fs.rmSync(fixture,{recursive:true,force:true});
  }
});
