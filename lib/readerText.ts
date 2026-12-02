import type { TextAnchor } from "@/types/reader";

export function normalizeSearch(text: string): string {
  return text.normalize("NFKC").replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[\u200c\u200d\s]+/g, " ").trim().toLowerCase();
}

export function matchesSearch(text: string, query: string): boolean {
  const words = normalizeSearch(query).split(" ").filter(Boolean);
  const source = normalizeSearch(text);
  return words.every(word => source.includes(word));
}

export function findSearchRange(source: string, query: string): { start: number; end: number } | null {
  // Keep a map back to the original text when marks / half-spaces are normalized.
  let normalized = "";
  const offsets: number[] = [];
  for (let at = 0; at < source.length; at++) {
    const char = /[\s\u200c\u200d]/.test(source[at]) ? " " : normalizeSearch(source[at]);
    for (const c of char) { normalized += c; offsets.push(at); }
  }
  const term = normalizeSearch(query);
  if (!term) return null;
  let at = normalized.indexOf(term), length = term.length;
  if (at < 0) { const first = term.split(" ")[0]; at = normalized.indexOf(first); length = first.length; }
  return at < 0 ? null : { start: offsets[at], end: offsets[at + length - 1] + 1 };
}

// Old backups have no anchor: resolve the first occurrence deterministically.
export function locateQuote(source: string, quote: string, anchor?: TextAnchor): number {
  if (!quote) return -1;
  if (anchor && source.slice(anchor.start, anchor.end) === quote) return anchor.start;
  let best = -1, score = -1;
  for (let at = source.indexOf(quote); at !== -1; at = source.indexOf(quote, at + 1)) {
    const value = anchor ? Number(!anchor.prefix || source.slice(Math.max(0, at - anchor.prefix.length), at) === anchor.prefix)
      + Number(!anchor.suffix || source.slice(at + quote.length, at + quote.length + anchor.suffix.length) === anchor.suffix) : 0;
    if (value > score) { best = at; score = value; }
  }
  return best;
}

export function captureSelection(root: HTMLElement): { text: string; anchor: TextAnchor } | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const before = range.cloneRange();
  before.selectNodeContents(root);
  before.setEnd(range.startContainer, range.startOffset);
  const raw = range.toString(), text = raw.trim();
  if (!text) return null;
  const start = before.toString().length + raw.indexOf(text), end = start + text.length;
  const source = root.textContent || "";
  return { text, anchor: { start, end, prefix: source.slice(Math.max(0, start - 40), start), suffix: source.slice(end, end + 40) } };
}

export function anchorElement(element: HTMLElement): TextAnchor | undefined {
  const root = document.getElementById("chapter-article-body");
  if (!root?.contains(element)) return;
  const before = document.createRange();
  before.selectNodeContents(root);
  before.setEndBefore(element);
  const start = before.toString().length, end = start + (element.textContent?.length || 0);
  const source = root.textContent || "";
  return { start, end, prefix: source.slice(Math.max(0, start - 40), start), suffix: source.slice(end, end + 40) };
}

export function quoteRange(root: HTMLElement, quote: string, anchor?: TextAnchor, search = false): Range | null {
  const source = root.textContent || "";
  const exact = locateQuote(source, quote, anchor);
  const match = exact >= 0 ? { start: exact, end: exact + quote.length } : search ? findSearchRange(source, quote) : null;
  const start = match?.start ?? -1;
  if (start < 0) return null;
  const end = match!.end, walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0, began = false;
  while (walker.nextNode()) {
    const node = walker.currentNode, length = node.textContent?.length || 0;
    if (!began && start < offset + length) { range.setStart(node, start - offset); began = true; }
    if (began && end <= offset + length) { range.setEnd(node, end - offset); return range; }
    offset += length;
  }
  return null;
}
