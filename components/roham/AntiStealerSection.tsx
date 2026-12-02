"use client";

import { ArrowLeft, ArrowUpLeft, Cookie, Fingerprint, Keyboard, ShieldCheck } from "lucide-react";
import "./landing.css";

interface AntiStealerSectionProps {
  onOpenEarlyAccess: () => void;
  onBackToHome?: () => void;
  portalTheme?: "light" | "dark";
}
const focus = [
  { icon: Fingerprint, title: "سرقت دسترسی حساب", text: "مقابله با سرقت دسترسی حساب‌ها در سایت‌ها، پیام‌رسان‌ها و برنامه‌های روی سیستم." },
  { icon: Cookie, title: "دزدی کوکی", text: "دفاع در برابر دسترسی غیرمجاز به داده‌های حساس مرورگر." },
  { icon: Keyboard, title: "ثبت مخفیانه کلیدها", text: "مقابله با ثبت مخفیانه کلیدها و سرقت اطلاعات ورودی." },
];
export function AntiStealerSection({ onOpenEarlyAccess, onBackToHome, portalTheme = "light" }: AntiStealerSectionProps) {
  return <section id="anti-stealer" dir="rtl" className={`roham-landing ${portalTheme === "dark" ? "roham-landing--dark" : ""}`}>
    <div className="landing-wrap landing-course-soon">
      {onBackToHome && <button className="landing-text-link mb-8" onClick={onBackToHome}>صفحه اصلی رهام <ArrowLeft size={17} /></button>}
      <div className="landing-eyebrow"><ShieldCheck size={21} /> محصول اصلی رهام · فقط برای ویندوز · در حال توسعه</div>
      <h1>آنتی‌استیلر رهام.<br /><span className="landing-muted">ورود به حساب، بدون دانستن رمز شما؟</span></h1>
      <p>سایت‌ها، پیام‌رسان‌ها و برنامه‌ها اطلاعاتی نگه می‌دارند که شما را وارد حساب نگه می‌دارد. دزدیده‌شدن این اطلاعات می‌تواند راه دسترسی فرد دیگری را باز کند؛ گاهی حتی بدون دانستن رمز عبور. آنتی‌استیلر رهام برای مقابله با سرقت دسترسی‌ها و اطلاعات حساس در سراسر سیستم ویندوز ساخته می‌شود؛ از سشن و کوکی تا کی‌لاگرها.</p>
      <div className="landing-protection-grid">{focus.map(item => <div className="landing-protection" key={item.title}><item.icon size={27} strokeWidth={1.4} /><h3>{item.title}</h3><p>{item.text}</p></div>)}</div>
      <div className="landing-product-actions"><button className="landing-button landing-button--ink" onClick={onOpenEarlyAccess}>از زمان عرضه باخبر شوید <ArrowUpLeft size={18} /></button><span>به‌زودی · نسخه عمومی هنوز عرضه نشده است.</span></div>
    </div>
  </section>;
}
