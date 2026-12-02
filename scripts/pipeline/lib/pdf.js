const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { ROOT, ensureDir } = require("./common");

async function openPdf(file) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const bytes = fs.readFileSync(path.resolve(ROOT, file));
  const assets = path.dirname(require.resolve("pdfjs-dist/package.json"));
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false,
    standardFontDataUrl: path.join(assets, "standard_fonts").replace(/\\/g, "/") + "/",
    cMapUrl: path.join(assets, "cmaps").replace(/\\/g, "/") + "/", cMapPacked: true, wasmUrl: path.join(assets, "wasm").replace(/\\/g, "/") + "/" });
  const document = await task.promise;
  return { document, close: () => task.destroy(), sha256: crypto.createHash("sha256").update(bytes).digest("hex"), ops: pdfjs.OPS };
}

async function outlineChapters(document) {
  const outline = await document.getOutline() || [];
  const entries = [];
  const visit = async (items, depth = 0) => {
    for (const item of items) {
    const destination = typeof item.dest === "string" ? await document.getDestination(item.dest) : item.dest;
      if (destination?.length) {
        const page = typeof destination[0] === "number" ? destination[0] + 1 : (await document.getPageIndex(destination[0])) + 1;
        if (page >= 1 && page <= document.numPages) entries.push({ title: String(item.title || "").trim(), page, depth });
      }
      if (item.items?.length) await visit(item.items, depth + 1);
    }
  };
  await visit(outline);
  entries.sort((a, b) => a.page - b.page || a.depth - b.depth);

  // Many books place actual chapter bookmarks beneath Part bookmarks. Prefer
  // those numbered chapter entries and retain the unsectioned front matter/index.
  const chapterEntries = entries.filter(entry => /^Chapter\s+\d+\s*:/i.test(entry.title));
  if (chapterEntries.length) {
    const chaptersByPage = [...new Map(chapterEntries.map(entry => [entry.page, entry])).values()];
    const anchors = [];
    if (chaptersByPage[0].page > 1) anchors.push({ file: "frontMatter", id: "front-matter", title: "Front Matter", page: 1, isSpecial: true });
    chaptersByPage.forEach((entry, index) => {
      const number = Number(entry.title.match(/^Chapter\s+(\d+)/i)[1]);
      anchors.push({ file: `chapter${number || index + 1}`, id: `ch-${number || index + 1}`, title: entry.title, page: entry.page });
    });
    const lastChapterPage = chaptersByPage[chaptersByPage.length - 1].page;
    const indexEntry = entries.find(entry => /^index$/i.test(entry.title) && entry.page > lastChapterPage);
    if (indexEntry) anchors.push({ file: "index", id: "ch-index", title: indexEntry.title, page: indexEntry.page, isSpecial: true });
    return anchors.map((entry, index) => ({ ...entry,
      pages: [entry.page, (anchors[index + 1]?.page || document.numPages + 1) - 1] }));
  }

  // For books without numbered chapter bookmarks, keep using top-level outline
  // entries so a long table of contents does not become hundreds of chapters.
  const topLevel = entries.filter(entry => entry.depth === 0);
  const unique = [...new Map(topLevel.map(entry => [entry.page, entry])).values()];
  if (!unique.length) unique.push({ title: "Book Text", page: 1 });
  else if (unique[0].page > 1) unique.unshift({ title: "Front Matter", page: 1 });
  return unique.map((entry, index) => ({ id: `ch-${index + 1}`, file: `chapter${index + 1}`, title: entry.title,
    pages: [entry.page, (unique[index + 1]?.page || document.numPages + 1) - 1] }));
}

