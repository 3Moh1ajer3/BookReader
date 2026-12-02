// Builds chapter .ts files + book index from tmp markdown, and (optionally) registers
// the book in data/sampleBooks.ts.
//
// Usage:
//   npm run book:build -- --book <id>            # build EN chapters from tmp_books/<id>/*.md
//   npm run book:build -- --book <id> --register # also add to data/sampleBooks.ts
//   npm run book:build -- --book <id> --fa       # build FA chapters from translations/<id>/final/*.md
const fs = require("fs");
const path = require("path");
const {
  ROOT, readConfig, getBook, escapeTs, escapeJsonForJs, ensureDir,
  readingTime, registerInSampleBooks,
} = require("./lib/common");

const args = process.argv.slice(2);
const bookFlag = args.indexOf("--book");
const bookId = bookFlag < 0 ? undefined : args[bookFlag + 1];
if (!bookId) {
  console.error("Usage: node scripts/pipeline/buildBook.js --book <id> [--register] [--fa]");
  process.exit(1);
}
const doRegister = args.includes("--register");
const buildFa = args.includes("--fa");

function specialExportName(file) {
  const existingNames = {
    frontMatter: "FRONT_MATTER_CHAPTER",
    index: "INDEX_CHAPTER",
    resources: "RESOURCES_CHAPTER",
  };
  const readableName = file.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[^a-zA-Z0-9]+/g, "_").toUpperCase();
  return existingNames[file] || `${readableName}_CHAPTER`;
}

const book = getBook(readConfig(), bookId);
if (book.source.profile === "generic" && !args.includes("--reviewed")) throw new Error("Review extracted Markdown and extraction-report.json, then build with --reviewed. PDF extraction is not a publication quality guarantee.");
const out = buildFa ? book.translation : book.output;
if (!out) throw new Error("This book has no configured translation output.");
const tmpDir = buildFa
  ? path.join(ROOT, "translations", book.id, "final")
  : path.join(ROOT, book.output.tmpDir || path.join("tmp_books", book.id));

if (!fs.existsSync(tmpDir)) {
  console.error(`Source markdown dir not found: ${path.relative(ROOT, tmpDir)}`);
  process.exit(1);
}

const reportPath = path.join(tmpDir, "extraction-report.json");
const extractionReport = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, "utf8")) : null;
const chapterDir = path.join(ROOT, out.chapterDir);
ensureDir(chapterDir);
// Preflight every chapter before writing any output. Never publish partial books.
const sources = new Map();
for (const chapter of book.source.chapters) {
  const file = path.join(tmpDir, `${chapter.file}.md`);
  if (!fs.existsSync(file)) throw new Error(`Missing chapter: ${file}`);
  const content = fs.readFileSync(file, "utf8").replace(/\r\n?/g, "\n").trim();
  if (!content || !content.replace(/<!--[^]*?-->/g, "").trim()) throw new Error(`Empty chapter: ${file}`);
  let fence;
  for (const line of content.split("\n")) {
    const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!match) continue;
    if (!fence) fence = match[1];
    else if (match[1][0] === fence[0] && match[1].length >= fence.length && !match[2].trim()) fence = undefined;
  }
  if (fence) throw new Error(`Unclosed code fence: ${file}`);
  sources.set(chapter.file, content);
}

const indexImports = [];
const indexChapters = [];
const searchEntries = [];
const lazyContent = book.source.profile === "generic";
const assetDirectory = path.join(ROOT, "public", "books", out.book.id);

