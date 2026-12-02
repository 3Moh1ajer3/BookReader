// Merges translated chunks (translations/<id>/done/) into final chapter markdown,
// then builds the FA book (chapters + index) into the configured translation output.
//
// Usage:
//   npm run book:translate:build -- --book <id> [--register]
const fs = require("fs");
const path = require("path");
const { ROOT, readConfig, getBook, ensureDir } = require("./lib/common");

const args = process.argv.slice(2);
const bookFlag = args.indexOf("--book");
const bookId = bookFlag < 0 ? undefined : args[bookFlag + 1];
if (!bookId) { console.error("Usage: node scripts/pipeline/translateBuild.js --book <id> [--register]"); process.exit(1); }

const book = getBook(readConfig(), bookId);
const chunksDir = path.join(ROOT, "translations", book.id, "chunks");
const doneDir = path.join(ROOT, "translations", book.id, "done");
const finalDir = path.join(ROOT, "translations", book.id, "final");
ensureDir(finalDir);

if (!fs.existsSync(doneDir)) { console.error(`No done/ folder at ${doneDir}`); process.exit(1); }

function partNumber(filename) { return Number(filename.match(/part-(\d+)/)?.[1] || 0); }
function chapterParts(dir, chapterFile) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((filename) => filename.startsWith(`${chapterFile}--part-`) && filename.endsWith(".md"))
    .sort((a, b) => partNumber(a) - partNumber(b));
}

const { execFileSync } = require("child_process");

let missing = 0;
for (const ch of book.source.chapters) {
  const expected = chapterParts(chunksDir, ch.file);
  const translated = new Set(chapterParts(doneDir, ch.file));
  if (!expected.length) {
    console.error(`MISSING source chunks: run book:translate:prep for ${ch.file} first.`);
    missing++;
    continue;
  }

  const missingParts = expected.filter((part) => !translated.has(part));
  if (missingParts.length) {
    console.error(`MISSING translation for ${ch.file}: ${missingParts.join(", ")}`);
    missing++;
    continue;
  }

  const emptyParts = expected.filter((part) => !fs.readFileSync(path.join(doneDir, part), "utf8").trim());
  if (emptyParts.length) {
    console.error(`EMPTY translation for ${ch.file}: ${emptyParts.join(", ")}`);
    missing++;
    continue;
  }

  const merged = expected.map((part) => fs.readFileSync(path.join(doneDir, part), "utf8").trim()).join("\n\n");
  fs.writeFileSync(path.join(finalDir, `${ch.file}.md`), merged + "\n", "utf8");
  console.log(`merged ${ch.file}: ${expected.length} complete part(s), ${merged.split(/\s+/).length} words`);
}

if (missing) {
  console.error(`\n${missing} chapter(s) still untranslated — build aborted.`);
  process.exit(1);
}

console.log(`\nBuilding FA book into ${book.translation.chapterDir} ...`);
execFileSync("node", [
  path.join(__dirname, "buildBook.js"),
  "--book", bookId,
  "--fa",
  ...(args.includes("--reviewed") ? ["--reviewed"] : []),
  ...(args.includes("--register") ? ["--register"] : []),
], { stdio: "inherit" });