function pageLines(content, language) {
  const groups = [];
  const items = content.items.filter(item => typeof item.str === "string" && item.str.trim()).map(item => ({
    text: item.str, x: item.transform[4], y: item.transform[5], width: item.width || 0,
    size: Math.hypot(item.transform[0], item.transform[1]), dir: item.dir,
    mono: /mono|courier|consolas/i.test(content.styles[item.fontName]?.fontFamily || ""),
  })).sort((a, b) => b.y - a.y || a.x - b.x);
  for (const item of items) {
    const previous = groups[groups.length - 1];
    if (previous && Math.abs(previous.y - item.y) <= Math.max(2, item.size * 0.2)) previous.items.push(item);
    else groups.push({ y: item.y, items: [item] });
  }
  return groups.map(group => {
    const rtl = group.items.some(item => item.dir === "rtl") || (language === "fa" && group.items.some(item => /[\u0600-\u06ff]/.test(item.text)));
    group.items.sort((a, b) => rtl ? b.x - a.x : a.x - b.x);
    let text = "";
    for (let i = 0; i < group.items.length; i++) {
      const item = group.items[i], previous = group.items[i - 1];
      const gap = previous ? (rtl ? previous.x - (item.x + item.width) : item.x - (previous.x + previous.width)) : 0;
      if (previous && gap > item.size * 0.12 && !/\s$/.test(text) && !/^\s/.test(item.text)) text += " ";
      text += item.text;
    }
      const nonempty = group.items.filter(item => item.text.trim());
      return {
        text: text.trim(), y: group.y,
        x: Math.min(...nonempty.map(item => item.x)),
        right: Math.max(...nonempty.map(item => item.x + item.width)),
        size: Math.max(...nonempty.map(item => item.size)),
        mono: group.items.every(item => item.mono),
      };
  });
}

function escapeUnmatchedBackticks(text) {
  const runs = [...text.matchAll(/`+/g)].map(match => ({ start: match.index, end: match.index + match[0].length, value: match[0] }));
  const paired = new Set();
  for (let i = 0; i < runs.length; i++) {
    if (paired.has(i)) continue;
    const closing = runs.findIndex((run, index) => index > i && !paired.has(index) && run.value.length === runs[i].value.length);
    if (closing >= 0) { paired.add(i); paired.add(closing); }
  }
  if (paired.size === runs.length) return text;
  let result = "", cursor = 0;
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    if (paired.has(i)) continue;
    result += text.slice(cursor, run.start) + "&#96;".repeat(run.value.length);
    cursor = run.end;
  }
  return result + text.slice(cursor);
}

function linesToMarkdown(lines, images = []) {
  const sizes = lines.filter(line => !line.mono).map(line => line.size).sort((a, b) => a - b);
  const body = sizes[Math.floor(sizes.length / 2)] || 12;
  const out = []; let code = false, previous;
  const events = [
    ...lines.map(line => ({ type: "line", line, position: line.screenY ?? -line.y })),
    ...images.map(image => ({ type: "image", image, position: image.position })),
  ].sort((a, b) => a.position - b.position || (a.type === "image" ? -1 : 1));
  for (const event of events) {
    if (event.type === "image") {
      if (code) { out.push("```"); out.push(""); code = false; }
      const { src, alt } = event.image;
      out.push("", `![${alt.replace(/[\[\]]/g, "")}](${src})`, "");
      previous = undefined;
      continue;
    }
    const line = event.line;
    if (line.mono !== code) { out.push("", code ? "```" : "```text", ""); code = line.mono; }
    if (code) { out.push(line.text); previous = line; continue; }
    const markdownText = escapeUnmatchedBackticks(line.text);
    const gap = previous ? Math.abs(previous.y - line.y) : Infinity;
    const heading = line.size >= body * 1.2 && line.text.length < 180 &&
      (gap > body * 1.7 || /^Chapter\s+\d+\b/i.test(line.text));
    if (heading || gap > body * 1.7) out.push("");
    if (heading) out.push(`## ${markdownText}`, "");
    else if (/^[•●▪]\s*/.test(markdownText)) out.push(`- ${markdownText.replace(/^[•●▪]\s*/, "")}`);
    else out.push(markdownText);
    previous = line;
  }
  if (code) out.push("```");
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isRunningPageFooter(text, chapter) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  if (/^\d{1,3}\s+(?:Chapter\s+\d+|Index)$/i.test(value) ||
      /^(?:[ivxlcdm]{1,10})\s+(?:Brief Contents|Contents in Detail|Foreword|Introduction)$/i.test(value)) return true;
  const titles = [chapter?.title, chapter?.titleFa].filter(Boolean).flatMap(title => [
    title,
    title.replace(/^Chapter\s+\d+\s*:\s*/i, "").replace(/^فصل\s+[0-9۰-۹٠-٩]+\s*[:：]?\s*/u, "").trim(),
  ]).filter(Boolean);
  return titles.some(title => new RegExp(`^${escapeRegExp(title)}\\s+[0-9۰-۹٠-٩]{1,3}$`, "iu").test(value));
}

