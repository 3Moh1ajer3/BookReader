"use client";

import React, { useState, useEffect, useCallback, useTransition, useRef, useMemo } from "react";
import { Book, Chapter, ReaderPreferences, Highlight, SavedWord, TranslationResult, TextAnchor } from "@/types/reader";
import { SAMPLE_BOOKS } from "@/data/sampleBooks";
import { ChapterViewer } from "@/components/ChapterViewer";
import { ReaderNavbar } from "@/components/ReaderNavbar";
import { TableOfContentsDrawer } from "@/components/TableOfContentsDrawer";
import { ReaderSettingsModal } from "@/components/ReaderSettingsModal";
import { HighlightsDrawer } from "@/components/HighlightsDrawer";
import { VocabularyDrawer } from "@/components/VocabularyDrawer";
import { TranslationCard } from "@/components/TranslationCard";
import { ChapterBottomBar } from "@/components/ChapterBottomBar";
import { LibraryDataModal } from "@/components/LibraryDataModal";
import { ReaderLibraryHome } from "@/components/ReaderLibraryHome";
import { AuthAccountModal } from "@/components/AuthAccountModal";
import { AdminPanel } from "@/components/AdminPanel";
import {
  getCachedUser,
  getStoredToken,
  RohamUser,
  SiteSettings,
  fetchCurrentUser,
  fetchPublicSiteConfig,
  pushCloudSync,
} from "@/lib/authSync";
import { buildExportPayload, downloadJson, parseImportPayload, mergeById } from "@/lib/exportImport";
import { Sparkles, Languages, CheckCircle2, X, Megaphone } from "lucide-react";
import { RohamHeader, RohamTab } from "@/components/roham/RohamHeader";
import { HomeOverview } from "@/components/roham/HomeOverview";
import { AntiStealerSection } from "@/components/roham/AntiStealerSection";
import { ServicesSection } from "@/components/roham/ServicesSection";
import { CoursesSection, Course } from "@/components/roham/CoursesSection";
import { BlogSection } from "@/components/roham/BlogSection";
import { ThreatRadarSection } from "@/components/roham/ThreatRadarSection";
import { RohamFooter } from "@/components/roham/RohamFooter";
import { EarlyAccessModal } from "@/components/roham/EarlyAccessModal";
import { ConsultationModal } from "@/components/roham/ConsultationModal";
import { CourseEnrollModal } from "@/components/roham/CourseEnrollModal";

import { editionsOf, correspondingChapter, readerUrl } from "@/lib/bookCatalog";
import { captureSelection, normalizeSearch } from "@/lib/readerText";
import { useChapterContent } from "@/hooks/useChapterContent";
import { UnifiedSearch, SearchTarget } from "@/components/UnifiedSearch";

function libraryKey(kind: "highlights" | "vocab", owner: string): string {
  return `smart_reader_${kind}_${owner}`;
}
function readLibrary<T>(kind: "highlights" | "vocab", owner: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(libraryKey(kind, owner)) || (owner === "guest" ? localStorage.getItem(`smart_reader_${kind}`) : null);
    const value = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(value)) return [];
    const parsed = parseImportPayload(JSON.stringify({ type: "reader-library", version: 1, [kind === "vocab" ? "savedWords" : "highlights"]: value }));
    return (kind === "vocab" ? parsed.savedWords : parsed.highlights) as T[];
  } catch { return []; }
}

