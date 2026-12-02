"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Book, Highlight, SavedWord, TextAnchor } from "@/types/reader";
import type { BlogPost, NewsArticle } from "@/lib/contentStore";
import { normalizeSearch, findSearchRange } from "@/lib/readerText";

export interface SearchTarget {
  bookId?: string; chapterId?: string; text?: string; anchor?: TextAnchor;
  type: "book" | "highlight" | "word" | "blog" | "news"; slug?: string;
}
interface Entry extends SearchTarget { id: string; title: string; detail: string; body: string }
const labels = { book: "کتاب", highlight: "هایلایت و یادداشت", word: "واژه‌نامه", blog: "مقاله", news: "خبر" };

export function UnifiedSearch({ books, highlights, words, onNavigate, isOpen, onOpen, onClose, loading, onLoadComplete }: {
  books: Book[]; highlights: Highlight[]; words: SavedWord[]; onNavigate: (target: SearchTarget) => void;
  isOpen: boolean; onOpen: (trigger?: HTMLElement | null) => void; onClose: (restoreFocus?: boolean) => void;
  loading: boolean; onLoadComplete: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"), [posts, setPosts] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (isOpen) onClose(true);
        else onOpen(document.activeElement instanceof HTMLElement ? document.activeElement : null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onOpen, onClose]);
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const contentRequest = fetch("/api/content.php?action=list", { signal: controller.signal }).then(async res => {
      if (!res.ok) throw new Error();
      const json = await res.json(), data = json.data || json;
      const entries: Entry[] = [];
      for (const [type, items] of [["blog", data.blogPosts], ["news", data.newsArticles]] as const) {
        if (!Array.isArray(items)) continue;
        for (const item of items as (BlogPost | NewsArticle)[]) {
          if (item.status !== "published") continue;
          entries.push({ id: `${type}-${item.id}`, type, slug: item.slug, title: item.title,
            detail: item.category, body: `${item.summary} ${item.bodyMarkdown || JSON.stringify(item.content || ("sections" in item ? item.sections : []))}` });
        }
      }
      return entries;
    });
    const lazyBooks = books.filter(book => book.searchIndexUrl);
    const requests = lazyBooks.map(async book => {
      const response = await fetch(book.searchIndexUrl!, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (data.bookId !== book.id || !Array.isArray(data.chapters)) throw new Error();
      const entries: Entry[] = [];
      for (const chapter of data.chapters) {
        if (typeof chapter.chapterId !== "string" || typeof chapter.body !== "string" || !book.chapters.some(ch => ch.id === chapter.chapterId)) continue;
        entries.push({ id: `${book.id}-${chapter.chapterId}`, type: "book", bookId: book.id, chapterId: chapter.chapterId,
          title: chapter.title, detail: book.title, body: chapter.body });
      }
      return entries;
    });
    Promise.allSettled([contentRequest, ...requests]).then(results => {
      if (controller.signal.aborted) return;
      setPosts(results.flatMap(result => result.status === "fulfilled" ? result.value : []));
      const messages: string[] = [];
      if (results[0].status === "rejected") messages.push("دریافت مقاله‌ها و خبرها ممکن نشد.");
      if (results.slice(1).some(result => result.status === "rejected")) messages.push("نمایه بعضی کتاب‌ها دریافت نشد؛ جستجو در عنوان آن‌ها و سایر اطلاعات فعال است.");
      setError(messages.join(" "));
      onLoadComplete();
    });
    return () => controller.abort();
  }, [isOpen, books, onLoadComplete]);
  const entries = useMemo(() => {
    if (!isOpen) return [];
    const result: Entry[] = [];
    const indexed = new Set(posts.filter(entry => entry.type === "book").map(entry => entry.id));
    for (const book of books) for (const chapter of book.chapters) if (!indexed.has(`${book.id}-${chapter.id}`)) result.push({
      id: `${book.id}-${chapter.id}`, type: "book", bookId: book.id, chapterId: chapter.id,
      title: chapter.title, detail: book.title, body: chapter.content,
    });
    for (const h of highlights) result.push({ id: h.id, type: "highlight", bookId: h.bookId, chapterId: h.chapterId,
      text: h.text, anchor: h.anchor, title: h.note || h.text, detail: books.find(b => b.id === h.bookId)?.title || "یادداشت", body: `${h.text} ${h.note || ""}` });
    for (const w of words) result.push({ id: w.id, type: "word", bookId: w.bookId || books.find(b => b.title === w.bookTitle)?.id,
      chapterId: w.chapterId, text: w.word, title: `${w.word} — ${w.translation}`, detail: w.bookTitle,
      body: `${w.explanation} ${w.contextSentence || ""}` });
    return [...result, ...posts].map(entry => ({ ...entry, search: normalizeSearch(`${entry.title} ${entry.detail} ${entry.body}`) }));
  }, [isOpen, books, highlights, words, posts]);
  const results = useMemo(() => query.trim().length < 2 ? [] : entries.filter(entry =>
    (filter === "all" || entry.type === filter) && normalizeSearch(query).split(" ").every(word => entry.search.includes(word))), [entries, query, filter]);
  return <>
    {isOpen && <div className="fixed inset-0 z-[100] bg-black/60 p-3 sm:p-12 flex justify-center items-start" onClick={() => onClose(true)}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label="جستجوی یکپارچه" dir="rtl"
        className="w-full max-w-3xl max-h-[85dvh] flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-2xl shadow-xl"
        onClick={e => e.stopPropagation()} onKeyDown={e => {
          if (e.key === "Escape") onClose(true);
          if (e.key === "Tab") {
            const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>("button,input,select") || []);
            const first = controls[0], last = controls[controls.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
          }
        }}>
        <div className="p-4 flex gap-2 border-b border-slate-200 dark:border-slate-700">
          <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="جستجو در کتاب‌ها، مقاله‌ها، یادداشت‌ها و واژه‌ها…"
            aria-label="عبارت جستجو" className="w-full bg-transparent p-2 outline-none" />
          <button onClick={() => onClose(true)} aria-label="بستن جستجو"><X className="w-5 h-5" /></button>
        </div>
        <div className="px-4 pt-3"><select aria-label="نوع نتیجه" value={filter} onChange={e => setFilter(e.target.value)} className="bg-slate-100 dark:bg-slate-800 p-2 rounded-lg text-sm">
          <option value="all">همه منابع</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></div>
        <div className="p-4 overflow-y-auto space-y-2" aria-live="polite">
          {loading && <p className="text-xs">در حال دریافت مقاله‌ها و خبرها…</p>}
          {error && <p role="status" className="text-xs text-amber-700 dark:text-amber-400">{error}</p>}
          <p className="text-sm text-slate-500">{query.trim().length < 2 ? "حداقل دو حرف وارد کنید. جستجو با حروف فارسی و عربی و چند کلمه پشتیبانی می‌شود." : `${results.length} نتیجه${results.length > 80 ? "؛ ۸۰ نتیجه نخست نمایش داده می‌شود، جستجو را دقیق‌تر کنید." : ""}`}</p>
          {results.slice(0, 80).map(entry => <button key={`${entry.type}-${entry.id}`} className="block w-full text-right p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-800"
            onClick={() => { onNavigate({ ...entry, text: entry.text || query }); onClose(false); }}>
            <span className="text-xs text-emerald-700 dark:text-emerald-400">{labels[entry.type]} · {entry.detail}</span>
            <p dir="auto" className="font-semibold mt-1">{entry.title}</p>
            <p dir="auto" className="text-xs text-slate-500 line-clamp-2 mt-1">{(() => { const match = findSearchRange(entry.body, query); const at = Math.max(0, (match?.start || 0) - 60); return `${at ? "…" : ""}${entry.body.slice(at, at + 220)}`; })()}</p>
          </button>)}
        </div>
      </div>
    </div>}
  </>;
}