function captureDrawImageRects(ctx) {
  const rects = [];
  const original = ctx.drawImage.bind(ctx);
  ctx.drawImage = function (...args) {
    const image = args[0];
    try {
      let x = 0, y = 0, width = image.width || 1, height = image.height || 1;
      if (args.length >= 9) { x = args[5]; y = args[6]; width = args[7]; height = args[8]; }
      else if (args.length >= 5) { x = args[1]; y = args[2]; width = args[3]; height = args[4]; }
      else if (args.length >= 3) { x = args[1]; y = args[2]; }
      const transform = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      const points = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]
        .map(([px, py]) => [transform.a * px + transform.c * py + transform.e, transform.b * px + transform.d * py + transform.f]);
      const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
      let imageBuffer = null;
      try { if (typeof image.toBuffer === "function") imageBuffer = image.toBuffer("image/png"); } catch { /* Fall back to the page crop when pixels cannot be copied. */ }
      rects.push({ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), imageBuffer,
        sourceWidth: image.width, sourceHeight: image.height });
    } catch { /* An unmeasurable draw still renders; continue capturing the page. */ }
    return original(...args);
  };
  return { rects, restore: () => { ctx.drawImage = original; } };
}

function cropCanvas(canvas, rect, filename, assetDir) {
  const pad = 2, x = Math.max(0, Math.floor(rect.x - pad)), y = Math.max(0, Math.floor(rect.y - pad));
  const right = Math.min(canvas.width, Math.ceil(rect.x + rect.w + pad));
  const bottom = Math.min(canvas.height, Math.ceil(rect.y + rect.h + pad));
  const output = require("@napi-rs/canvas").createCanvas(right - x, bottom - y);
  output.getContext("2d").drawImage(canvas, x, y, right - x, bottom - y, 0, 0, right - x, bottom - y);
  fs.writeFileSync(path.join(assetDir, filename), output.toBuffer("image/png"));
  return { width: output.width, height: output.height };
}

function writeCapturedImage(rect, filename, assetDir) {
  if (!rect.imageBuffer || !rect.sourceWidth || !rect.sourceHeight) return null;
  fs.writeFileSync(path.join(assetDir, filename), rect.imageBuffer);
  return { width: rect.sourceWidth, height: rect.sourceHeight };
}