export default function Home() {
  const [, startTransition] = useTransition();

  // View state: Roham Enterprise Portal, Reader Library Home, Book Reader, or Admin Panel
  const [activeView, setActiveView] = useState<"portal" | "reader-library" | "reader" | "admin">("portal");
  const [activeTab, setActiveTab] = useState<RohamTab>("home");
  const [isEarlyAccessOpen, setIsEarlyAccessOpen] = useState(false);
  const [isConsultationOpen, setIsConsultationOpen] = useState(false);
  const [isCourseEnrollOpen, setIsCourseEnrollOpen] = useState(false);
  const [selectedCourseForEnroll, setSelectedCourseForEnroll] = useState<Course | null>(null);

  // User Auth & Cloud Sync State
  const [currentUser, setCurrentUser] = useState<RohamUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);

  // Books State
  const [books] = useState<Book[]>(SAMPLE_BOOKS);

  const [activeBookId, setActiveBookIdState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("smart_reader_active_book") || localStorage.getItem("smart_reader_dayzero_translation");
        if (saved && SAMPLE_BOOKS.some((b) => b.id === saved)) {
          return saved;
        }
      } catch {}
    }
    return SAMPLE_BOOKS.find(book => book.language === "fa")?.id || SAMPLE_BOOKS[0].id;
  });
  const [activeChapterId, setActiveChapterIdState] = useState<string>(() => SAMPLE_BOOKS[0].chapters[0].id);

  // Reader Preferences with lazy initializer
  const [preferences, setPreferences] = useState<ReaderPreferences>(() => {
    const defaultPrefs: ReaderPreferences = {
      fontSize: 18,
      fontFamily: "sans",
      lineHeight: 1.8,
      contentWidth: "normal",
      theme: "sepia",
      tapToTranslate: true,
      codeTheme: "dark",
      autoPronounce: false,
    };
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("smart_reader_prefs");
        if (saved) return { ...defaultPrefs, ...JSON.parse(saved) };
      } catch {}
    }
    return defaultPrefs;
  });

  const [libraryOwner, setLibraryOwner] = useState(() => getStoredToken() ? getCachedUser()?.id || "guest" : "guest");
  const ownerRef = useRef(libraryOwner);
  const [highlights, setHighlights] = useState<Highlight[]>(() => readLibrary("highlights", libraryOwner));
  const [savedWords, setSavedWords] = useState<SavedWord[]>(() => readLibrary("vocab", libraryOwner));
  const selectedAnchor = useRef<TextAnchor | undefined>(undefined);
  const selectedContext = useRef("");
  const translationRequest = useRef(0);
  const [focusQuote, setFocusQuote] = useState<{ text: string; anchor?: TextAnchor }>();
  const [deletedItem, setDeletedItem] = useState<{ owner: string; highlight?: Highlight; word?: SavedWord } | null>(null);
  const [noteDraft, setNoteDraft] = useState<{ text: string; note: string; anchor?: TextAnchor } | null>(null);
  // Translation State
  const [activeTranslation, setActiveTranslation] = useState<TranslationResult | null>(null);
  const [translationLoading, setTranslationLoading] = useState(false);
  const [lastSelectedText, setLastSelectedText] = useState("");

  const resetReaderSelection = useCallback(() => {
    translationRequest.current++;
    setActiveTranslation(null);
    setTranslationLoading(false);
    selectedAnchor.current = undefined;
    setLastSelectedText("");
    setNoteDraft(null);
    setFocusQuote(undefined);
  }, []);
  const setActiveChapterId = useCallback((id: string) => { resetReaderSelection(); setActiveChapterIdState(id); }, [resetReaderSelection]);
  const setActiveBookId = useCallback((id: string) => { resetReaderSelection(); setActiveBookIdState(id); }, [resetReaderSelection]);

  // Drawers & Modals
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHighlightsOpen, setIsHighlightsOpen] = useState(false);
  const [isVocabularyOpen, setIsVocabularyOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isUnifiedSearchOpen, setIsUnifiedSearchOpen] = useState(false);
  const [isUnifiedSearchLoading, setIsUnifiedSearchLoading] = useState(false);
  const searchTriggerRef = useRef<HTMLElement | null>(null);

  const openUnifiedSearch = useCallback((trigger?: HTMLElement | null) => {
    if (trigger) searchTriggerRef.current = trigger;
    else if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) searchTriggerRef.current = document.activeElement;
    setIsUnifiedSearchLoading(true);
    setIsUnifiedSearchOpen(true);
  }, []);
  const closeUnifiedSearch = useCallback((restoreFocus = true) => {
    setIsUnifiedSearchOpen(false);
    setIsUnifiedSearchLoading(false);
    if (restoreFocus) requestAnimationFrame(() => {
      if (searchTriggerRef.current?.isConnected) searchTriggerRef.current.focus();
    });
  }, []);
  const finishUnifiedSearchLoading = useCallback(() => setIsUnifiedSearchLoading(false), []);

  const [showWelcomeTip, setShowWelcomeTip] = useState(true);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("smart_reader_prefs", JSON.stringify(preferences));
    } catch {}
  }, [preferences]);

  // Roham Portal theme state (default is prestigious, bright & readable "light")
  const [portalTheme, setPortalTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("roham_portal_theme");
        if (saved === "light" || saved === "dark") return saved;
      } catch {}
    }
    return "light";
  });

  const handleTogglePortalTheme = () => {
    setPortalTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("roham_portal_theme", next);
      } catch {}
      return next;
    });
  };

  // Synchronize active theme with <html> element
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;

    if (activeView === "portal" || activeView === "admin") {
      root.classList.remove("theme-light", "theme-sepia", "theme-oled", "theme-dark", "dark");
      if (portalTheme === "dark") {
        root.classList.add("theme-dark", "dark");
        root.style.colorScheme = "only dark";
      } else {
        root.classList.add("theme-light");
        root.style.colorScheme = "only light";
      }
      return;
    }

    const theme = preferences.theme;
    const isDark = theme === "dark" || theme === "oled";

    // Clean previous theme classes
    root.classList.remove("theme-light", "theme-sepia", "theme-dark", "theme-oled", "dark");
    root.classList.add(`theme-${theme}`);

    // Toggle .dark class based strictly on the reader theme
    if (isDark) {
      root.classList.add("dark");
      root.style.colorScheme = "only dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "only light";
    }

    // Set meta color-scheme
    let metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (!metaScheme) {
      metaScheme = document.createElement("meta");
      metaScheme.setAttribute("name", "color-scheme");
      document.head.appendChild(metaScheme);
    }
    metaScheme.setAttribute("content", isDark ? "dark" : "light");

    // Dynamic mobile address bar color matching reader background
    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
      metaThemeColor = document.createElement("meta");
      metaThemeColor.setAttribute("name", "theme-color");
      document.head.appendChild(metaThemeColor);
    }
    const themeBgColors: Record<string, string> = {
      light: "#f8fafc",
      sepia: "#fbf0d9",
      dark: "#0f172a",
      oled: "#000000",
    };
    metaThemeColor.setAttribute("content", themeBgColors[theme] || "#f8fafc");
  }, [preferences.theme, activeView, portalTheme]);

  // Clean Path URL navigation listener (no # hashes in URL)
  useEffect(() => {
    const syncFromUrl = () => {
      if (typeof window === "undefined") return;
      const hash = window.location.hash.replace(/^#/, "");
      let pathname = window.location.pathname.replace(/\/+$/, "") || "/";

      // Automatically clean any legacy # hash into a clean path
      if (hash) {
        const cleanPath = hash === "portal" || hash === "home" ? "/" : `/${hash}`;
        window.history.replaceState(null, "", cleanPath);
        pathname = cleanPath;
      }

      const params = new URLSearchParams(window.location.search);
      const requestedId = pathname === "/book" ? params.get("book") : pathname.slice(1);
      const requestedBook = books.find(book => book.id === requestedId);
      if (pathname === "/reader" || pathname === "/library") {
        setActiveView("reader-library");
      } else if (requestedBook) {
        setActiveBookId(requestedBook.id);
        const chapter = requestedBook.chapters.find(ch => ch.id === params.get("chapter"));
        setActiveChapterId(chapter?.id || requestedBook.chapters[0].id);
        setActiveView("reader");
      } else if (pathname === "/book") {
        setActiveView("reader-library");
      } else if (pathname.startsWith("/admin")) {
        setActiveView("admin");
      } else {
        setActiveView("portal");
        if (pathname.startsWith("/anti-stealer")) setActiveTab("anti-stealer");
        else if (pathname.startsWith("/courses")) setActiveTab("courses");
        else if (pathname.startsWith("/blog")) setActiveTab("blog");
        else if (pathname.startsWith("/radar")) setActiveTab("radar");
        else if (pathname.startsWith("/services")) setActiveTab("services");
        else setActiveTab("home");
      }
    };

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [books, setActiveBookId, setActiveChapterId]);

  useEffect(() => {
    try {
      localStorage.setItem(libraryKey("highlights", libraryOwner), JSON.stringify(highlights));
    } catch {}
  }, [highlights, libraryOwner]);

  useEffect(() => {
    try {
      localStorage.setItem(libraryKey("vocab", libraryOwner), JSON.stringify(savedWords));
    } catch {}
  }, [savedWords, libraryOwner]);

  // Active Book and Chapter
  const activeBook = books.find((b) => b.id === activeBookId) || books[0];
  const rawActiveChapter = activeBook.chapters.find((c) => c.id === activeChapterId) || activeBook.chapters[0];
  const chapterContent = useChapterContent(rawActiveChapter, activeView === "reader");
  const canonicalSlug = activeBook.podcastBookId || activeBook.id;
  const podcastOverrideUrl =
    siteSettings?.podcastOverrides?.[`${canonicalSlug}:${rawActiveChapter.id}`] ||
    rawActiveChapter.podcastUrl;
  const activeChapter: Chapter = useMemo(() => ({ ...rawActiveChapter, content: chapterContent.content, ...(podcastOverrideUrl ? { podcastUrl: podcastOverrideUrl } : {}) }), [rawActiveChapter, chapterContent.content, podcastOverrideUrl]);

  // Remember only the chapter, once per navigation, including guest reading.
  useEffect(() => {
    if (activeView !== "reader") return;
    try {
      const key = `smart_reader_chapters_${libraryOwner}`;
      const raw = JSON.parse(localStorage.getItem(key) || "{}");
      const saved = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
      saved[activeBook.id] = activeChapter.id;
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {}
  }, [activeView, libraryOwner, activeBook.id, activeChapter.id]);

  // Apply cloud sync data from a logged-in user (merging highlights & vocabulary safely)
  const applyUserSyncData = useCallback((user: RohamUser) => {
    const sameOwner = ownerRef.current === user.id;
    const localHighlights = sameOwner ? null : readLibrary<Highlight>("highlights", user.id);
    const localWords = sameOwner ? null : readLibrary<SavedWord>("vocab", user.id);
    ownerRef.current = user.id;
    setLibraryOwner(user.id);
    setCurrentUser(user);
    setActiveTranslation(null);
    translationRequest.current++;
    const sync = user.syncData;
    if (!sync) return;

    if (sync.preferences) {
      setPreferences((prev) => ({ ...prev, ...sync.preferences }));
    }
    setHighlights(prev => mergeById(localHighlights || prev, sync.highlights || []));
    setSavedWords(prev => mergeById(localWords || prev, sync.savedWords || []));
    if (sync.updatedAt) {
      setLastSyncedAt(sync.updatedAt);
    }
  }, []);

  // Load initial public site config & current logged-in user session
  useEffect(() => {
    fetchPublicSiteConfig()
      .then((cfg) => {
        setSiteSettings(cfg);
      })
      .catch(() => {});

    fetchCurrentUser()
      .then((user) => {
        if (user) {
          applyUserSyncData(user);
        }
      })
      .catch(() => {});
  }, [applyUserSyncData]);

  // Manual & Automatic Cloud Sync handler
  const triggerCloudSync = useCallback(
    async (mode: "merge" | "overwrite" = "overwrite") => {
      if (!currentUser) return;
      setIsSyncing(true);
      try {
        const res = await pushCloudSync({
          mode,
          preferences,
          highlights,
          savedWords,
          readingProgress: [
            {
              bookId: activeBook.id,
              chapterId: activeChapter.id,
              updatedAt: new Date().toISOString(),
            },
          ],
        });
        if (res.ok && res.syncData) {
          setLastSyncedAt(res.syncData.updatedAt);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [currentUser, preferences, highlights, savedWords, activeBook.id, activeChapter.id]
  );

  // Automatically sync to server when user changes chapter, highlights, vocabulary, or preferences
  useEffect(() => {
    if (!currentUser) return;
    const timer = setTimeout(() => {
      pushCloudSync({
        mode: "overwrite",
        preferences,
        highlights,
        savedWords,
        readingProgress: [
          {
            bookId: activeBook.id,
            chapterId: activeChapter.id,
            updatedAt: new Date().toISOString(),
          },
        ],
      })
        .then((res) => {
          if (res.ok && res.syncData) {
            setLastSyncedAt(res.syncData.updatedAt);
          }
        })
        .catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [currentUser, preferences, highlights, savedWords, activeBook.id, activeChapter.id]);

  // Update preferences helper
  const handleUpdatePreferences = (newPrefs: Partial<ReaderPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...newPrefs }));
  };

  // Translation request handler (PHP backend on host)
  const fetchTranslation = useCallback(async (textToTranslate: string, contextString: string) => {
    const request = ++translationRequest.current;
    setActiveTranslation(null);
    setTranslationLoading(true);
    setLastSelectedText(textToTranslate);

    try {
      const res = await fetch("/api/translate.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToTranslate,
          context: contextString,
        }),
      });

      if (res.ok) {
        const data: TranslationResult = await res.json();
        if (request !== translationRequest.current) return;
        if (data && data.persianTranslation) {
          setActiveTranslation(data);
          return;
        }
      }
      throw new Error("پاسخ نامعتبر از سرور ترجمه PHP");
    } catch {
      if (request !== translationRequest.current) return;
      setActiveTranslation({
        text: textToTranslate,
        persianTranslation: "ترجمه در دسترس نیست",
        error: "سرویس ترجمه پاسخ معتبر نداد.",
        explanation: "سرویس ترجمه PHP در دسترس نیست یا خطایی رخ داده است.",
        examples: [],
      });
    } finally {
      if (request === translationRequest.current) setTranslationLoading(false);
    }
  }, []);

  const rememberSelection = useCallback((text: string) => {
    const root = document.getElementById("chapter-article-body");
    const selection = root && captureSelection(root);
    selectedAnchor.current = selection?.text === text.trim() ? selection.anchor : undefined;
    selectedContext.current = selection ? `${selection.anchor.prefix}${selection.text}${selection.anchor.suffix}` : text;
  }, []);
  const addHighlight = useCallback((text: string, color: Highlight["color"], anchor?: TextAnchor, note?: string) => {
    const item: Highlight = { id: crypto.randomUUID(), bookId: activeBook.id, chapterId: activeChapter.id,
      text: text.trim(), color, anchor, note, createdAt: new Date().toISOString() };
    setHighlights(prev => {
      const existing = prev.find(h => h.bookId === item.bookId && h.chapterId === item.chapterId && h.text === item.text && h.anchor?.start === anchor?.start);
      return existing ? prev.map(h => h.id === existing.id ? { ...h, color, note: note ?? h.note, updatedAt: new Date().toISOString() } : h) : [item, ...prev];
    });
  }, [activeBook.id, activeChapter.id]);
  const handleWordClick = useCallback((word: string, surroundingSentence: string, anchor?: TextAnchor) => {
    setShowWelcomeTip(false);
    selectedAnchor.current = anchor;
    selectedContext.current = surroundingSentence;
    fetchTranslation(word, surroundingSentence);
  }, [fetchTranslation]);
  const handleSelectionAction = useCallback((text: string, action: "translate" | "highlight" | "note") => {
    setShowWelcomeTip(false);
    rememberSelection(text);
    if (action === "translate") fetchTranslation(text, selectedContext.current);
    else if (action === "highlight") addHighlight(text, "yellow", selectedAnchor.current);
    else setNoteDraft({ text, note: "", anchor: selectedAnchor.current });
  }, [rememberSelection, fetchTranslation, addHighlight]);
  const handleSaveWord = (trans: TranslationResult) => {
    if (trans.error) return;
    setSavedWords(prev => {
      if (prev.some(w => normalizeSearch(w.word) === normalizeSearch(trans.text) && (w.bookId === activeBook.id || (!w.bookId && w.bookTitle === activeBook.title)))) return prev;
      return [{ id: crypto.randomUUID(), word: trans.text.trim(), translation: trans.persianTranslation,
        explanation: trans.explanation || "", phonetic: trans.phonetic, partOfSpeech: trans.partOfSpeech,
        bookTitle: activeBook.title, bookId: activeBook.id, chapterId: activeChapter.id,
        contextSentence: selectedContext.current, savedAt: new Date().toISOString() }, ...prev];
    });
  };
  const handleAddHighlightFromCard = (color: Highlight["color"]) => {
    if (lastSelectedText) addHighlight(lastSelectedText, color, selectedAnchor.current);
  };
  const handleAddNoteFromCard = () => {
    if (lastSelectedText) setNoteDraft({ text: lastSelectedText, note: "", anchor: selectedAnchor.current });
  };

  const availableEditions = editionsOf(books, activeBook);
  const [isTranslationPickerOpen, setIsTranslationPickerOpen] = useState(false);
  const targetLanguageLabel = activeBook.editionLabel || activeBook.language.toUpperCase();
  const handleSelectEdition = (bookId: string) => {
    const targetBook = availableEditions.find(book => book.id === bookId);
    if (targetBook) {
      const chapter = correspondingChapter(activeChapter, targetBook);
      setActiveBookId(targetBook.id);
      setActiveChapterId(chapter.id);
      window.history.pushState(null, "", readerUrl(targetBook.id, chapter.id));
      try { localStorage.setItem("smart_reader_active_book", bookId); } catch {}
    }
    setIsTranslationPickerOpen(false);
  };
  const handleToggleBookLanguage = () => setIsTranslationPickerOpen(true);

  const isWordSaved = activeTranslation
    ? savedWords.some(w => normalizeSearch(w.word) === normalizeSearch(activeTranslation.text) && (w.bookId === activeBook.id || (!w.bookId && w.bookTitle === activeBook.title)))
    : false;

  // Library data export / import
  const handleExportLibrary = () => {
    const data = buildExportPayload(highlights, savedWords);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadJson(data, `reader-library-${stamp}.json`);
    return { ok: true, message: "فایل پشتیبان با موفقیت ساخته و دانلود شد." };
  };

  const handleImportLibrary = (file: File) => {
    return file
      .text()
      .then((text) => {
        const { highlights: importedHighlights, savedWords: importedWords } = parseImportPayload(text);
        const newHighlights = mergeById(highlights, importedHighlights);
        const newWords = mergeById(savedWords, importedWords);
        setHighlights(newHighlights);
        setSavedWords(newWords);
        return {
          ok: true,
          message: `${newHighlights.length - highlights.length} هایلایت و ${newWords.length - savedWords.length} واژه جدید بارگذاری شد.`,
        };
      })
      .catch((e: Error) => ({ ok: false, message: e.message || "بارگذاری ناموفق بود." }));
  };

  // Navigation between Roham Portal, Reader Library Home, and Book Reader (clean paths without #)
  const handleOpenReader = (bookId?: string) => {
    if (bookId) {
      const targetBook = books.find((b) => b.id === bookId);
      if (targetBook) {
        setActiveBookId(targetBook.id);
        setActiveChapterId(targetBook.chapters[0].id);
      }
    }
    setActiveView("reader-library");
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", "/reader");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleEnterBook = (bookId = activeBook.id, chapterId?: string) => {
    try { localStorage.setItem("smart_reader_active_book", bookId); } catch {}
    setActiveView("reader");
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", readerUrl(bookId, chapterId || books.find(book => book.id === bookId)?.chapters.find(ch => ch.id === activeChapterId)?.id));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleNavigate = (tab: RohamTab) => {
    setActiveView("portal");
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const nextPath = tab === "home" ? "/" : `/${tab}`;
      window.history.pushState(null, "", nextPath);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBackToPortal = () => {
    handleNavigate("home");
  };

  const [adminInitialTab, setAdminInitialTab] = useState<"overview" | "cms">("overview");
  const [selectedBlogSlug, setSelectedBlogSlug] = useState<string | null>(null);
  const [selectedNewsSlug, setSelectedNewsSlug] = useState<string | null>(null);

  const handleOpenAdmin = () => {
    setAdminInitialTab("overview");
    setActiveView("admin");
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", "/admin");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleOpenAdminCms = () => {
    setAdminInitialTab("cms");
    setActiveView("admin");
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", "/admin");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleOpenBlogPostFromCms = (slug: string) => {
    setSelectedBlogSlug(slug);
    setActiveView("portal");
    setActiveTab("blog");
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", `/blog?post=${encodeURIComponent(slug)}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleOpenNewsFromCms = (slug: string) => {
    setSelectedNewsSlug(slug);
    setActiveView("portal");
    setActiveTab("radar");
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", `/radar?news=${encodeURIComponent(slug)}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleJumpToChapter = (bookId: string, chapterId: string) => {
    setActiveBookId(bookId);
    setActiveChapterId(chapterId);
    handleEnterBook(bookId, chapterId);
  };

  const navigateSearch = (target: SearchTarget) => {
    if (target.type === "blog" && target.slug) return handleOpenBlogPostFromCms(target.slug);
    if (target.type === "news" && target.slug) return handleOpenNewsFromCms(target.slug);
    const book = books.find(b => b.id === target.bookId);
    if (!book) { setIsVocabularyOpen(true); return; }
    const chapter = book.chapters.find(c => c.id === target.chapterId) || book.chapters.find(c => target.text && normalizeSearch(c.content).includes(normalizeSearch(target.text))) || book.chapters[0];
    handleJumpToChapter(book.id, chapter.id);
    setFocusQuote({ text: target.text || "", anchor: target.anchor });
  };
  const globalAuthModal = (
    <>
    {deletedItem && deletedItem.owner === libraryOwner && <div role="status" className="fixed bottom-5 right-4 z-[120] bg-slate-900 text-white rounded-xl p-3 shadow-lg flex gap-3 text-sm">
      <span>مورد حذف شد.</span><button className="text-emerald-300" onClick={() => {
        if (deletedItem.highlight) setHighlights(prev => [deletedItem.highlight!, ...prev.filter(h => h.id !== deletedItem.highlight!.id)]);
        if (deletedItem.word) setSavedWords(prev => [deletedItem.word!, ...prev.filter(w => w.id !== deletedItem.word!.id)]);
        setDeletedItem(null);
      }}>بازگردانی</button><button aria-label="بستن پیام حذف" onClick={() => setDeletedItem(null)}>×</button>
    </div>}
    <UnifiedSearch
      books={books}
      highlights={highlights}
      words={savedWords}
      onNavigate={navigateSearch}
      isOpen={isUnifiedSearchOpen}
      onOpen={openUnifiedSearch}
      onClose={closeUnifiedSearch}
      loading={isUnifiedSearchLoading}
      onLoadComplete={finishUnifiedSearchLoading}
    />
    {noteDraft && <div className="fixed inset-0 z-[110] bg-black/60 flex items-center justify-center p-4" onClick={() => setNoteDraft(null)}>
      <form role="dialog" aria-modal="true" aria-label="یادداشت جدید" dir="rtl" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-2xl p-5 w-full max-w-lg space-y-4"
        onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === "Escape") setNoteDraft(null); }}
        onSubmit={event => { event.preventDefault(); if (!noteDraft.note.trim()) return; addHighlight(noteDraft.text, "blue", noteDraft.anchor, noteDraft.note.trim()); setNoteDraft(null); }}>
        <h2 className="font-bold">یادداشت برای متن انتخاب‌شده</h2>
        <p dir="auto" className="max-h-32 overflow-y-auto text-sm">{noteDraft.text}</p>
        <textarea autoFocus aria-label="متن یادداشت" required value={noteDraft.note} onChange={event => setNoteDraft({ ...noteDraft, note: event.target.value })} rows={5} className="w-full border rounded-lg p-3 bg-transparent" />
        <div className="flex gap-3"><button type="submit" disabled={!noteDraft.note.trim()} className="bg-blue-700 text-white px-4 py-2 rounded-lg disabled:opacity-40">ذخیره یادداشت</button><button type="button" onClick={() => setNoteDraft(null)}>انصراف</button></div>
      </form>
    </div>}
    <AuthAccountModal
      isOpen={isAuthModalOpen}
      onClose={() => setIsAuthModalOpen(false)}
      currentUser={currentUser}
      onAuthSuccess={(user) => {
        applyUserSyncData(user);
      }}
      onLogout={() => {
        setCurrentUser(null);
        ownerRef.current = "guest";
        setLibraryOwner("guest");
        setHighlights(readLibrary("highlights", "guest"));
        setSavedWords(readLibrary("vocab", "guest"));
        translationRequest.current++;
        setActiveTranslation(null);
        setLastSyncedAt(null);
      }}
      onTriggerManualSync={() => triggerCloudSync("merge")}
      isSyncing={isSyncing}
      lastSyncedAt={lastSyncedAt}
      highlights={highlights}
      savedWords={savedWords}
      preferences={preferences}
      books={books}
      onJumpToChapter={handleJumpToChapter}
      onOpenAdminPanel={handleOpenAdmin}
    />
    </>
  );

  // Render Admin Panel View (/admin)
  if (activeView === "admin") {
    return (
      <>
        <AdminPanel
          currentUser={currentUser}
          books={books}
          onBackToPortal={handleBackToPortal}
          onOpenReader={() => handleOpenReader()}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onSettingsUpdated={(newSettings) => setSiteSettings(newSettings)}
          initialTab={adminInitialTab}
          onOpenBlogPost={handleOpenBlogPostFromCms}
          onOpenNewsArticle={handleOpenNewsFromCms}
          onOpenSearch={openUnifiedSearch}
          portalTheme={portalTheme}
          onToggleTheme={handleTogglePortalTheme}
        />
        {globalAuthModal}
      </>
    );
  }

  // Render Roham Security Enterprise Portal
  if (activeView === "portal") {
    return (
      <div
        id="roham-portal"
        className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${
          portalTheme === "dark"
            ? "bg-slate-950 text-slate-100 dark"
            : "bg-[#fbfbf9] text-slate-900"
        }`}
        style={{ direction: "rtl" }}
      >
        {siteSettings?.announcementEnabled && siteSettings.announcementText && (
          <div
            className={`w-full border-b px-4 py-2 text-xs transition-colors ${
              portalTheme === "dark"
                ? "bg-gradient-to-l from-emerald-950 via-slate-900 to-emerald-950 border-emerald-500/30 text-slate-200"
                : "bg-emerald-50 border-emerald-200 text-emerald-950 shadow-2xs"
            }`}
          >
            <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center">
              <Megaphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              {siteSettings.announcementBadge && (
                <span
                  className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                    portalTheme === "dark"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-emerald-200/60 text-emerald-900"
                  }`}
                >
                  {siteSettings.announcementBadge}
                </span>
              )}
              <span>{siteSettings.announcementText}</span>
            </div>
          </div>
        )}

        <RohamHeader
          activeTab={activeTab}
          onSelectTab={handleNavigate}
          onOpenReader={() => handleOpenReader()}
          onOpenConsultation={() => setIsConsultationOpen(true)}
          onOpenEarlyAccess={() => setIsEarlyAccessOpen(true)}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onOpenAdmin={handleOpenAdmin}
          onOpenSearch={openUnifiedSearch}
          portalTheme={portalTheme}
          onTogglePortalTheme={handleTogglePortalTheme}
        />

        <main className="flex-1 w-full animate-in fade-in duration-200">
          {activeTab === "home" && (
            <HomeOverview
              onNavigate={handleNavigate}
              onOpenReader={() => handleOpenReader()}
              onOpenEarlyAccess={() => setIsEarlyAccessOpen(true)}
              onOpenConsultation={() => setIsConsultationOpen(true)}
              onOpenBlog={handleOpenBlogPostFromCms}
              onOpenNews={handleOpenNewsFromCms}
              portalTheme={portalTheme}
            />
          )}

          {activeTab === "anti-stealer" && (
            <AntiStealerSection
              onOpenEarlyAccess={() => setIsEarlyAccessOpen(true)}
              onBackToHome={() => handleNavigate("home")}
              portalTheme={portalTheme}
            />
          )}

          {activeTab === "courses" && (
            <CoursesSection
              onOpenEnrollModal={(course) => {
                setSelectedCourseForEnroll(course);
                setIsCourseEnrollOpen(true);
              }}
              onOpenConsultation={() => setIsConsultationOpen(true)}
              onOpenReader={() => handleOpenReader()}
              onBackToHome={() => handleNavigate("home")}
              portalTheme={portalTheme}
            />
          )}

          {activeTab === "blog" && (
            <BlogSection
              onOpenReader={(bookId, chapterId) => {
                if (bookId && chapterId) {
                  handleJumpToChapter(bookId, chapterId);
                } else {
                  handleOpenReader(bookId);
                }
              }}
              onOpenConsultation={() => setIsConsultationOpen(true)}
              onBackToHome={() => handleNavigate("home")}
              isAdmin={currentUser?.role === "admin"}
              onOpenAdminCms={handleOpenAdminCms}
              initialPostSlug={selectedBlogSlug}
              portalTheme={portalTheme}
            />
          )}

          {activeTab === "radar" && (
            <ThreatRadarSection
              onBackToHome={() => handleNavigate("home")}
              onOpenReader={() => handleOpenReader()}
              onOpenConsultation={() => setIsConsultationOpen(true)}
              onOpenEarlyAccess={() => setIsEarlyAccessOpen(true)}
              isAdmin={currentUser?.role === "admin"}
              onOpenAdminCms={handleOpenAdminCms}
              initialNewsSlug={selectedNewsSlug}
              portalTheme={portalTheme}
            />
          )}

          {activeTab === "services" && (
            <ServicesSection
              onOpenConsultation={() => setIsConsultationOpen(true)}
              onBackToHome={() => handleNavigate("home")}
              portalTheme={portalTheme}
            />
          )}
        </main>

        <RohamFooter
          onOpenReader={() => handleOpenReader()}
          onOpenConsultation={() => setIsConsultationOpen(true)}
          onOpenEarlyAccess={() => setIsEarlyAccessOpen(true)}
          onNavigate={handleNavigate}
          portalTheme={portalTheme}
        />

        {/* Global Modals for Roham Site */}
        <EarlyAccessModal
          isOpen={isEarlyAccessOpen}
          onClose={() => setIsEarlyAccessOpen(false)}
        />
        <ConsultationModal
          isOpen={isConsultationOpen}
          onClose={() => setIsConsultationOpen(false)}
        />
        <CourseEnrollModal
          isOpen={isCourseEnrollOpen}
          onClose={() => {
            setIsCourseEnrollOpen(false);
            setSelectedCourseForEnroll(null);
          }}
          selectedCourse={selectedCourseForEnroll}
        />
        {globalAuthModal}
      </div>
    );
  }

  // Render Reader Library Home Page (with the Reader's own format & theme)
  if (activeView === "reader-library") {
    return (
      <div className={`theme-${preferences.theme}`}>
        <ReaderLibraryHome
          book={activeBook}
          preferences={preferences}
          onUpdatePreferences={handleUpdatePreferences}
          books={books}
          onSelectBook={(bookId) => {
            const book = books.find(b => b.id === bookId);
            if (!book) return;
            let lastChapter = currentUser?.syncData?.readingProgress?.find(progress => progress.bookId === book.id)?.chapterId;
            try { lastChapter = JSON.parse(localStorage.getItem(`smart_reader_chapters_${libraryOwner}`) || "{}")[book.id] || lastChapter; } catch {}
            const chapter = book.chapters.find(ch => ch.id === lastChapter) || book.chapters[0];
            handleJumpToChapter(book.id, chapter.id);
          }}
          onBackToPortal={handleBackToPortal}
          onOpenToc={() => setIsTocOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenHighlights={() => setIsHighlightsOpen(true)}
          onOpenVocabulary={() => setIsVocabularyOpen(true)}
          onOpenLibraryData={() => setIsLibraryOpen(true)}
          highlightsCount={highlights.filter((h) => h.bookId === activeBook.id).length}
          savedWordsCount={savedWords.length}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onOpenAdmin={handleOpenAdmin}
          onOpenSearch={openUnifiedSearch}
        />

        <TableOfContentsDrawer
          isOpen={isTocOpen}
          onClose={() => setIsTocOpen(false)}
          books={books}
          activeBook={activeBook}
          activeChapter={activeChapter}
          onSelectBook={(book) => {
            setActiveBookId(book.id);
            setActiveChapterId(book.chapters[0].id);
          }}
          onSelectChapter={(chapter) => {
            setActiveChapterId(chapter.id);
            setIsTocOpen(false);
            handleEnterBook(activeBook.id, chapter.id);
          }}
        />

        <ReaderSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          preferences={preferences}
          onUpdatePreferences={handleUpdatePreferences}
        />

        <HighlightsDrawer
          isOpen={isHighlightsOpen}
          onClose={() => setIsHighlightsOpen(false)}
          highlights={highlights.filter((h) => h.bookId === activeBook.id)}
          chapters={activeBook.chapters}
          onUpdateColor={(id, color) => setHighlights(prev => prev.map(h => h.id === id ? { ...h, color, updatedAt: new Date().toISOString() } : h))}
          onDeleteHighlight={(id) => { setDeletedItem({ owner: libraryOwner, highlight: highlights.find(h => h.id === id) }); setHighlights(prev => prev.filter(h => h.id !== id)); }}
          onUpdateNote={(id, note) => {
            setHighlights((prev) =>
              prev.map((h) => (h.id === id ? { ...h, note, updatedAt: new Date().toISOString() } : h))
            );
          }}
          onNavigateToChapter={(chapterId, highlight) => {
            setActiveChapterId(chapterId);
            setFocusQuote(highlight ? { text: highlight.text, anchor: highlight.anchor } : undefined);
            setIsHighlightsOpen(false);
            handleEnterBook(activeBook.id, chapterId);
          }}
        />

        <VocabularyDrawer
          isOpen={isVocabularyOpen}
          onClose={() => setIsVocabularyOpen(false)}
          savedWords={savedWords}
          onUpdateWord={word => setSavedWords(prev => prev.map(w => w.id === word.id ? { ...word, updatedAt: new Date().toISOString() } : w))}
          onNavigateToWord={word => navigateSearch({ type: "word", bookId: word.bookId || books.find(b => b.title === word.bookTitle)?.id, chapterId: word.chapterId, text: word.word })}
          onDeleteWord={(id) => { setDeletedItem({ owner: libraryOwner, word: savedWords.find(w => w.id === id) }); setSavedWords(prev => prev.filter(w => w.id !== id)); }}
        />

        <LibraryDataModal
          isOpen={isLibraryOpen}
          onClose={() => setIsLibraryOpen(false)}
          highlightsCount={highlights.length}
          savedWordsCount={savedWords.length}
          onExport={handleExportLibrary}
          onImport={handleImportLibrary}
        />
        {globalAuthModal}
      </div>
    );
  }

  // Render Full Interactive Technical Reader
  return (
    <div
      id="app-root"
      className={`min-h-screen min-h-dvh flex flex-col transition-colors duration-200 theme-${preferences.theme}`}
      style={{
        backgroundColor: "var(--bg-reader)",
        color: "var(--text-main)",
      }}
    >
      {/* Top Reading Navbar */}
      <ReaderNavbar
        book={activeBook}
        currentChapter={activeChapter}
        preferences={preferences}
        onUpdatePreferences={handleUpdatePreferences}
        onOpenToc={() => setIsTocOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHighlights={() => setIsHighlightsOpen(true)}
        onOpenVocabulary={() => setIsVocabularyOpen(true)}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        highlightsCount={highlights.filter((h) => h.bookId === activeBook.id).length}
        savedWordsCount={savedWords.length}
        hasEditions={availableEditions.length > 1}
        targetLanguageLabel={targetLanguageLabel}
        onToggleBookLanguage={handleToggleBookLanguage}
        onBackToPortal={handleBackToPortal}
        onBackToLibrary={() => handleOpenReader()}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenAdmin={handleOpenAdmin}
          onOpenSearch={openUnifiedSearch}
      />

      {/* Helpful Quick Tip Banner */}
      {showWelcomeTip && (
        <div
          id="welcome-guide-banner"
          className="max-w-3xl mx-3 sm:mx-auto mt-3 sm:mt-4 px-3 sm:px-5 py-2.5 rounded-2xl bg-blue-50/90 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200 text-xs flex items-center justify-between gap-2 sm:gap-3 shadow-xs animate-in fade-in slide-in-from-top-2 duration-300"
          style={{ direction: "rtl" }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="text-[11px] sm:text-xs leading-relaxed">
              <strong>راهنمای سریع:</strong> برای ترجمه روی واژهٔ انگلیسی بزنید؛ اندازهٔ قلم از نوار پایین و پوسته و ابزارهای بیشتر از بالای صفحه در دسترس است.
            </span>
          </div>
          <button
            onClick={() => setShowWelcomeTip(false)}
            className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 px-2.5 py-1 rounded-lg bg-blue-100/80 dark:bg-blue-900/80 cursor-pointer"
          >
            بستن
          </button>
        </div>
      )}

      {/* Main Chapter Content */}
      <main className="flex-1 w-full">
        {chapterContent.loading ? <div role="status" className="p-12 text-center">در حال دریافت متن فصل…</div>
          : chapterContent.error ? <div role="alert" className="p-12 text-center space-y-3"><p>{chapterContent.error}</p><button onClick={chapterContent.retry} className="bg-emerald-700 text-white px-4 py-2 rounded-lg">تلاش دوباره</button></div>
          : <ChapterViewer
          chapter={activeChapter}
          bookId={activeBook.id}
          podcastBookId={activeBook.podcastBookId}
          preferences={preferences}
          highlights={highlights}
          focusQuote={focusQuote}
          onWordClick={handleWordClick}
          onSelectionAction={handleSelectionAction}
        />}

        {/* Chapter Navigation Bottom Bar */}
        <ChapterBottomBar
          currentChapter={activeChapter}
          chapters={activeBook.chapters}
          onSelectChapter={(ch) => {
            startTransition(() => {
              handleJumpToChapter(activeBook.id, ch.id);
            });
          }}
          onBackToPortal={handleBackToPortal}
        />
      </main>

      {/* Translation Bottom Sheet / Card */}
      <TranslationCard
        translation={activeTranslation}
        loading={translationLoading}
        onClose={() => { translationRequest.current++; setTranslationLoading(false); setActiveTranslation(null); }}
        onSaveWord={handleSaveWord}
        onAddHighlight={handleAddHighlightFromCard}
        onAddNote={handleAddNoteFromCard}
        isSaved={isWordSaved}
      />

      {/* Table of Contents Drawer */}
      <TableOfContentsDrawer
        isOpen={isTocOpen}
        onClose={() => setIsTocOpen(false)}
        activeBook={activeBook}
        activeChapter={activeChapter}
        onSelectChapter={(ch) => {
          handleJumpToChapter(activeBook.id, ch.id);
        }}
        onBackToPortal={handleBackToPortal}
        onBackToLibrary={() => handleOpenReader()}
      />

      {/* Typography & Reading Settings Modal */}
      <ReaderSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        preferences={preferences}
        onUpdatePreferences={handleUpdatePreferences}
      />

      {/* Highlights & Notes Drawer */}
      <HighlightsDrawer
        isOpen={isHighlightsOpen}
        onClose={() => setIsHighlightsOpen(false)}
        highlights={highlights.filter((h) => h.bookId === activeBook.id)}
        chapters={activeBook.chapters}
        onUpdateColor={(id, color) => setHighlights(prev => prev.map(h => h.id === id ? { ...h, color, updatedAt: new Date().toISOString() } : h))}
          onDeleteHighlight={(id) => { setDeletedItem({ owner: libraryOwner, highlight: highlights.find(h => h.id === id) }); setHighlights(prev => prev.filter(h => h.id !== id)); }}
        onUpdateNote={(id, note) => {
          setHighlights((prev) =>
            prev.map((h) => (h.id === id ? { ...h, note, updatedAt: new Date().toISOString() } : h))
          );
        }}
        onNavigateToChapter={(chapterId, highlight) => {
          setActiveChapterId(chapterId);
          setFocusQuote(highlight ? { text: highlight.text, anchor: highlight.anchor } : undefined);
        }}
      />

      {/* Saved Vocabulary Drawer */}
      <VocabularyDrawer
        isOpen={isVocabularyOpen}
        onClose={() => setIsVocabularyOpen(false)}
        savedWords={savedWords}
        onUpdateWord={word => setSavedWords(prev => prev.map(w => w.id === word.id ? { ...word, updatedAt: new Date().toISOString() } : w))}
        onNavigateToWord={word => navigateSearch({ type: "word", bookId: word.bookId || books.find(b => b.title === word.bookTitle)?.id, chapterId: word.chapterId, text: word.word })}
        onDeleteWord={(id) => { setDeletedItem({ owner: libraryOwner, word: savedWords.find(w => w.id === id) }); setSavedWords(prev => prev.filter(w => w.id !== id)); }}
      />

      {/* Library Data (export / import) Modal */}
      <LibraryDataModal
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        highlightsCount={highlights.length}
        savedWordsCount={savedWords.length}
        onExport={handleExportLibrary}
        onImport={handleImportLibrary}
      />

      {/* Available editions for this work */}
      {isTranslationPickerOpen && (
        <div
          id="translation-picker-backdrop"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setIsTranslationPickerOpen(false)}
        >
          <div
            id="translation-picker-dialog"
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
            style={{ direction: "rtl" }}
          >
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Languages className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-bold text-base sm:text-lg">انتخاب ترجمه یا زبان</h3>
              </div>
              <button
                id="close-translation-picker-btn"
                onClick={() => setIsTranslationPickerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 sm:p-4 space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400 px-1 pb-1">
                در صورت وجود، فصل متناظر باز می‌شود؛ در غیر این صورت از ابتدای نسخه شروع می‌کنید:
              </p>
              {availableEditions.map((edition) => {
                const isActive = edition.id === activeBook.id;
                return (
                  <button
                    key={edition.id}
                    id={`translation-option-${edition.id}`}
                    onClick={() => handleSelectEdition(edition.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-semibold transition-all ${
                      isActive
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                        : "bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400 dark:hover:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Languages
                        className={`w-4 h-4 ${
                          isActive
                            ? "text-emerald-100"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      />
                      <span>{edition.editionLabel || edition.language.toUpperCase()}</span>
                    </span>
                    {isActive && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {globalAuthModal}
    </div>
  );
}
