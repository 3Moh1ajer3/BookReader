import type { Book, Chapter } from "@/types/reader";

export function editionsOf(books: Book[], book: Book): Book[] {
  return books.filter(candidate => (candidate.workId || candidate.id) === (book.workId || book.id));
}
export function correspondingChapter(chapter: Chapter, edition: Book): Chapter {
  return edition.chapters.find(candidate => (candidate.canonicalId || candidate.id) === (chapter.canonicalId || chapter.id)) || edition.chapters[0];
}
export function readerUrl(bookId: string, chapterId?: string): string {
  const params = new URLSearchParams({ book: bookId });
  if (chapterId) params.set("chapter", chapterId);
  return `/book?${params}`;
}

export function groupBooks(books: Book[], preferredBookId?: string): { workId: string; book: Book; editions: Book[] }[] {
  const groups = new Map<string, Book[]>();
  for (const book of books) {
    const id = book.workId || book.id;
    groups.set(id, [...(groups.get(id) || []), book]);
  }
  return [...groups].map(([workId, editions]) => ({ workId, editions,
    book: editions.find(book => book.id === preferredBookId) || editions.find(book => book.language === "fa") || editions[0] }));
}
