"use client";

import React, { useState } from "react";
import { SavedWord } from "@/types/reader";
import { X, Bookmark, Volume2, Trash2, Search, FileDown, Copy, Check } from "lucide-react";

import { matchesSearch } from "@/lib/readerText";

interface VocabularyDrawerProps {
  onUpdateWord?: (word: SavedWord) => void;
  onNavigateToWord?: (word: SavedWord) => void;
  isOpen: boolean;
  onClose: () => void;
  savedWords: SavedWord[];
  onDeleteWord: (id: string) => void;
}

export const VocabularyDrawer: React.FC<VocabularyDrawerProps> = ({
  isOpen,
  onClose,
  savedWords,
  onDeleteWord,
  onUpdateWord,
  onNavigateToWord,
}) => {
  const [editing, setEditing] = useState<SavedWord | null>(null);
  const [bookFilter, setBookFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSpeak = (word: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = "en-US";
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleCopyWord = async (w: SavedWord) => {
    try {
      await navigator.clipboard.writeText(`${w.word} = ${w.translation}\n${w.explanation}`);
      setCopiedId(w.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  const handleExportCsv = () => {
    const cell = (value: string) => `"${(/^[=+@-]/.test(value.trimStart()) ? "'" : "") + value.replace(/"/g, '""')}"`;
    const rows = [["Word", "Translation", "Explanation", "Book", "Context", "SavedAt"],
      ...filteredWords.map(w => [w.word, w.translation, w.explanation, w.bookTitle, w.contextSentence || "", w.savedAt])];
    const blob = new Blob(["\uFEFF" + rows.map(row => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = "my_book_vocabulary.csv"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredWords = savedWords.filter(w => (bookFilter === "all" || w.bookTitle === bookFilter)
    && matchesSearch(`${w.word} ${w.translation} ${w.explanation} ${w.contextSentence || ""} ${w.bookTitle}`, searchQuery))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));

  return (
    <div
      id="vocabulary-drawer-backdrop"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-start animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="vocabulary-drawer-panel"
        className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 animate-in slide-in-from-right duration-250"
        onClick={(e) => e.stopPropagation()}
        style={{ direction: "rtl" }}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              واژه‌نامه و لغات کتاب ({savedWords.length})
            </h3>
          </div>
          <div className="flex items-center gap-1">
            {savedWords.length > 0 && (
              <button
                id="export-vocab-csv-btn"
                onClick={handleExportCsv}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="دانلود خروجی اکسل/CSV برای Anki یا فلش‌کارت"
              >
                <FileDown className="w-4 h-4" />
              </button>
            )}
            <button
              id="close-vocab-drawer-btn"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو بین لغات یا معانی..."
              className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="px-4 pb-2 text-xs"><select aria-label="فیلتر کتاب واژه‌نامه" value={bookFilter} onChange={e => setBookFilter(e.target.value)} className="bg-transparent max-w-full">
          <option value="all">همه کتاب‌ها</option>{Array.from(new Set(savedWords.map(w => w.bookTitle))).map(title => <option key={title}>{title}</option>)}
        </select><p className="text-slate-500 mt-1">{filteredWords.length} واژه · خروجی شامل نتایج فیلترشده است</p></div>
        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredWords.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Bookmark className="w-8 h-8 mx-auto opacity-30 text-blue-500" />
              <p className="text-xs">هیچ لغتی با این جستجو یافت نشد.</p>
              <p className="text-[11px] text-slate-400">
                در حین مطالعه، روی هر کلمه کلیک کرده و «ذخیره در واژه‌نامه» را بزنید.
              </p>
            </div>
          ) : (
            filteredWords.map((w) => (
              <div
                key={w.id}
                id={`vocab-item-${w.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 text-xs transition-all hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-bold text-base text-blue-600 dark:text-blue-400 font-sans"
                      style={{ direction: "ltr" }}
                    >
                      {w.word}
                    </span>
                    <button
                      onClick={() => handleSpeak(w.word)}
                      className="p-1 rounded-full bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-600 dark:text-blue-400"
                      title="پخش تلفظ صوتی"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    {w.partOfSpeech && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                        {w.partOfSpeech}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleCopyWord(w)}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                      title="کپی"
                    >
                      {copiedId === w.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => onDeleteWord(w.id)}
                      className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-600"
                      title="حذف لغت"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {onUpdateWord && <button className="text-blue-600" onClick={() => setEditing({ ...w })}>ویرایش معنی و توضیح</button>}
                {editing?.id === w.id && <form className="space-y-2" onSubmit={event => { event.preventDefault(); if (!editing.translation.trim()) return; onUpdateWord?.({ ...editing, translation: editing.translation.trim() }); setEditing(null); }}>
                  <input aria-label="معنی واژه" required value={editing.translation} onChange={event => setEditing({ ...editing, translation: event.target.value })} className="w-full border rounded p-2 bg-transparent" />
                  <textarea aria-label="توضیح واژه" value={editing.explanation} onChange={event => setEditing({ ...editing, explanation: event.target.value })} className="w-full border rounded p-2 bg-transparent" />
                  <button type="submit" className="text-blue-600 p-2">ذخیره</button><button type="button" onClick={() => setEditing(null)}>انصراف</button>
                </form>}
                {w.contextSentence && <p dir="auto" className="text-slate-500 whitespace-pre-wrap">{w.contextSentence}</p>}
                {onNavigateToWord && <button onClick={() => { onNavigateToWord(w); onClose(); }} className="text-blue-600">مشاهده در منبع</button>}
                <div className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                  {w.translation}
                </div>

                {w.explanation && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed font-sans">
                    {w.explanation}
                  </p>
                )}

                <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                  <span className="truncate max-w-[200px]">کتاب: {w.bookTitle}</span>
                  <span>{new Date(w.savedAt).toLocaleDateString("fa-IR")}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