async function extractPageImages(page, pageNumber, lines, bookId, assetDir, scale, ops) {
  const imageOps = new Set(Object.entries(ops || {}).filter(([name]) => /Image|Jpeg/i.test(name)).map(([, value]) => value));
  const operatorList = await page.getOperatorList();
  const hasRasterImages = operatorList.fnArray.some(fn => imageOps.has(fn));
  const captions = lines.map(line => {
    const match = line.text.match(/Figure\s+\d+[-.]\d+\s*:.*/i);
    return match ? { line, text: match[0] } : null;
  }).filter(Boolean);
  if (!hasRasterImages && !captions.length) return [];

  const { createCanvas } = require("@napi-rs/canvas");
  const viewport = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff"; context.fillRect(0, 0, canvas.width, canvas.height);
  const capture = captureDrawImageRects(context);
  try { await page.render({ canvasContext: context, viewport, intent: "print" }).promise; }
  finally { capture.restore(); }

  const captionRows = captions.map(caption => ({ ...caption, y: viewport.convertToViewportPoint(0, caption.line.y)[1], used: false }));
  const assets = [];
  const captionForRect = rect => {
    const caption = captionRows.map(row => ({ row, distance: row.y - (rect.y + rect.h) }))
      .filter(item => !item.row.used && item.distance >= -16 && item.distance <= Math.max(75, item.row.line.size * scale * 4))
      .sort((a, b) => a.distance - b.distance)[0];
    if (caption) caption.row.used = true;
    return caption?.text || "";
  };
  const addAsset = (rect, kind, alt) => {
    const filename = `page-${pageNumber}-image-${assets.length + 1}.png`;
    const dimensions = writeCapturedImage(rect, filename, assetDir) || cropCanvas(canvas, rect, filename, assetDir);
    assets.push({ page: pageNumber, file: filename, src: `/books/${bookId}/images/${filename}`, kind,
      alt: alt || "Illustration", position: rect.y, width: dimensions.width, height: dimensions.height });
  };

  const visibleRects = capture.rects.filter(rect => rect.w >= 18 && rect.h >= 18 && rect.w * rect.h >= 1200);
  for (const rect of visibleRects) addAsset(rect, "embedded", captionForRect(rect));

  // PDF diagrams made from vector paths do not produce image objects. Where a
  // figure caption follows a visibly large vertical gap, preserve that gap as a
  // crop instead of silently dropping the diagram from the text edition.
  const linePositions = lines.map(line => ({ line, y: viewport.convertToViewportPoint(0, line.y)[1] }));
  const bodySizes = lines.filter(line => !captionRows.some(caption => caption.line === line)).map(line => line.size).sort((a, b) => a - b);
  const bodySize = Math.max(9, bodySizes[Math.floor(bodySizes.length / 2)] || 10);
  const bodyLineThreshold = Math.max(9, bodySize * 0.9);
  for (const caption of captionRows.filter(row => !row.used)) {
    const fontPx = caption.line.size * scale;
    const captionTop = caption.y - fontPx * 1.15;
    // Diagram labels are also selectable text and often sit immediately above
    // their caption. Use the last body-sized text line as the crop's top anchor.
    const previous = linePositions.filter(item => item.line !== caption.line && item.y < captionTop && item.line.size >= bodyLineThreshold)
      .sort((a, b) => b.y - a.y)[0];
    const top = previous ? previous.y + previous.line.size * scale * 0.75 : 24;
    const bottom = captionTop - 3;
    const textLeft = Math.min(...lines.map(line => line.x));
    const textRight = Math.max(...lines.map(line => line.right));
    const left = Math.max(0, viewport.convertToViewportPoint(textLeft - 8, 0)[0]);
    const right = Math.min(canvas.width, viewport.convertToViewportPoint(textRight + 8, 0)[0]);
    const rect = { x: left, y: top, w: right - left, h: bottom - top };
    if (rect.w >= 100 && rect.h >= Math.max(42, fontPx * 3.2)) addAsset(rect, "vector-figure", caption.line.text);
  }
  return assets.sort((a, b) => a.position - b.position || a.file.localeCompare(b.file));
}

