"use client";

import { ArrowUpLeft, Asterisk } from "lucide-react";
import type { RohamTab } from "./RohamHeader";
import "./landing.css";

interface RohamFooterProps {
  onOpenReader: () => void;
  onOpenConsultation: () => void;
  onOpenEarlyAccess: () => void;
  onNavigate?: (tab: RohamTab) => void;
  portalTheme?: "light" | "dark";
}
export function RohamFooter({ onOpenReader, onOpenConsultation, onOpenEarlyAccess, onNavigate, portalTheme = "light" }: RohamFooterProps) {
  const navigate = (tab: RohamTab) => { onNavigate?.(tab); window.scrollTo({ top: 0, behavior: "instant" }); };
  return <footer className={`roham-brand-footer ${portalTheme === "dark" ? "roham-brand-footer--dark" : ""}`} dir="rtl">
    <div className="landing-wrap">
      <div className="roham-footer-top">
        <div><button className="roham-wordmark" onClick={() => navigate("home")} aria-label="صفحه اصلی رهام"><Asterisk size={28} strokeWidth={1.8} /><span><span className="roham-wordmark-text" dir="ltr">ROHAM.</span><span className="roham-wordmark-sub" dir="ltr">CYBER DEFENSE LAB</span></span></button><p className="roham-footer-message">آزمایشگاه امنیت و دفاع سایبری.<br />پژوهش، توسعهٔ محصول، آموزش و همکاری سازمانی.</p></div>
        <div className="roham-footer-links">
          <div><h3>کشف کنید</h3><button onClick={() => navigate("blog")}>پژوهش‌ها و مقاله‌ها</button><button onClick={() => navigate("radar")}>رادار تهدید</button><button onClick={onOpenReader}>کتابخانه تعاملی</button><button onClick={() => navigate("courses")}>آموزش · به‌زودی</button></div>
          <div><h3>همراه رهام</h3><button onClick={() => navigate("services")}>خدمات سازمانی</button><button onClick={() => navigate("anti-stealer")}>پروژه آنتی‌استیلر</button><button onClick={onOpenEarlyAccess}>دسترسی اولیه</button><button onClick={onOpenConsultation}>گفت‌وگو با ما</button></div>
          <div><h3>در ارتباط بمانیم</h3><a href="https://t.me/RohamSec" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-3">کانال تلگرام <ArrowUpLeft size={13} /></a><span className="landing-mono" dir="ltr">@RohamSec</span></div>
        </div>
      </div>
      <div className="roham-footer-giant" dir="ltr" aria-hidden="true">ROHAM.</div>
      <div className="roham-footer-bottom"><span>رهام · آزمایشگاه امنیت و دفاع سایبری</span><span className="landing-mono" dir="ltr">BUILT ON CURIOSITY. DRIVEN BY RESEARCH.</span></div>
    </div>
  </footer>;
}
