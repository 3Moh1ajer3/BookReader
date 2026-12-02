"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  AdminDashboardData,
  PortalLead,
  RohamUser,
  SiteSettings,
  fetchAdminDashboard,
  adminCreateUser,
  adminUpdateUser,
  adminDeleteUser,
  adminUpdateLead,
  adminDeleteLead,
  adminUpdateSettings,
} from "@/lib/authSync";
import { Book } from "@/types/reader";
import {
  ShieldCheck,
  Users,
  Inbox,
  Settings,
  Headphones,
  LayoutDashboard,
  RefreshCw,
  ArrowRight,
  BookOpen,
  Search,
  UserPlus,
  Trash2,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Download,
  Megaphone,
  Server,
  Sparkles,
  Highlighter,
  Bookmark,
  Ban,
  Check,
  Save,
  FileText,
  Menu,
  X,
  Sun,
  Moon,
} from "lucide-react";
import "./admin.css";
import { AdminPublisher } from "./roham/AdminPublisher";
import { AdminContentManager } from "./roham/AdminContentManager";

interface AdminPanelProps {
  currentUser: RohamUser | null;
  books: Book[];
  onBackToPortal: () => void;
  onOpenReader: () => void;
  onOpenAuthModal: () => void;
  onSettingsUpdated: (settings: SiteSettings) => void;
  initialTab?: AdminTab;
  onOpenBlogPost?: (slug: string) => void;
  onOpenNewsArticle?: (slug: string) => void;
  portalTheme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSearch?: (trigger?: HTMLElement | null) => void;
}

export type AdminTab = "overview" | "cms" | "publisher" | "leads" | "users" | "podcasts" | "settings";

