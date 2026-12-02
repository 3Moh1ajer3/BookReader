"use client";

import React from "react";
import { Chapter } from "@/types/reader";
import { ChevronRight, ChevronLeft, CheckCircle2, Shield, ArrowLeft } from "lucide-react";
import { getChapterBadgeLabel } from "./TableOfContentsDrawer";

interface ChapterBottomBarProps {
  currentChapter: Chapter;
  chapters: Chapter[];
  onSelectChapter: (chapter: Chapter) => void;
  onBackToPortal?: () => void;
}

export const ChapterBottomBar: React.FC<ChapterBottomBarProps> = ({
  currentChapter,
  chapters,
  onSelectChapter,
  onBackToPortal,
}) => {
  const currentIndex = chapters.findIndex((c) => c.id === currentChapter.id);
  const prevChapter = currentIndex > 0 ? chapters[currentIndex - 1] : null;
  const nextChapter = currentIndex < chapters.length - 1 ? chapters[currentIndex + 1] : null;
  const currentBadge = getChapterBadgeLabel(currentChapter, currentIndex);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 mt-8 sm:mt-12 mb-8 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-8 space-y-4">
      <nav
        id="chapter-bottom-nav"
        className="py-5 sm:py-6 border-t border-slate-200 dark:border-slate-800 space-y-2 sm:space-y-0"
        style={{ direction: "rtl" }}
      >
        <div className="flex justify-center sm:hidden">
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {currentBadge}
          </span>
        </div>

        <div className="flex items-stretch justify-between gap-2 sm:gap-4">
          {prevChapter ? (
            <button
              id="prev-chapter-btn"
              onClick={() => {
                onSelectChapter(prevChapter);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="min-w-0 flex-1 sm:flex-initial px-2.5 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-600 transition-all flex items-center gap-1.5 sm:gap-3 text-right group shadow-xs cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] text-slate-400 font-semibold truncate">
                  بخش قبلی ({getChapterBadgeLabel(prevChapter, currentIndex - 1)})
                </div>
                <div
                  className="text-[11px] sm:text-sm font-bold text-slate-800 dark:text-slate-200 truncate sm:max-w-[220px]"
                  style={{
                    direction: /[\u0600-\u06FF]/.test(prevChapter.title) ? "rtl" : "ltr",
                    textAlign: /[\u0600-\u06FF]/.test(prevChapter.title) ? "right" : "left",
                  }}
                >
                  {prevChapter.title}
                </div>
              </div>
            </button>
          ) : (
            <div className="min-w-0 flex-1 sm:flex-initial px-2 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-xs text-slate-400 text-right flex items-center">
              ابتدای کتاب
            </div>
          )}

          <div className="hidden sm:flex items-center justify-center text-center shrink-0">
            <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {currentBadge}
            </span>
          </div>

          {nextChapter ? (
            <button
              id="next-chapter-btn"
              onClick={() => {
                onSelectChapter(nextChapter);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="min-w-0 flex-1 sm:flex-initial px-2.5 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-600 transition-all flex items-center justify-between gap-1.5 sm:gap-3 text-left group shadow-xs cursor-pointer"
            >
              <div className="min-w-0 text-right">
                <div className="text-[10px] sm:text-[11px] text-slate-400 font-semibold truncate">
                  بخش بعدی ({getChapterBadgeLabel(nextChapter, currentIndex + 1)})
                </div>
                <div
                  className="text-[11px] sm:text-sm font-bold text-slate-800 dark:text-slate-200 truncate sm:max-w-[220px]"
                  style={{
                    direction: /[\u0600-\u06FF]/.test(nextChapter.title) ? "rtl" : "ltr",
                    textAlign: /[\u0600-\u06FF]/.test(nextChapter.title) ? "right" : "left",
                  }}
                >
                  {nextChapter.title}
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600 dark:text-emerald-400 group-hover:-translate-x-0.5 transition-transform shrink-0" />
            </button>
          ) : (
            <div className="min-w-0 flex-1 sm:flex-initial px-2 sm:px-4 py-2.5 sm:py-3 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs text-emerald-600 dark:text-emerald-400 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>پایان کتاب</span>
            </div>
          )}
        </div>
      </nav>

      {/* Return to Roham Portal Banner at Chapter End */}
      {onBackToPortal && (
        <div
          className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
          style={{ direction: "rtl" }}
        >
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
            <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              بازگشت به کتابخانه و صفحه اصلی گروه امنیتی رهام
            </span>
          </div>
          <button
            onClick={onBackToPortal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors shrink-0 shadow-xs cursor-pointer"
          >
            <span>مشاهده کتابخانه و پورتال رهام</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