for (const ch of book.source.chapters) {
  const mdPath = path.join(tmpDir, `${ch.file}.md`);
  if (!fs.existsSync(mdPath)) {
    console.error(`MISSING: ${path.relative(ROOT, mdPath)} — cannot build chapter.`);
    process.exit(1);
  }

  let content = sources.get(ch.file);
  if (!buildFa && book.id === "from-day-zero-to-zero-day") content = require("./lib/englishHeadings").repairEnglishHeadings(content, ch.file);

  // If the markdown has no top-level heading, inject the configured title.
  if (!/^ {0,3}#{1,6}\s/m.test(content)) content = `# ${ch.title}\n\n${content}`;

  const words = content.split(/\s+/).filter(Boolean).length;
  const rt = readingTime(content);
  const num = ch.file.replace(/^chapter/, "").toUpperCase();
  let exportName = ch.isSpecial
    ? `${specialExportName(ch.file)}${buildFa ? "_FA" : ""}`
    : `CHAPTER_${num}${buildFa ? "_FA" : ""}`;

  // Chapter ids follow the existing convention (ch-0, ch-1, ...) — NEVER change the
  // pattern for existing books: localStorage reading progress is keyed by these ids.
  const existingPath = path.join(chapterDir, `${ch.file}.ts`);
  const existing = fs.existsSync(existingPath) ? fs.readFileSync(existingPath, "utf8") : "";
  const previousId = existing.match(/\bid:\s*"([^"]+)"/)?.[1];
  const previousExport = existing.match(/export const (\w+):/)?.[1];
  if (previousId && ch.id && previousId !== ch.id) throw new Error(`Refusing to rename published chapter ${previousId} to ${ch.id}. Add a migration first.`);
  const chapterId = previousId || ch.id || (ch.isSpecial ? ch.file : `ch-${ch.file.replace(/^chapter/, "")}`);
  exportName = previousExport || exportName.replace(/[^A-Z0-9_]/g, "_");

  const contentUrl = `/books/${out.book.id}/chapters/${ch.file}.json`;
  if (lazyContent) {
    ensureDir(path.join(assetDirectory, "chapters"));
    fs.writeFileSync(path.join(assetDirectory, "chapters", `${ch.file}.json`), JSON.stringify({ id: chapterId, content }) + "\n", "utf8");
    searchEntries.push({ chapterId, title: buildFa ? ch.titleFa || ch.title : ch.title, body: content });
  }
  const ts = `import { Chapter } from "@/types/reader";

export const ${exportName}: Chapter = {
  id: ${escapeJsonForJs(chapterId)},
  canonicalId: ${escapeJsonForJs(ch.canonicalId || ch.id || chapterId)},
  sourcePages: ${JSON.stringify(ch.pages)},
  title: ${escapeJsonForJs(buildFa ? ch.titleFa || ch.title : ch.title)},
  readingTimeMinutes: ${rt},
  ${lazyContent ? `contentUrl: ${escapeJsonForJs(contentUrl)},` : ""}
  content: \`${escapeTs(lazyContent ? "" : content)}\`,
};
`;

  fs.writeFileSync(path.join(chapterDir, `${ch.file}.ts`), ts, "utf8");
  console.log(`${ch.file}: ${words} words, ${rt} min -> ${path.join(out.chapterDir, ch.file + ".ts")}`);

  indexImports.push(`import { ${exportName} } from "${path.relative(path.dirname(path.join(ROOT, out.indexFile)), path.join(chapterDir, ch.file)).replace(/\\/g, "/").replace(/^(?!\.)/, "./")}";`);
  indexChapters.push(exportName);
}

if (lazyContent) fs.writeFileSync(path.join(assetDirectory, "search.json"), JSON.stringify({ bookId: out.book.id, chapters: searchEntries }) + "\n", "utf8");
const b = out.book;
const indexTs = `${indexImports.join("\n")}
import { Book } from "@/types/reader";

export const ${out.exportName}: Book = {
  id: ${escapeJsonForJs(b.id)},
  title: ${escapeJsonForJs(b.title)},
  author: ${escapeJsonForJs(b.author)},
  description: ${escapeJsonForJs(b.description)},
  language: "${b.language}",
  workId: ${escapeJsonForJs(b.workId || book.output.book.workId || book.id)},
  editionLabel: ${escapeJsonForJs(b.editionLabel || b.language.toUpperCase())},
  podcastBookId: ${escapeJsonForJs(b.podcastBookId || b.id)},
  ${lazyContent ? `searchIndexUrl: ${escapeJsonForJs(`/books/${b.id}/search.json`)},` : ""}
  source: ${JSON.stringify({ format: "pdf", fileName: path.basename(book.pdfPath), sha256: extractionReport?.sha256 || book.source.sha256, mode: extractionReport?.mode || book.source.mode || "text" })},
  coverGradient: ${escapeJsonForJs(b.coverGradient)},
  chapters: [
${indexChapters.map((c) => `    ${c},`).join("\n")}
  ],
};
`;

const indexFile = path.join(ROOT, out.indexFile);
fs.writeFileSync(indexFile, indexTs, "utf8");
console.log(`\nBook index written: ${path.relative(ROOT, indexFile)}`);

if (doRegister) {
  registerInSampleBooks(out.indexFile, out.exportName);
} else {
  console.log(`(add  import { ${out.exportName} } from "@/data/sampleBooks";  manually, or re-run with --register)`);
}
