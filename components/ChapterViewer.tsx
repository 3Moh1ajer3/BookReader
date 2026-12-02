"use client";

import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { Chapter, Highlight, ReaderPreferences, TextAnchor } from "@/types/reader";
import { ReaderMarkdown } from "./ReaderMarkdown";
import { ChapterPodcastPlayer } from "./ChapterPodcastPlayer";
import { Sparkles, Highlighter, MessageSquare, BookOpen, Clock, X } from "lucide-react";

import { quoteRange } from "@/lib/readerText";

import { clickedWord, bidiRuns } from "@/lib/readerInteraction";

interface ChapterViewerProps {
  focusQuote?: { text: string; anchor?: TextAnchor };
  chapter: Chapter;
  bookId?: string;
  podcastBookId?: string;
  preferences: ReaderPreferences;
  highlights: Highlight[];
  onWordClick: (word: string, surroundingSentence: string, anchor?: TextAnchor) => void;
  onSelectionAction: (selectedText: string, action: "translate" | "highlight" | "note") => void;
  onHighlightClick?: (highlight: Highlight) => void;
}

export const ChapterViewer = React.memo(function ChapterViewer({
  chapter,
  bookId,
  podcastBookId,
  preferences,
  highlights,
  onWordClick,
  onSelectionAction,
  focusQuote,
}: ChapterViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [floatingMenu, setFloatingMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    text: string;
  }>({ visible: false, x: 0, y: 0, text: "" });
  const [activeModalImage, setActiveModalImage] = useState<{ src: string; alt: string } | null>(null);

  // Handle text selection (desktop & mobile)
  useEffect(() => {
    let dragging = false;
    let timer: ReturnType<typeof setTimeout>;
    const hide = () => setFloatingMenu(prev => prev.visible ? { ...prev, visible: false } : prev);
    const update = () => {
      if (dragging) return;
      const selection = window.getSelection();
      const article = document.getElementById("chapter-article-body");
      if (!selection?.rangeCount || selection.isCollapsed || !article?.contains(selection.anchorNode) || !article.contains(selection.focusNode)) { hide(); return; }
      const range = selection.getRangeAt(0);
      const text = range.toString().trim();
      if (text.length < 2 || text.length > 5000) { hide(); return; }
      const rect = range.getBoundingClientRect();
      const x = Math.max(10, Math.min(window.innerWidth - 220, rect.left + rect.width / 2 - 100));
      const y = Math.max(10, rect.top - 50);
      setFloatingMenu(prev => prev.visible && prev.x === x && prev.y === y && prev.text === text ? prev : { visible: true, x, y, text });
    };
    const schedule = () => { clearTimeout(timer); if (!dragging) timer = setTimeout(update, 120); };
    const start = (event: PointerEvent) => {
      if ((event.target as Element)?.closest?.("#selection-floating-toolbar")) return;
      dragging = true; clearTimeout(timer); hide();
    };
    const end = () => { dragging = false; schedule(); };
    document.addEventListener("selectionchange", schedule);
    document.addEventListener("pointerdown", start, { passive: true });
    document.addEventListener("pointerup", end, { passive: true });
    document.addEventListener("pointercancel", end, { passive: true });
    window.addEventListener("blur", end);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("pointerdown", start);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
    };
  }, [chapter.id]);

  // Filter highlights for this chapter
  const chapterHighlights = useMemo(() => {
    return highlights.filter((h) => h.chapterId === chapter.id && h.bookId === bookId);
  }, [highlights, chapter.id, bookId]);

  useEffect(() => {
    const root = document.getElementById("chapter-article-body");
    const browser = window as unknown as { Highlight?: new (...ranges: Range[]) => unknown; CSS: { highlights?: Map<string, unknown> } };
    const registry = browser.CSS.highlights;
    if (!root || !registry || !browser.Highlight) return;
    const colors = ["yellow", "green", "blue", "pink", "purple"];
    for (const color of colors) {
      const ranges = chapterHighlights.filter(h => h.color === color).map(h => quoteRange(root, h.text, h.anchor)).filter((r): r is Range => r !== null);
      registry.set(`reader-${color}`, new browser.Highlight(...ranges));
    }
    return () => colors.forEach(color => registry.delete(`reader-${color}`));
  }, [chapterHighlights, chapter.content, preferences]);

  useEffect(() => {
    if (!focusQuote) return;
    const frame = requestAnimationFrame(() => {
      const root = document.getElementById("chapter-article-body");
      const range = root && quoteRange(root, focusQuote.text, focusQuote.anchor, !focusQuote.anchor);
      if (!range) return;
      window.scrollBy({ top: range.getBoundingClientRect().top - 150, behavior: "smooth" });
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusQuote, chapter.id]);

  // Keep ordinary prose as text nodes; isolate Latin runs only in RTL paragraphs.
  const renderInteractiveTokens = useCallback((text: string, keyPrefix: string): React.ReactNode => {
    const rtl = /[\u0600-\u06ff]/.test(text) || /[\u0600-\u06ff]/.test(chapter.title);
    const legacy = typeof CSS !== "undefined" && "highlights" in CSS ? [] : chapterHighlights;
    return bidiRuns(text, rtl).map((run, index) => {
      const ranges = legacy.flatMap(highlight => {
        const at = run.text.indexOf(highlight.text);
        return at < 0 || !highlight.text ? [] : [{ start: at, end: at + highlight.text.length, color: highlight.color }];
      }).sort((a, b) => a.start - b.start);
      const parts: React.ReactNode[] = [];
      let at = 0;
      for (const range of ranges) {
        if (range.start < at) continue;
        parts.push(run.text.slice(at, range.start));
        parts.push(<mark key={range.start} className={`hl-${range.color}`}>{run.text.slice(range.start, range.end)}</mark>);
        at = range.end;
      }
      parts.push(run.text.slice(at));
      return run.ltr ? <span key={`${keyPrefix}-${index}`} dir="ltr" style={{ unicodeBidi: "isolate" }}>{parts}</span>
        : <React.Fragment key={`${keyPrefix}-${index}`}>{parts}</React.Fragment>;
    });
  }, [chapter.title, chapterHighlights]);

  const getFontFamilyClass = () => {
    switch (preferences.fontFamily) {
      case "serif":
        return "font-serif";
      case "mono":
        return "font-mono";
      case "vazir":
        return "font-sans";
      default:
        return "font-sans";
    }
  };

  const getContentWidthClass = () => {
    switch (preferences.contentWidth) {
      case "compact":
        return "max-w-xl";
      case "wide":
        return "max-w-5xl";
      default:
        return "max-w-3xl";
    }
  };

  return (
    <div
      ref={containerRef}
      id="chapter-viewer-container"
      className={`mx-auto px-4 sm:px-6 md:px-8 py-4 sm:py-5 pb-24 md:pb-12 transition-all ${getContentWidthClass()}`}
    >
      {/* Chapter Meta Header */}
      <div className="mb-6 sm:mb-8 pb-4 border-b border-slate-200 dark:border-slate-800" style={{ direction: "rtl" }}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span className="flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5 text-blue-500" />
            مطالعه بهینه کتاب
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {chapter.readingTimeMinutes} دقیقه زمان مطالعه
          </span>
        </div>
        <h1
          id="active-chapter-title"
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight font-sans"
          style={{
            direction: /[\u0600-\u06FF]/.test(chapter.title) ? "rtl" : "ltr",
            textAlign: /[\u0600-\u06FF]/.test(chapter.title) ? "right" : "left",
          }}
        >
          {chapter.title}
        </h1>
      </div>

      {/* Chapter Audio Podcast Player (auto-detected if .m4a file exists in public/podcasts/<book-slug>/) */}
      <ChapterPodcastPlayer key={`${bookId || "default"}-${chapter.id}`} chapter={chapter} bookId={bookId} podcastBookId={podcastBookId} />

      {/* Chapter Body */}
      <article
        id="chapter-article-body"
        onClick={event => {
          if (!preferences.tapToTranslate || !window.getSelection()?.isCollapsed) return;
          const target = event.target;
          if (!(target instanceof Element) || target.closest("a, button, pre, code, input, textarea")) return;
          const word = clickedWord(event.currentTarget, event.clientX, event.clientY);
          if (word) onWordClick(word.word, word.context, word.anchor);
        }}
        className={`${getFontFamilyClass()} select-text`}
        style={{
          fontSize: `${preferences.fontSize}px`,
          lineHeight: preferences.lineHeight,
        }}
      >
        <ReaderMarkdown content={chapter.content} theme={preferences.theme} renderText={renderInteractiveTokens} onImage={setActiveModalImage} />
      </article>

      {/* Floating Selection Toolbar for Drag/Select */}
      {floatingMenu.visible && (
        <div
          id="selection-floating-toolbar"
          onMouseDown={event => event.preventDefault()}
          className="fixed z-50 flex items-center gap-1.5 p-1.5 bg-slate-900/95 text-white backdrop-blur-md rounded-xl shadow-2xl border border-slate-700 animate-in fade-in zoom-in-95 duration-150"
          style={{
            left: `${floatingMenu.x}px`,
            top: `${floatingMenu.y}px`,
            direction: "rtl",
          }}
        >
          <button
            id="selection-translate-btn"
            onClick={() => {
              onSelectionAction(floatingMenu.text, "translate");
              setFloatingMenu((prev) => ({ ...prev, visible: false }));
            }}
            className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg hover:bg-blue-600 transition-colors font-medium"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-300" />
            <span>ترجمه انتخاب</span>
          </button>

          <div className="h-4 w-px bg-slate-700" />

          <button
            id="selection-highlight-btn"
            onClick={() => {
              onSelectionAction(floatingMenu.text, "highlight");
              setFloatingMenu((prev) => ({ ...prev, visible: false }));
            }}
            className="flex items-center gap-1 px-2 py-1 text-xs rounded-lg hover:bg-amber-600 transition-colors"
            title="هایلایت"
          >
            <Highlighter className="w-3.5 h-3.5 text-amber-300" />
            <span>هایلایت</span>
          </button>

          <button
            id="selection-note-btn"
            onClick={() => {
              onSelectionAction(floatingMenu.text, "note");
              setFloatingMenu((prev) => ({ ...prev, visible: false }));
            }}
            className="flex items-center gap-1 px-2 py-1 text-xs rounded-lg hover:bg-purple-600 transition-colors"
            title="یادداشت"
          >
            <MessageSquare className="w-3.5 h-3.5 text-purple-300" />
            <span>یادداشت</span>
          </button>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {activeModalImage && (
        <div
          id="image-lightbox-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 sm:p-8 animate-in fade-in duration-200"
          onClick={() => setActiveModalImage(null)}
        >
          <div
            className="relative max-w-5xl max-h-[92vh] w-full flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              onClick={() => setActiveModalImage(null)}
              className="absolute -top-12 right-0 p-2 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-full transition-colors cursor-pointer"
              aria-label="Close image modal"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Modal Image */}
            <div className="rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950 shadow-2xl max-h-[80vh] w-auto max-w-full flex items-center justify-center p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeModalImage.src}
                alt={activeModalImage.alt}
                className="max-h-[76vh] w-auto max-w-full object-contain rounded"
              />
            </div>

            {/* Caption */}
            {activeModalImage.alt && (
              <p
                className="mt-4 text-center text-sm text-slate-200 font-medium px-4 max-w-3xl"
                style={{ direction: /[\u0600-\u06FF]/.test(activeModalImage.alt) ? "rtl" : "ltr" }}
              >
                {activeModalImage.alt}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
