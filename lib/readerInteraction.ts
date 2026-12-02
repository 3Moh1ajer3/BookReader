import type { TextAnchor } from "@/types/reader";

export function wordAtOffset(text: string, offset: number): { word: string; start: number; end: number } | null {
  const words = /[A-Za-z][A-Za-z0-9_]*(?:[.+/#-][A-Za-z0-9_]+)*/g;
  for (const match of text.matchAll(words)) {
    const start = match.index, end = start + match[0].length;
    if (offset >= start && offset <= end) return { word: match[0], start, end };
  }
  return null;
}

/** Resolve only the clicked text, without creating an element/listener per word. */
export function clickedWord(root: HTMLElement, x: number, y: number): { word: string; context: string; anchor: TextAnchor } | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const position = doc.caretPositionFromPoint?.(x, y);
  const fallback = !position ? doc.caretRangeFromPoint?.(x, y) : null;
  const node = position?.offsetNode || fallback?.startContainer;
  const offset = position?.offset ?? fallback?.startOffset;
  if (!node || offset === undefined || node.nodeType !== Node.TEXT_NODE || !root.contains(node)) return null;
  const match = wordAtOffset(node.textContent || "", offset);
  if (!match) return null;
  const range = document.createRange();
  range.setStart(node, match.start); range.setEnd(node, match.end);
  const rect = range.getBoundingClientRect();
  if (x < rect.left - 1 || x > rect.right + 1 || y < rect.top || y > rect.bottom) return null;
  const before = document.createRange();
  before.selectNodeContents(root); before.setEnd(node, match.start);
  const start = before.toString().length, end = start + match.word.length;
  const source = root.textContent || "";
  return { word: match.word, context: source.slice(Math.max(0, start - 160), end + 160),
    anchor: { start, end, prefix: source.slice(Math.max(0, start - 40), start), suffix: source.slice(end, end + 40) } };
}

export function bidiRuns(text: string, rtl: boolean): { text: string; ltr: boolean; start: number }[] {
  if (!rtl) return [{ text, ltr: false, start: 0 }];
  const pattern = /[A-Za-z0-9](?:[A-Za-z0-9_+./#-]*[A-Za-z0-9])?(?:\s+[A-Za-z0-9](?:[A-Za-z0-9_+./#-]*[A-Za-z0-9])?)*/g;
  const runs: { text: string; ltr: boolean; start: number }[] = [];
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    if (!/[A-Za-z]/.test(match[0])) continue;
    if (match.index > at) runs.push({ text: text.slice(at, match.index), ltr: false, start: at });
    runs.push({ text: match[0], ltr: true, start: match.index }); at = match.index + match[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at), ltr: false, start: at });
  return runs;
}
