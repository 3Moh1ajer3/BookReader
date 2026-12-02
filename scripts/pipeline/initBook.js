// Scaffold an independently configurable book from a PDF, using its outline when available.
const fs = require("node:fs");
const path = require("node:path");
const { ROOT, readConfig, validateBookConfig } = require("./lib/common");
const { openPdf, outlineChapters } = require("./lib/pdf");

async function main() {
  const args = process.argv.slice(2);
  const get = key => { const index = args.indexOf(key); return index < 0 ? undefined : args[index + 1]; };
  const id = get("--id"), pdf = get("--pdf"), language = get("--language") || "en", mode = get("--mode") || "text";
  if (!id || !pdf || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error("Usage: npm run book:init -- --id book-slug --pdf path.pdf [--title title] [--author name] [--language en|fa] [--mode text|facsimile]");
  if (!["en", "fa"].includes(language) || !["text", "facsimile"].includes(mode)) throw new Error("Unsupported language or extraction mode.");
  const config = readConfig();
  if (config.books.some(book => book.id === id) || fs.existsSync(path.join(ROOT, "data", `${id}Book.ts`))) throw new Error(`Book ${id} already exists; edit its existing configuration to preserve ids.`);
  const { document, sha256, close } = await openPdf(pdf);
  const metadata = await document.getMetadata().catch(() => null);
  const chapters = await outlineChapters(document);
  const book = { id, pdfPath: path.relative(ROOT, path.resolve(ROOT, pdf)).replace(/\\/g, "/"),
    source: { profile: "generic", mode, sha256, chapters, noisePatterns: [], extractImages: mode === "text" },
    output: { tmpDir: `tmp_books/${id}`, chapterDir: `data/books/${id}`, indexFile: `data/${id}Book.ts`, exportName: `${id.replace(/-/g, "_").toUpperCase()}_BOOK`,
      book: { id, workId: id, title: get("--title") || metadata?.info?.Title || id, author: get("--author") || metadata?.info?.Author || "", description: "", language,
        editionLabel: language === "fa" ? "نسخه فارسی" : "English", coverGradient: "from-slate-900 via-indigo-950 to-blue-900" } } };
  await close();
  validateBookConfig(book);
  config.books.push(book);
  fs.writeFileSync(path.join(ROOT, "books.config.json"), JSON.stringify(config, null, 2) + "\n", "utf8");
  console.log(`Added ${id}: ${chapters.length} chapter(s). Review page ranges/titles in books.config.json.\nNext: npm run book:extract -- --book ${id}`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
