// Reviewed headings for the legacy English edition; never guess headings from prose length.
const headings = require('../english-headings.json');
function repairEnglishHeadings(content, chapterFile) {
  const entries = headings[chapterFile];
  if (!entries) return content;
  const known = new Set(entries.map(entry => entry.title));
  let fence = null;
  return content.split(/(^ {0,3}(?:`{3,}|~{3,}).*$)/m).map(part => {
    const marker = part.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      return part;
    }
    if (fence) return part;
    part = part.replace(/^### (.+)$/gm, (line, title) => known.has(title.trim()) ? line : title);
    for (const { title, level } of entries) {
      const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`(^|[.!?)]\\s+)(?:#{1,6} +)?${escaped}(?=\\s*(?:\\n|$)| +[A-Z])`, 'gm');
      // Choose the final Summary: chapter 10 also contains a sample vulnerability report.
      const matches = [...part.matchAll(pattern)];
      const match = title === 'Summary' ? matches.at(-1) : matches[0];
      if (!match) continue;
      const existing = match[0].match(/(?:^|\n)(#{1,6}) +[^\n]+$/);
      if (existing && existing[1].length === level) continue;
      const start = match.index;
      part = part.slice(0, start) + match[1].trimEnd() + '\n\n' + '#'.repeat(level) + ' ' + title + '\n\n' + part.slice(start + match[0].length).replace(/^ +/, '');
    }
    return part;
  }).join('').trim();
}
module.exports = { repairEnglishHeadings };
