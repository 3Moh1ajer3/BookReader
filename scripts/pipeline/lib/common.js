// Shared helpers for the book pipeline scripts.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..", "..");

function readConfig() {
  const cfgPath = path.join(ROOT, "books.config.json");
  if (!fs.existsSync(cfgPath)) {
    console.error("books.config.json not found at repo root.");
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(cfgPath, "utf8").replace(/^\uFEFF/, ""));
}

function getBook(config, id) {
  const book = (config.books || []).find((b) => b.id === id);
  if (!book) {
    console.error(`Book "${id}" not found in books.config.json. Available: ${(config.books || []).map((b) => b.id).join(", ") || "(none)"}`);
    process.exit(1);
  }
  validateBookConfig(book);
  return book;
}

function validateBookConfig(book) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(book.id)) throw new Error("Invalid book id");
  if (["reader", "library", "book", "admin", "blog", "radar", "courses", "services", "home", "portal", "anti-stealer"].includes(book.id)) throw new Error("Book id conflicts with a portal route");
  if (!book.source?.chapters?.length) throw new Error("At least one chapter is required");
  if (book.source.renderScale !== undefined && (!Number.isFinite(book.source.renderScale) || book.source.renderScale < 0.5 || book.source.renderScale > 3)) throw new Error("renderScale must be between 0.5 and 3");
  const files = new Set(), ids = new Set();
  for (const chapter of book.source.chapters) {
    if (!/^[a-zA-Z0-9_-]+$/.test(chapter.file) || files.has(chapter.file)) throw new Error("Invalid or duplicate chapter file");
    files.add(chapter.file);
    if (chapter.id && ids.has(chapter.id)) throw new Error("Duplicate chapter id");
    if (chapter.id) ids.add(chapter.id);
    if (!chapter.title || !Array.isArray(chapter.pages) || chapter.pages.length !== 2 || chapter.pages.some(page => !Number.isInteger(page) || page < 1) || chapter.pages[0] > chapter.pages[1]) throw new Error("Invalid chapter title/page range");
  }
  for (const out of [book.output, book.translation].filter(Boolean)) {
    if (!out.book || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(out.book.id || "") || typeof out.book.title !== "string" || !["en", "fa", "mixed"].includes(out.book.language)) throw new Error("Invalid book metadata");
    if (!/^[A-Z_][A-Z0-9_]*$/.test(out.exportName)) throw new Error("Invalid book export name");
    for (const target of [out.chapterDir, out.indexFile]) {
      const dataRoot = path.resolve(ROOT, "data") + path.sep;
      if (!target || !path.resolve(ROOT, target).startsWith(dataRoot)) throw new Error("Book output must remain inside data/");
    }
    if (out.tmpDir && !path.resolve(ROOT, out.tmpDir).startsWith(path.resolve(ROOT) + path.sep)) throw new Error("Markdown output must stay inside the project");
  }
}

// Escape a string for embedding inside a TypeScript template literal.
function escapeTs(s) {
  return s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
}

function escapeJsonForJs(s) {
  return JSON.stringify(s);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function wordCount(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

// Reading time: ~210 wpm, minimum 1 minute.
function readingTime(text) {
  return Math.max(1, Math.round(wordCount(text) / 210));
}

function writeIfChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) return false;
  fs.writeFileSync(file, content, "utf8");
  return true;
}

// Idempotently add an import + array entry to data/sampleBooks.ts.
function registerInSampleBooks(indexFileRel, exportName) {
  const regPath = path.join(ROOT, "data", "sampleBooks.ts");
  let src = fs.readFileSync(regPath, "utf8");

  const importLine = `import { ${exportName} } from "./${indexFileRel.replace(/^data\//, "").replace(/\.ts$/, "")}";`;
  if (!src.includes(importLine)) {
    const lastImport = src.lastIndexOf("import ");
    if (lastImport < 0) src = importLine + "\n" + src;
    else {
      const endLine = src.indexOf("\n", lastImport);
      const insertion = endLine < 0 ? src.length : endLine + 1;
      src = src.slice(0, insertion) + importLine + "\n" + src.slice(insertion);
    }
  }

  if (!src.includes(exportName + ",")) {
    src = src.replace(/\n\];/, `\n  ${exportName},\n];`);
  }

  fs.writeFileSync(regPath, src, "utf8");
  console.log(`Registered ${exportName} in data/sampleBooks.ts`);
}

module.exports = {
  ROOT,
  validateBookConfig,
  readConfig,
  getBook,
  escapeTs,
  escapeJsonForJs,
  ensureDir,
  wordCount,
  readingTime,
  writeIfChanged,
  registerInSampleBooks,
};