const toPersianDigits = (num: number | string): string => {
  const persianDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(num).replace(/\d/g, (d) => persianDigits[Number(d)]);
};

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  books,
  onBackToPortal,
  onOpenReader,
  onOpenAuthModal,
  onSettingsUpdated,
  initialTab,
  onOpenBlogPost,
  onOpenNewsArticle,
  portalTheme,
  onToggleTheme,
  onOpenSearch,
}) => {
  const [activeTab, setActiveTabState] = useState<AdminTab>(initialTab || "overview");
  const publisherDirty = React.useRef(false);
  const setActiveTab = (tab: AdminTab) => {
    if (activeTab === "publisher" && tab !== "publisher" && publisherDirty.current && !window.confirm("تغییرات یا پیش‌نویس ذخیره‌نشده کنار گذاشته شود؟")) return;
    setActiveTabState(tab);
  };
  const leavePanel = (action: () => void) => {
    if (publisherDirty.current && !window.confirm("تغییرات یا پیش‌نویس ذخیره‌نشده کنار گذاشته شود؟")) return;
    action();
  };
  const [localTheme, setLocalTheme] = useState<"light" | "dark">("light");
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const theme = portalTheme || localTheme;

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setLocalTheme(next);
    if (onToggleTheme) onToggleTheme();
    try {
      localStorage.setItem("roham_portal_theme", next);
    } catch {}
  };

  const isDark = theme === "dark";
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Leads filter state
  const [leadTypeFilter, setLeadTypeFilter] = useState<string>("all");
  const [leadStatusFilter, setLeadStatusFilter] = useState<string>("all");

  // Users search & create state
  const [userSearch, setUserSearch] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [newUserRole, setNewUserRole] = useState<"user" | "admin">("user");
  const [resetPassUserId, setResetPassUserId] = useState<string | null>(null);
  const [resetPassValue, setResetPassValue] = useState("");

  // Settings draft state
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const showNotice = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminDashboard();
      if (res.ok && res.data) {
        setDashboard(res.data);
        setSettingsDraft(res.data.settings);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!currentUser || currentUser.role !== "admin") {
      return;
    }
    let cancelled = false;
    fetchAdminDashboard()
      .then((res) => {
        if (!cancelled && res.ok && res.data) {
          setDashboard(res.data);
          setSettingsDraft(res.data.settings);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  // If not logged in or not admin, show access gate
  if (!currentUser || currentUser.role !== "admin") {
    return (
      <div
        data-theme={theme}
        className="roham-admin min-h-screen admin-canvas admin-ink flex flex-col items-center justify-center p-6"
        style={{ direction: "rtl" }}
      >
        <div className="max-w-md w-full admin-surface border admin-border rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-extrabold admin-ink">پنل مدیریت ارشد رهام</h1>
          <p className="text-xs sm:text-sm admin-muted leading-relaxed">
            برای دسترسی به پنل مدیریت سایت، کنترل کاربران، درخواست‌های سازمانی و تنظیمات هاست، ابتدا با حساب مدیر ارشد وارد شوید.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              onClick={onOpenAuthModal}
              className="flex-1 py-3 rounded-xl admin-primary hover:admin-primary admin-ink font-bold text-xs cursor-pointer"
            >
              ورود به حساب مدیریت
            </button>
            <button
              onClick={() => leavePanel(onBackToPortal)}
              className="py-3 px-4 rounded-xl admin-soft hover:admin-soft admin-muted font-semibold text-xs cursor-pointer"
            >
              بازگشت به سایت
            </button>
          </div>
        </div>
      </div>
    );
  }

  const users = dashboard?.users || [];
  const leads = dashboard?.leads || [];
  const totalHighlights = users.reduce((acc, u) => acc + (u.syncData?.highlights?.length || 0), 0);
  const totalVocab = users.reduce((acc, u) => acc + (u.syncData?.savedWords?.length || 0), 0);
  const newLeadsCount = leads.filter((l) => l.status === "new").length;

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminCreateUser({
      name: newUserName,
      email: newUserEmail,
      password: newUserPass,
      role: newUserRole,
    });
    if (!res.ok) {
      showNotice("err", res.error || "خطا در ایجاد کاربر");
    } else {
      showNotice("ok", res.message || "کاربر ایجاد شد.");
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPass("");
      loadDashboard();
    }
  };

  const handleToggleUserRole = async (u: RohamUser) => {
    const nextRole = u.role === "admin" ? "user" : "admin";
    const res = await adminUpdateUser({ userId: u.id, role: nextRole });
    if (!res.ok) {
      showNotice("err", res.error || "خطا در تغییر سطح دسترسی");
    } else {
      showNotice("ok", `نقش «${u.name}» به ${nextRole === "admin" ? "مدیر ارشد" : "کاربر عادی"} تغییر یافت.`);
      loadDashboard();
    }
  };

  const handleToggleUserStatus = async (u: RohamUser) => {
    const nextStatus = u.status === "suspended" ? "active" : "suspended";
    const res = await adminUpdateUser({ userId: u.id, status: nextStatus });
    if (!res.ok) {
      showNotice("err", res.error || "خطا در تغییر وضعیت کاربر");
    } else {
      showNotice("ok", `وضعیت حساب «${u.name}» بروزرسانی شد.`);
      loadDashboard();
    }
  };

  const handleResetUserPassword = async (userId: string) => {
    if (resetPassValue.length < 6) {
      showNotice("err", "رمز عبور جدید باید حداقل ۶ کاراکتر باشد.");
      return;
    }
    const res = await adminUpdateUser({ userId, newPassword: resetPassValue });
    if (!res.ok) {
      showNotice("err", res.error || "خطا در تغییر رمز عبور");
    } else {
      showNotice("ok", "رمز عبور کاربر با موفقیت تغییر یافت.");
      setResetPassUserId(null);
      setResetPassValue("");
    }
  };

  const handleDeleteUser = async (u: RohamUser) => {
    const res = await adminDeleteUser(u.id);
    if (!res.ok) {
      showNotice("err", res.error || "خطا در حذف کاربر");
    } else {
      showNotice("ok", "کاربر حذف شد.");
      loadDashboard();
    }
  };

  const handleUpdateLeadStatus = async (leadId: string, status: PortalLead["status"]) => {
    const res = await adminUpdateLead({ leadId, status });
    if (res.ok) {
      showNotice("ok", "وضعیت درخواست بروزرسانی شد.");
      loadDashboard();
    }
  };

  const handleUpdateLeadNote = async (leadId: string, adminNote: string) => {
    const res = await adminUpdateLead({ leadId, adminNote });
    if (res.ok) {
      showNotice("ok", "یادداشت مدیریتی ذخیره شد.");
      loadDashboard();
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    const res = await adminDeleteLead(leadId);
    if (res.ok) {
      showNotice("ok", "درخواست حذف شد.");
      loadDashboard();
    }
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      const res = await adminUpdateSettings(settingsDraft);
      if (!res.ok || !res.settings) {
        showNotice("err", res.error || "خطا در ذخیره تنظیمات");
      } else {
        setSettingsDraft(res.settings);
        onSettingsUpdated(res.settings);
        showNotice("ok", res.message || "تنظیمات با موفقیت در سرور ذخیره شد.");
        loadDashboard();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDownloadFullBackup = () => {
    if (!dashboard) return;
    const blob = new Blob([JSON.stringify(dashboard, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `roham-cpanel-backup-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice("ok", "فایل پشتیبان کامل دیتابیس دانلود شد.");
  };

  const handleExportLeadsCsv = () => {
    if (!leads.length) return;
    const headers = ["ID", "Type", "Name", "Contact", "Organization", "Subject", "TrackingCode", "Status", "CreatedAt"];
    const rows = leads.map((l) => [
      l.id,
      l.type,
      `"${(l.name || "").replace(/"/g, '""')}"`,
      `"${(l.contact || "").replace(/"/g, '""')}"`,
      `"${(l.organization || "").replace(/"/g, '""')}"`,
      `"${(l.subject || "").replace(/"/g, '""')}"`,
      l.trackingCode || "",
      l.status,
      l.createdAt,
    ]);
    const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roham-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredLeads = leads.filter((l) => {
    if (leadTypeFilter !== "all" && l.type !== leadTypeFilter) return false;
    if (leadStatusFilter !== "all" && l.status !== leadStatusFilter) return false;
    return true;
  });

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q)
    );
  });

  const mainBook = books[0];
  const chaptersForPodcasts = (mainBook?.chapters || []).filter((c) => c.id !== "front-matter");

  const navItems = [
    { id: "overview", label: "نمای کلی", icon: LayoutDashboard },
    { id: "publisher", label: "دستیار تولید محتوا", icon: Sparkles },
    {
      id: "cms",
      label: "مدیریت مقالات و اخبار",
      icon: FileText,
      badge: "CMS",
    },
    {
      id: "leads",
      label: "درخواست‌ها و ثبت‌نام‌ها",
      icon: Inbox,
      badge: newLeadsCount > 0 ? toPersianDigits(newLeadsCount) : undefined,
    },
    {
      id: "users",
      label: "مدیریت کاربران و مطالعه",
      icon: Users,
      badge: toPersianDigits(users.length),
    },
    { id: "podcasts", label: "مدیریت کتاب و پادکست‌ها", icon: Headphones },
    { id: "settings", label: "تنظیمات سایت و اطلاعیه", icon: Settings },
  ];

  const currentNavItem = navItems.find((n) => n.id === activeTab) || navItems[0];
  const CurrentTabIcon = currentNavItem.icon;

  return (
    <div
      id="roham-admin-panel"
      data-theme={theme}
      className="roham-admin min-h-screen flex flex-col font-sans transition-colors duration-200 admin-canvas admin-ink"
      style={{ direction: "rtl" }}
    >
      {/* Top Admin Header */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
        isDark ? "admin-border admin-canvas" : "admin-border admin-surface shadow-xs"
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => leavePanel(onBackToPortal)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                isDark
                  ? "admin-surface admin-border hover:admin-accent-border admin-ink"
                  : "admin-soft admin-border hover:admin-accent-border admin-ink"
              }`}
            >
              <ArrowRight className="w-3.5 h-3.5 admin-accent" />
              <span>سایت اصلی</span>
            </button>
            <button
              onClick={() => leavePanel(onOpenReader)}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                isDark
                  ? "admin-surface admin-border hover:admin-accent-border admin-ink"
                  : "admin-soft admin-border hover:admin-accent-border admin-ink"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 admin-accent" />
              <span>کتابخوان</span>
            </button>
            <div className="h-5 w-px hidden sm:block admin-soft" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg admin-accent-soft border admin-accent-border flex items-center justify-center admin-accent">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-xs sm:text-sm font-extrabold admin-ink">
                  مدیریت رهام
                </h1>
                <p className="text-[10px] hidden sm:block admin-muted">
                  مدیریت کاربران، همگام‌سازی ابری، درخواست‌های سازمانی و مقالات
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenSearch && (
              <button
                onClick={event => onOpenSearch(event.currentTarget)}
                aria-label="جستجو در سایت و کتابخانه"
                title="جستجوی یکپارچه · Ctrl+K"
                className={`h-10 w-10 rounded-xl border cursor-pointer transition-colors grid place-items-center ${
                  isDark
                    ? "admin-surface admin-border hover:admin-border admin-ink"
                    : "admin-soft admin-border hover:admin-border admin-ink"
                }`}
              >
                <Search className="w-4 h-4 admin-accent" />
              </button>
            )}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                isDark
                  ? "admin-surface admin-border hover:admin-border text-amber-400"
                  : "admin-soft admin-border hover:admin-border admin-accent"
              }`}
              title={isDark ? "تغییر به حالت روشن (Light)" : "تغییر به حالت تاریک (Dark)"}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={loadDashboard}
              className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                isDark
                  ? "admin-surface admin-border hover:admin-border admin-muted"
                  : "admin-soft admin-border hover:admin-border admin-ink"
              }`}
              title="بروزرسانی اطلاعات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin admin-accent" : ""}`} />
            </button>
            <button
              onClick={handleDownloadFullBackup}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl admin-accent-soft border admin-accent-border hover:admin-accent-soft admin-accent text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">پشتیبان دیتابیس</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 shadow-lg ${
              toast.type === "ok"
                ? "admin-accent-soft admin-accent-border admin-accent"
                : "bg-rose-50 dark:bg-rose-950/80 border-rose-200 dark:border-rose-700/70 text-rose-800 dark:text-rose-200"
            }`}
          >
            {toast.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 admin-accent shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Mobile Drawer (Slide-over side menu) */}
      {isMobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200 lg:hidden"
          onClick={() => setIsMobileDrawerOpen(false)}
          style={{ direction: "rtl" }}
        >
          <div
            className="w-72 max-w-[85vw] h-full p-4 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-200 admin-surface admin-ink border-l admin-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b admin-border">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-amber-500" />
                  <span className="font-bold text-sm admin-ink">بخش‌های پنل ادمین</span>
                </div>
                <button
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="p-1.5 rounded-lg admin-muted hover:admin-ink hover:admin-soft transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id as AdminTab);
                        setIsMobileDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-xs font-bold transition-all text-right cursor-pointer ${
                        isActive
                          ? "admin-primary admin-ink shadow-sm"
                          : isDark
                          ? "admin-muted hover:admin-ink hover:admin-soft"
                          : "admin-ink hover:admin-ink hover:admin-soft"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                            isActive
                              ? "admin-surface admin-ink"
                              : isDark
                              ? "admin-soft admin-accent"
                              : "admin-accent-soft admin-accent border admin-accent-border"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t admin-border space-y-2">
              <button
                onClick={toggleTheme}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold admin-soft admin-ink admin-muted cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 admin-accent" />}
                  <span>حالت نمایش ({isDark ? "تاریک" : "روشن"})</span>
                </span>
                <span className="text-[11px] admin-muted">تغییر</span>
              </button>
              <button
                onClick={() => leavePanel(onBackToPortal)}
                className="w-full py-2.5 rounded-xl admin-soft admin-ink text-xs font-bold cursor-pointer"
              >
                بازگشت به سایت اصلی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-1 flex flex-col lg:flex-row gap-6">
        {/* Mobile Navigation Trigger Card */}
        <div className={`lg:hidden w-full p-3 rounded-2xl border flex items-center justify-between gap-3 ${
          isDark ? "admin-surface admin-border admin-ink" : "admin-surface admin-border admin-ink shadow-xs"
        }`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl admin-accent-soft border admin-accent-border flex items-center justify-center admin-accent shrink-0">
              <CurrentTabIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] admin-muted">بخش در حال مشاهده:</div>
              <div className="text-xs font-bold truncate">
                {currentNavItem.label}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl admin-primary hover:admin-primary admin-ink text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-xs"
          >
            <Menu className="w-4 h-4" />
            <span>منوی بخش‌ها</span>
          </button>
        </div>

        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:block lg:w-64 shrink-0 space-y-2">
          <div className={`p-2 rounded-2xl border flex flex-col gap-1 ${
            isDark ? "admin-surface admin-border" : "admin-surface admin-border shadow-xs"
          }`}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as AdminTab)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "admin-primary admin-ink shadow-sm"
                      : "admin-muted hover:admin-ink hover:admin-soft"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                        isActive
                          ? "admin-surface admin-ink"
                          : isDark
                          ? "admin-soft admin-accent"
                          : "admin-accent-soft admin-accent border admin-accent-border"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="admin-card space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold admin-accent"><Server size={16} /> ارتباط با سرور</div>
            <p className="admin-muted leading-6">{loading ? "در حال دریافت اطلاعات…" : dashboard ? "اطلاعات از سرور دریافت شد." : "پاسخی دریافت نشد. اتصال و نشست مدیریت را بررسی کنید."}</p>
            {dashboard?.serverInfo?.phpVersion && <div className="flex justify-between admin-muted"><span>نسخه PHP</span><span dir="ltr" className="font-mono">{dashboard.serverInfo.phpVersion}</span></div>}
          </div>
        </aside>

        {/* Tab Content Area */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* 1. OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-2xl admin-surface border admin-border space-y-1.5">
                  <div className="flex items-center justify-between admin-muted text-xs">
                    <span>کاربران ثبت‌نامی</span>
                    <Users className="w-4 h-4 admin-accent" />
                  </div>
                  <div className="text-2xl font-extrabold admin-ink">
                    {toPersianDigits(users.length)}
                  </div>
                  <div className="text-[11px] admin-accent">همگام‌سازی ابری فعال</div>
                </div>

                <div className="p-4 rounded-2xl admin-surface border admin-border space-y-1.5">
                  <div className="flex items-center justify-between admin-muted text-xs">
                    <span>درخواست‌های سازمانی و دوره‌ها</span>
                    <Inbox className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-extrabold admin-ink">
                    {toPersianDigits(leads.length)}
                  </div>
                  <div className="text-[11px] text-amber-400">
                    {toPersianDigits(newLeadsCount)} درخواست جدید
                  </div>
                </div>

                <div className="p-4 rounded-2xl admin-surface border admin-border space-y-1.5">
                  <div className="flex items-center justify-between admin-muted text-xs">
                    <span>هایلایت‌های ابری کاربران</span>
                    <Highlighter className="w-4 h-4 admin-accent" />
                  </div>
                  <div className="text-2xl font-extrabold admin-ink">
                    {toPersianDigits(totalHighlights)}
                  </div>
                  <div className="text-[11px] admin-muted">ذخیره‌شده در سرور</div>
                </div>

                <div className="p-4 rounded-2xl admin-surface border admin-border space-y-1.5">
                  <div className="flex items-center justify-between admin-muted text-xs">
                    <span>واژگان ذخیره‌شده کاربران</span>
                    <Bookmark className="w-4 h-4 admin-accent" />
                  </div>
                  <div className="text-2xl font-extrabold admin-ink">
                    {toPersianDigits(totalVocab)}
                  </div>
                  <div className="text-[11px] admin-muted">در بانک واژگان ابری</div>
                </div>
              </div>

              <div className="admin-card flex items-center justify-between gap-4 flex-wrap">
                <div><h3 className="font-bold text-sm">محتوای تازه، از یک منبع معتبر</h3><p className="text-xs admin-muted mt-2">پیش‌نویس بسازید، بازبینی کنید و برای انتشار آماده شوید.</p></div>
                <button onClick={() => setActiveTab("publisher")} className="admin-action admin-primary"><Sparkles size={16} /> ساخت پیش‌نویس</button>
              </div>

              {/* Recent Leads & Recent Users */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl admin-surface border admin-border space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold admin-ink">آخرین درخواست‌های ثبت‌شده در پورتال</h3>
                    <button
                      onClick={() => setActiveTab("leads")}
                      className="text-xs admin-accent hover:underline cursor-pointer"
                    >
                      مشاهده همه
                    </button>
                  </div>
                  {leads.length === 0 ? (
                    <p className="text-xs admin-muted py-6 text-center">
                      هنوز درخواستی در فرم‌های مشاوره، دوره‌ها یا بتا ثبت نشده است.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {leads.slice(0, 4).map((l) => (
                        <div
                          key={l.id}
                          className="p-3 rounded-xl admin-canvas border admin-border flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold admin-ink truncate">{l.name}</div>
                            <div className="text-[11px] admin-muted truncate">
                              {l.subject || l.type} — {l.contact}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-md admin-accent-soft admin-accent border admin-accent-border text-[10px] shrink-0">
                            {l.status === "new" ? "جدید" : l.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-2xl admin-surface border admin-border space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold admin-ink">کاربران و وضعیت همگام‌سازی</h3>
                    <button
                      onClick={() => setActiveTab("users")}
                      className="text-xs admin-accent hover:underline cursor-pointer"
                    >
                      مدیریت کاربران
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {users.slice(0, 4).map((u) => (
                      <div
                        key={u.id}
                        className="p-3 rounded-xl admin-canvas border admin-border flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold admin-ink truncate">{u.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded admin-soft admin-muted">
                              {u.role === "admin" ? "مدیر" : "کاربر"}
                            </span>
                          </div>
                          <div className="text-[11px] admin-muted font-mono truncate">
                            {u.email}
                          </div>
                        </div>
                        <div className="text-left text-[11px] admin-muted shrink-0">
                          <div>{toPersianDigits(u.syncData?.highlights?.length || 0)} هایلایت</div>
                          <div>{toPersianDigits(u.syncData?.savedWords?.length || 0)} واژه</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. LEADS & SUBMISSIONS CRM TAB */}
          {activeTab === "leads" && (
            <div className="p-5 sm:p-6 rounded-2xl admin-surface border admin-border space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b admin-border pb-4">
                <div>
                  <h2 className="text-base font-extrabold admin-ink">
                    مدیریت درخواست‌های مشاوره، ثبت‌نام دوره‌ها و بتای آنتی‌استیلر
                  </h2>
                  <p className="text-xs admin-muted mt-0.5">
                    تمامی فرم‌هایی که بازدیدکنندگان در سایت پر می‌کنند مستقیماً در این بخش ثبت می‌شوند.
                  </p>
                </div>
                {leads.length > 0 && (
                  <button
                    onClick={handleExportLeadsCsv}
                    className="px-3.5 py-2 rounded-xl admin-primary hover:admin-primary admin-ink text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>خروجی اکسل (CSV)</span>
                  </button>
                )}
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {[
                  { id: "all", label: "همه فرم‌ها" },
                  { id: "consultation", label: "مشاوره سازمانی" },
                  { id: "course_enroll", label: "ثبت‌نام دوره‌ها" },
                  { id: "early_access", label: "بتای آنتی‌استیلر" },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setLeadTypeFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl border font-semibold cursor-pointer ${
                      leadTypeFilter === f.id
                        ? "admin-primary admin-accent-border admin-ink"
                        : "admin-canvas admin-border admin-muted hover:admin-ink"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                <select
                  value={leadStatusFilter}
                  onChange={(e) => setLeadStatusFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl admin-canvas border admin-border admin-muted text-xs"
                >
                  <option value="all">همه وضعیت‌ها</option>
                  <option value="new">جدید</option>
                  <option value="reviewing">در حال بررسی</option>
                  <option value="contacted">تماس گرفته شد</option>
                  <option value="archived">بایگانی شده</option>
                </select>
              </div>

              {filteredLeads.length === 0 ? (
                <div className="py-12 text-center text-xs admin-muted">
                  درخواستی مطابق با فیلتر انتخابی یافت نشد.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLeads.map((lead) => {
                    const typeLabels: Record<string, string> = {
                      consultation: "مشاوره سازمانی",
                      course_enroll: "ثبت‌نام دوره آموزشی",
                      early_access: "پیش‌ثبت‌نام بتای آنتی‌استیلر",
                      general: "عمومی",
                    };
                    return (
                      <div
                        key={lead.id}
                        className="p-4 rounded-2xl admin-canvas border admin-border space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm admin-ink">{lead.name}</span>
                              <span className="px-2 py-0.5 rounded-md admin-accent-soft admin-accent border admin-accent-border text-[10px] font-bold">
                                {typeLabels[lead.type] || lead.type}
                              </span>
                              {lead.trackingCode && (
                                <span className="px-2 py-0.5 rounded-md admin-surface border admin-border admin-muted font-mono text-[10px]">
                                  {lead.trackingCode}
                                </span>
                              )}
                            </div>
                            <div className="text-xs admin-muted">
                              تماس:{" "}
                              <span className="font-mono admin-accent">{lead.contact}</span>
                              {lead.organization ? ` | سازمان: ${lead.organization}` : ""}
                              {lead.subject ? ` | موضوع: ${lead.subject}` : ""}
                            </div>
                            {lead.details && (
                              <p className="text-xs admin-muted admin-surface p-2.5 rounded-xl border admin-border mt-1">
                                {lead.details}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              value={lead.status}
                              onChange={(e) =>
                                handleUpdateLeadStatus(
                                  lead.id,
                                  e.target.value as PortalLead["status"]
                                )
                              }
                              className="px-2.5 py-1.5 rounded-xl admin-surface border admin-border text-xs admin-ink"
                            >
                              <option value="new">جدید</option>
                              <option value="reviewing">در حال بررسی</option>
                              <option value="contacted">تماس گرفته شد</option>
                              <option value="archived">بایگانی شده</option>
                            </select>
                            <button
                              onClick={() => handleDeleteLead(lead.id)}
                              className="p-2 rounded-xl bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-800/50 cursor-pointer"
                              title="حذف درخواست"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Admin Note Input */}
                        <div className="flex items-center gap-2 pt-2 border-t admin-border">
                          <input
                            type="text"
                            defaultValue={lead.adminNote || ""}
                            placeholder="یادداشت پیگیری مدیر برای این درخواست..."
                            onBlur={(e) => {
                              if (e.target.value !== (lead.adminNote || "")) {
                                handleUpdateLeadNote(lead.id, e.target.value);
                              }
                            }}
                            className="flex-1 px-3 py-1.5 rounded-xl admin-surface border admin-border text-xs admin-ink placeholder-slate-500 focus:outline-none focus:admin-accent-border"
                          />
                          <span className="text-[10px] admin-muted shrink-0">
                            {new Date(lead.createdAt).toLocaleDateString("fa-IR")}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. USERS MANAGEMENT TAB */}
          {activeTab === "users" && (
            <div className="space-y-6">
              {/* Create New User Form */}
              <form
                onSubmit={handleCreateUser}
                className="p-5 rounded-2xl admin-surface border admin-border space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold admin-ink">
                  <UserPlus className="w-4 h-4 admin-accent" />
                  <span>افزودن کاربر یا مدیر جدید</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="نام و نام خانوادگی"
                    className="px-3.5 py-2 rounded-xl admin-canvas border admin-border text-xs admin-ink"
                  />
                  <input
                    type="email"
                    required
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    placeholder="ایمیل کاربر"
                    className="px-3.5 py-2 rounded-xl admin-canvas border admin-border text-xs admin-ink font-mono"
                    style={{ direction: "ltr", textAlign: "left" }}
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newUserPass}
                    onChange={(e) => setNewUserPass(e.target.value)}
                    placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                    className="px-3.5 py-2 rounded-xl admin-canvas border admin-border text-xs admin-ink font-mono"
                    style={{ direction: "ltr", textAlign: "left" }}
                  />
                  <div className="flex gap-2">
                    <select
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value as "user" | "admin")}
                      className="px-3 py-2 rounded-xl admin-canvas border admin-border text-xs admin-ink"
                    >
                      <option value="user">کاربر عادی</option>
                      <option value="admin">مدیر ارشد</option>
                    </select>
                    <button
                      type="submit"
                      className="flex-1 py-2 px-3 rounded-xl admin-primary hover:admin-primary admin-ink text-xs font-bold cursor-pointer"
                    >
                      ایجاد
                    </button>
                  </div>
                </div>
              </form>

              {/* Users List */}
              <div className="p-5 rounded-2xl admin-surface border admin-border space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-sm font-bold admin-ink">
                    فهرست کاربران ثبت‌نام‌شده ({toPersianDigits(filteredUsers.length)})
                  </h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 admin-muted absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="جستجوی نام یا ایمیل..."
                      className="w-full pr-9 pl-3 py-1.5 rounded-xl admin-canvas border admin-border text-xs admin-ink"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {filteredUsers.map((u) => {
                    const lastProg = u.syncData?.readingProgress?.[0];
                    return (
                      <div
                        key={u.id}
                        className="p-4 rounded-2xl admin-canvas border admin-border space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm admin-ink">{u.name}</span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  u.role === "admin"
                                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                    : "admin-accent-soft admin-accent border admin-accent-border"
                                }`}
                              >
                                {u.role === "admin" ? "مدیر ارشد" : "کاربر"}
                              </span>
                              {u.status === "suspended" && (
                                <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                                  مسدود شده
                                </span>
                              )}
                            </div>
                            <div className="text-xs admin-muted font-mono">{u.email}</div>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] admin-muted pt-1">
                              <span>
                                هایلایت‌ها:{" "}
                                <strong className="admin-ink">
                                  {toPersianDigits(u.syncData?.highlights?.length || 0)}
                                </strong>
                              </span>
                              <span>
                                واژگان:{" "}
                                <strong className="admin-ink">
                                  {toPersianDigits(u.syncData?.savedWords?.length || 0)}
                                </strong>
                              </span>
                              {lastProg && (
                                <span className="admin-accent">
                                  آخرین فصل مطالعه: {lastProg.chapterId}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <button
                              onClick={() => handleToggleUserRole(u)}
                              className="px-2.5 py-1.5 rounded-xl admin-surface hover:admin-soft border admin-border admin-ink cursor-pointer"
                            >
                              {u.role === "admin" ? "تغییر به کاربر" : "ارتقا به مدیر"}
                            </button>
                            <button
                              onClick={() =>
                                setResetPassUserId(resetPassUserId === u.id ? null : u.id)
                              }
                              className="px-2.5 py-1.5 rounded-xl admin-surface hover:admin-soft border admin-border text-amber-300 flex items-center gap-1 cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>رمز جدید</span>
                            </button>
                            {u.id !== currentUser.id && (
                              <>
                                <button
                                  onClick={() => handleToggleUserStatus(u)}
                                  className="p-1.5 rounded-xl admin-surface hover:admin-soft border admin-border admin-muted cursor-pointer"
                                  title={u.status === "suspended" ? "فعال‌سازی حساب" : "مسدود کردن"}
                                >
                                  {u.status === "suspended" ? (
                                    <Check className="w-4 h-4 admin-accent" />
                                  ) : (
                                    <Ban className="w-4 h-4 text-amber-400" />
                                  )}
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(u)}
                                  className="p-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/60 text-rose-300 cursor-pointer"
                                  title="حذف کاربر"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {resetPassUserId === u.id && (
                          <div className="pt-2 border-t admin-border flex items-center gap-2">
                            <input
                              type="password"
                              value={resetPassValue}
                              onChange={(e) => setResetPassValue(e.target.value)}
                              placeholder="رمز عبور جدید برای این کاربر (حداقل ۶ کاراکتر)"
                              className="flex-1 px-3 py-1.5 rounded-xl admin-surface border admin-border text-xs admin-ink font-mono"
                              style={{ direction: "ltr", textAlign: "left" }}
                            />
                            <button
                              type="button"
                              onClick={() => handleResetUserPassword(u.id)}
                              className="px-3 py-1.5 rounded-xl admin-primary admin-ink text-xs font-bold cursor-pointer"
                            >
                              ثبت رمز جدید
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 4. PODCASTS & BOOKS MANAGEMENT TAB */}
          {activeTab === "podcasts" && settingsDraft && (
            <div className="p-5 sm:p-6 rounded-2xl admin-surface border admin-border space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b admin-border pb-4">
                <div>
                  <h2 className="text-base font-extrabold admin-ink">
                    مدیریت پادکست فصل‌ها و مسیر فایل‌های صوتی روی هاست
                  </h2>
                  <p className="text-xs admin-muted mt-0.5">
                    به‌صورت پیش‌فرض، پلیر فایل‌های داخل پوشه{" "}
                    <code className="admin-accent font-mono">
                      public/podcasts/from-day-zero-to-zero-day/
                    </code>{" "}
                    را پخش می‌کند. در صورت تمایل می‌توانید برای هر فصل لینک مستقیم یا CDN سفارشی نیز وارد کنید.
                  </p>
                </div>
                <button
                  onClick={() => handleSaveSettings()}
                  disabled={savingSettings}
                  className="px-4 py-2.5 rounded-xl admin-primary hover:admin-primary admin-ink text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingSettings ? "در حال ذخیره..." : "ذخیره تنظیمات پادکست"}</span>
                </button>
              </div>

              <div className="space-y-3">
                {chaptersForPodcasts.map((ch) => {
                  const overrideKey = `from-day-zero-to-zero-day:${ch.id}`;
                  const currentOverride = settingsDraft.podcastOverrides?.[overrideKey] || "";
                  const defaultPath = `/podcasts/from-day-zero-to-zero-day/${ch.id}.m4a`;
                  return (
                    <div
                      key={ch.id}
                      className="p-4 rounded-2xl admin-canvas border admin-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs font-bold admin-ink">{ch.title}</div>
                        <div className="text-[11px] admin-muted font-mono" style={{ direction: "ltr", textAlign: "right" }}>
                          مسیر پیش‌فرض هاست: {defaultPath}
                        </div>
                      </div>
                      <div className="w-full sm:w-80">
                        <input
                          type="text"
                          value={currentOverride}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSettingsDraft((prev) => {
                              if (!prev) return prev;
                              const nextOverrides = { ...(prev.podcastOverrides || {}) };
                              if (val.trim()) {
                                nextOverrides[overrideKey] = val.trim();
                              } else {
                                delete nextOverrides[overrideKey];
                              }
                              return { ...prev, podcastOverrides: nextOverrides };
                            });
                          }}
                          placeholder="لینک سفارشی اختیاری (خالی = مسیر پیش‌فرض هاست)"
                          className="w-full px-3 py-2 rounded-xl admin-surface border admin-border text-xs admin-ink placeholder-slate-500 font-mono focus:outline-none focus:admin-accent-border"
                          style={{ direction: "ltr", textAlign: "left" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. SITE SETTINGS & AI CONFIG TAB */}
          {activeTab === "settings" && settingsDraft && (
            <form
              onSubmit={handleSaveSettings}
              className="p-5 sm:p-6 rounded-2xl admin-surface border admin-border space-y-6"
            >
              <div className="flex items-center justify-between border-b admin-border pb-4">
                <div>
                  <h2 className="text-base font-extrabold admin-ink">
                    تنظیمات کلی سایت، بنر اطلاعیه و کلید هوش مصنوعی
                  </h2>
                  <p className="text-xs admin-muted mt-0.5">
                    تغییرات این بخش بلافاصله برای تمام بازدیدکنندگان سایت اعمال می‌گردد.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2.5 rounded-xl admin-primary hover:admin-primary admin-ink text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingSettings ? "در حال ذخیره..." : "ذخیره تنظیمات"}</span>
                </button>
              </div>

              {/* Global Announcement Banner Config */}
              <div className="p-4 rounded-2xl admin-canvas border admin-border space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-400">
                    <Megaphone className="w-4 h-4" />
                    <span>بنر اطلاعیه سراسری بالای سایت</span>
                  </div>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.announcementEnabled}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          announcementEnabled: e.target.checked,
                        })
                      }
                      className="rounded accent-emerald-500 w-4 h-4"
                    />
                    <span className="font-semibold admin-ink">نمایش فعال باشد</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] admin-muted block mb-1">برچسب اطلاعیه</label>
                    <input
                      type="text"
                      value={settingsDraft.announcementBadge}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, announcementBadge: e.target.value })
                      }
                      placeholder="مثلاً: خبر ویژه"
                      className="w-full px-3 py-2 rounded-xl admin-surface border admin-border text-xs admin-ink"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] admin-muted block mb-1">متن اطلاعیه</label>
                    <input
                      type="text"
                      value={settingsDraft.announcementText}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })
                      }
                      placeholder="متن اطلاعیه بالای هدر..."
                      className="w-full px-3 py-2 rounded-xl admin-surface border admin-border text-xs admin-ink"
                    />
                  </div>
                </div>
              </div>

              {/* Registration & Default Reader Preferences */}
              <div className="p-4 rounded-2xl admin-canvas border admin-border space-y-4">
                <div className="text-xs sm:text-sm font-bold admin-accent">
                  تنظیمات عضویت کاربران و پیش‌فرض‌های کتابخوان
                </div>

                <div className="flex items-center justify-between py-2 border-b admin-border">
                  <div>
                    <div className="text-xs font-semibold admin-ink">
                      امکان ثبت‌نام کاربران جدید
                    </div>
                    <div className="text-[11px] admin-muted">
                      در صورت غیرفعال کردن، فقط کاربران قبلی و مدیر می‌توانند وارد شوند.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsDraft.allowRegistration}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, allowRegistration: e.target.checked })
                    }
                    className="rounded accent-emerald-500 w-4 h-4"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs admin-muted block mb-1.5">
                      تم پیش‌فرض کتابخوان برای مراجعین جدید
                    </label>
                    <select
                      value={settingsDraft.defaultTheme}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          defaultTheme: e.target.value as SiteSettings["defaultTheme"],
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl admin-surface border admin-border text-xs admin-ink"
                    >
                      <option value="sepia">کاغذی گرم (Sepia)</option>
                      <option value="light">روشن (Light)</option>
                      <option value="dark">تیره (Dark)</option>
                      <option value="oled">مشکی مطلق (OLED)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs admin-muted block mb-1.5">
                      اندازه قلم پیش‌فرض کتابخوان ({toPersianDigits(settingsDraft.defaultFontSize)} پیکسل)
                    </label>
                    <input
                      type="range"
                      min={14}
                      max={24}
                      value={settingsDraft.defaultFontSize}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          defaultFontSize: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* 6. DYNAMIC BLOG & SECURITY NEWS CMS TAB */}
          {activeTab === "publisher" && <AdminPublisher onDirtyChange={dirty => { publisherDirty.current = dirty; }} theme={theme} onOpenContent={() => setActiveTab("cms")} />}
          {activeTab === "cms" && (
            <AdminContentManager
              portalTheme={theme}
              onOpenBlogPost={onOpenBlogPost}
              onOpenNewsArticle={onOpenNewsArticle}
            />
          )}
        </main>
      </div>
    </div>
  );
};