async function extractGeneric(book, options = {}) {
  const { document, sha256, close, ops } = await openPdf(book.pdfPath);
  const mode = book.source.mode || "text", output = path.resolve(ROOT, book.output.tmpDir);
  ensureDir(output);
  const extractImages = mode === "text" && options.extractImages !== false && book.source.extractImages !== false;
  const imageScale = book.source.renderScale || 1.5;
  const omitTextPages = new Set((book.source.omitTextPages || []).map(Number));
  const imageDir = path.join(ROOT, "public", "books", book.id, "images");
  if (extractImages) ensureDir(imageDir);
  const report = { bookId: book.id, sha256, mode, totalPages: document.numPages, pages: [], images: [], warnings: [], reviewRequired: true };
  if (mode === "text") report.warnings.push("Text extraction is a draft. Review figures, tables, columns, code indentation and RTL reading order. Facsimile mode preserves the original page layout.");
  if (extractImages) report.warnings.push("Extracted images are placed near their source text; vector figure crops and reading order need visual review.");
  else if (mode === "text") report.warnings.push("Image extraction is disabled in books.config.json; PDF figures will not appear in the text edition.");
  const rendered = new Map();
  try {
    for (const chapter of book.source.chapters) {
      const [first, last] = chapter.pages;
      if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first || last > document.numPages) throw new Error(`Invalid PDF page range for ${chapter.file}`);
    }
    for (const chapter of book.source.chapters) {
      const markdown = [`# ${chapter.title}`, ""];
      for (let number = chapter.pages[0]; number <= chapter.pages[1]; number++) {
        if (!rendered.has(number)) {
          const page = await document.getPage(number);
          const content = await page.getTextContent();
          const lines = pageLines(content, book.output.book.language).filter(line =>
            !isRunningPageFooter(line.text, chapter) &&
            !(book.source.noisePatterns || []).some(pattern => new RegExp(pattern, "u").test(line.text)) &&
            (!book.source.yBounds || (line.y >= book.source.yBounds[0] && line.y <= book.source.yBounds[1])));
          const textLines = omitTextPages.has(number) ? [] : lines;
          const characters = textLines.reduce((sum, line) => sum + line.text.length, 0);
          let pageImages = [];
          let text = "";
          if (mode === "facsimile") {
            const { createCanvas } = require("@napi-rs/canvas");
            const viewport = page.getViewport({ scale: imageScale });
            const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
            await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
            const folder = path.join(ROOT, "public", "books", book.id, "pages"); ensureDir(folder);
            fs.writeFileSync(path.join(folder, `${number}.png`), canvas.toBuffer("image/png"));
            text = `![Page ${number}](/books/${book.id}/pages/${number}.png)`;
          } else {
            if (extractImages) {
              pageImages = await extractPageImages(page, number, lines, book.id, imageDir, imageScale, ops);
              const viewport = page.getViewport({ scale: imageScale });
              for (const line of textLines) line.screenY = viewport.convertToViewportPoint(0, line.y)[1];
              const vectorRegions = pageImages.filter(asset => asset.kind === "vector-figure");
              if (vectorRegions.length) {
                const figureCaptions = new Set(textLines.filter(line => /Figure\s+\d+[-.]\d+\s*:/i.test(line.text)));
                for (let i = textLines.length - 1; i >= 0; i--) {
                  const line = textLines[i];
                  if (figureCaptions.has(line)) continue;
                  if (vectorRegions.some(asset => line.screenY >= asset.position + 2 && line.screenY <= asset.position + asset.height - 2)) textLines.splice(i, 1);
                }
              }
              report.images.push(...pageImages.map(({ position, ...asset }) => asset));
            }
            text = linesToMarkdown(textLines, pageImages);
          }
          if (characters < 20 && !omitTextPages.has(number)) report.warnings.push(`Page ${number}: little/no selectable text; use OCR or facsimile mode.`);
          rendered.set(number, text);
          report.pages.push({ page: number, characters, imageFiles: pageImages.map(asset => asset.file) });
        }
        markdown.push(`<!-- source-page:${number} -->`, "", rendered.get(number), "");
      }
      fs.writeFileSync(path.join(output, `${chapter.file}.md`), markdown.join("\n"), "utf8");
    }
    fs.writeFileSync(path.join(output, "extraction-report.json"), JSON.stringify(report, null, 2) + "\n");
  } finally {
    await close();
  }
  console.log(`Extracted ${rendered.size} pages and ${report.images.length} images to ${path.relative(ROOT, output)}. Review Markdown and extraction-report.json before building.`);
  if (mode === "text" && report.pages.every(page => page.characters < 20)) throw new Error("No usable text layer. Select facsimile mode or OCR this PDF before text extraction; empty text must not be published.");
  return report;
}

module.exports = { openPdf, outlineChapters, pageLines, linesToMarkdown, extractGeneric };
