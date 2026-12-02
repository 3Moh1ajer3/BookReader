import { Highlight, SavedWord } from "@/types/reader";

export const LIBRARY_EXPORT_TYPE = "reader-library";
export const LIBRARY_EXPORT_VERSION = 1;

export interface LibraryExportPayload {
  app: string;
  type: typeof LIBRARY_EXPORT_TYPE;
  version: number;
  exportedAt: string;
  highlights: Highlight[];
  savedWords: SavedWord[];
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isHighlight(v: unknown): v is Highlight {
  return (
    isRecord(v) &&
    typeof v.id === "string" &&
    typeof v.bookId === "string" &&
    typeof v.chapterId === "string" &&
    typeof v.text === "string" &&
    typeof v.createdAt === "string" &&
    (v.anchor === undefined || (isRecord(v.anchor) && Number.isInteger(v.anchor.start) && Number.isInteger(v.anchor.end)
      && (v.anchor.start as number) >= 0 && (v.anchor.end as number) > (v.anchor.start as number)
      && typeof v.anchor.prefix === "string" && typeof v.anchor.suffix === "string")) &&
    (v.note === undefined || typeof v.note === "string") &&
    typeof v.color === "string" &&
    ["yellow", "green", "blue", "pink", "purple"].includes(v.color as string)
  );
}

function isSavedWord(v: unknown): v is SavedWord {
  return (
    isRecord(v) &&
    typeof v.id === "string" &&
    typeof v.word === "string" &&
    typeof v.translation === "string" &&
    typeof v.explanation === "string" &&
    typeof v.bookTitle === "string" &&
    (v.contextSentence === undefined || typeof v.contextSentence === "string") &&
    (v.bookId === undefined || typeof v.bookId === "string") &&
    (v.chapterId === undefined || typeof v.chapterId === "string") &&
    typeof v.savedAt === "string"
  );
}

/** Build the portable JSON payload for a library export. */
export function buildExportPayload(highlights: Highlight[], savedWords: SavedWord[]): LibraryExportPayload {
  return {
    app: "interactive-smart-book-reader",
    type: LIBRARY_EXPORT_TYPE,
    version: LIBRARY_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    highlights,
    savedWords,
  };
}

/** Trigger a browser download of a JSON file. */
export function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ParsedLibraryData {
  highlights: Highlight[];
  savedWords: SavedWord[];
  version: number;
}

/** Parse + hard-validate an imported library file. Throws on invalid input. */
export function parseImportPayload(text: string): ParsedLibraryData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("فایل انتخاب‌شده JSON معتبر نیست.");
  }
  if (!isRecord(raw) || raw.type !== LIBRARY_EXPORT_TYPE) {
    throw new Error("این فایل، فایل پشتیبان این کتابخوان نیست.");
  }

  if ((raw.highlights !== undefined && !Array.isArray(raw.highlights)) || (raw.savedWords !== undefined && !Array.isArray(raw.savedWords))) {
    throw new Error("ساختار فایل پشتیبان نامعتبر است.");
  }
  const version = typeof raw.version === "number" ? raw.version : 0;
  if (version > LIBRARY_EXPORT_VERSION) throw new Error("نسخه فایل پشتیبان جدیدتر از این کتابخوان است.");
  const highlights = Array.isArray(raw.highlights) ? raw.highlights : [];
  const savedWords = Array.isArray(raw.savedWords) ? raw.savedWords : [];
  if (!highlights.every(isHighlight) || !savedWords.every(isSavedWord)) {
    throw new Error("اطلاعات فایل پشتیبان ناقص یا نامعتبر است؛ هیچ داده‌ای وارد نشد.");
  }

  return { highlights, savedWords, version };
}

/** Merge by stable id; explicit newer edits win, legacy duplicates keep the local value. */
export function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map(existing.map(item => [item.id, item]));
  for (const item of incoming) {
    const previous = map.get(item.id);
    const updated = (item as { updatedAt?: string }).updatedAt;
    const previousUpdated = (previous as { updatedAt?: string } | undefined)?.updatedAt;
    if (!previous || (updated && (!previousUpdated || updated > previousUpdated))) map.set(item.id, item);
  }
  return [...map.values()];
}
