"use client";

import { useState } from "react";
import { ArrowLeft, ArrowUpLeft, Asterisk, BookOpen, Menu, Moon, Search, ShieldCheck, Sun, UserRound, X } from "lucide-react";
import type { RohamUser } from "@/lib/authSync";
import "./landing.css";

export type RohamTab = "home" | "anti-stealer" | "courses" | "blog" | "radar" | "services";
interface RohamHeaderProps {
  activeTab: RohamTab;
  onSelectTab: (tab: RohamTab) => void;
  onOpenReader: () => void;
  onOpenSearch?: (trigger?: HTMLElement | null) => void;
  onOpenConsultation: () => void;
  onOpenEarlyAccess: () => void;
  currentUser?: RohamUser | null;
  onOpenAuth?: () => void;
  onOpenAdmin?: () => void;
  portalTheme?: "light" | "dark";
  onTogglePortalTheme?: () => void;
}
const links: { tab: RohamTab; label: string }[] = [
  { tab: "anti-stealer", label: "آنتی‌استیلر" }, { tab: "blog", label: "بلاگ" }, { tab: "radar", label: "اخبار" },
  { tab: "courses", label: "آموزش · به‌زودی" }, { tab: "services", label: "خدمات" },
];
export function RohamHeader({ activeTab, onSelectTab, onOpenReader, onOpenSearch, onOpenConsultation, onOpenEarlyAccess, currentUser, onOpenAuth, onOpenAdmin, portalTheme = "light", onTogglePortalTheme }: RohamHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = (tab: RohamTab) => { setMenuOpen(false); onSelectTab(tab); window.scrollTo({ top: 0, behavior: "instant" }); };
  const read = () => { setMenuOpen(false); onOpenReader(); };
  return <header className={`roham-nav ${portalTheme === "dark" ? "roham-nav--dark" : ""}`} dir="rtl" onKeyDown={event => { if (event.key === "Escape") setMenuOpen(false); }}>
    <div className="landing-wrap roham-nav-inner">
      <button className="roham-wordmark" aria-label="رهام؛ صفحه اصلی" onClick={() => navigate("home")}><Asterisk size={29} strokeWidth={1.8} /><span><span className="roham-wordmark-text" dir="ltr">ROHAM.</span><span className="roham-wordmark-sub" dir="ltr">CYBER DEFENSE LAB</span></span></button>
      <nav className="roham-desktop-nav" aria-label="ناوبری اصلی">
        {links.slice(0, 2).map(link => <button key={link.tab} onClick={() => navigate(link.tab)} className={`roham-nav-link ${activeTab === link.tab ? "is-active" : ""}`} aria-current={activeTab === link.tab ? "page" : undefined}>{link.label}</button>)}
        <button className="roham-nav-link" onClick={read}>کتابخانه</button>
        {links.slice(2).map(link => <button key={link.tab} onClick={() => navigate(link.tab)} className={`roham-nav-link ${activeTab === link.tab ? "is-active" : ""}`} aria-current={activeTab === link.tab ? "page" : undefined}>{link.label}</button>)}
      </nav>
      <div className="roham-nav-controls">
        {currentUser?.role === "admin" && onOpenAdmin && <button className="roham-icon-button" onClick={onOpenAdmin} aria-label="پنل مدیریت" title="پنل مدیریت"><ShieldCheck size={18} /></button>}
        {onTogglePortalTheme && <button className="roham-icon-button" onClick={onTogglePortalTheme} aria-label={portalTheme === "dark" ? "فعال کردن حالت روشن" : "فعال کردن حالت تاریک"} title={portalTheme === "dark" ? "حالت روشن" : "حالت تاریک"}>{portalTheme === "dark" ? <Sun size={17} /> : <Moon size={17} />}</button>}
        {onOpenSearch && <button className="roham-icon-button roham-search-button" onClick={event => onOpenSearch(event.currentTarget)} aria-label="جستجو در سایت و کتابخانه" title="جستجوی یکپارچه · Ctrl+K"><Search size={18} /></button>}
        {onOpenAuth && <button className="roham-icon-button" onClick={onOpenAuth} aria-label={currentUser ? `حساب ${currentUser.name}` : "ورود و حساب کاربری"} title={currentUser ? currentUser.name : "حساب کاربری"}><UserRound size={18} /></button>}
        <button className="landing-button landing-button--ink roham-header-cta" onClick={onOpenConsultation}>گفت‌وگو با رهام <ArrowUpLeft size={15} /></button>
        <button className="roham-icon-button roham-menu-trigger" onClick={() => setMenuOpen(open => !open)} aria-label={menuOpen ? "بستن فهرست" : "باز کردن فهرست"} aria-expanded={menuOpen} aria-controls="roham-mobile-navigation">{menuOpen ? <X size={21} /> : <Menu size={21} />}</button>
      </div>
    </div>
    {menuOpen && <nav id="roham-mobile-navigation" className="landing-wrap roham-mobile-nav" aria-label="فهرست موبایل">
      <button onClick={() => navigate("home")}>صفحه اصلی <ArrowLeft size={16} /></button>
      {links.slice(0, 2).map(link => <button key={link.tab} onClick={() => navigate(link.tab)} aria-current={activeTab === link.tab ? "page" : undefined}>{link.label}<ArrowLeft size={16} /></button>)}
      <button onClick={read}>کتابخانه تعاملی <BookOpen size={16} /></button>
      {links.slice(2).map(link => <button key={link.tab} onClick={() => navigate(link.tab)}>{link.label}<ArrowLeft size={16} /></button>)}
      <button onClick={() => { setMenuOpen(false); onOpenEarlyAccess(); }}>درخواست دسترسی اولیه <ArrowLeft size={16} /></button>
      <button onClick={() => { setMenuOpen(false); onOpenConsultation(); }}>گفت‌وگو و مشاوره <ArrowLeft size={16} /></button>
    </nav>}
  </header>;
}
