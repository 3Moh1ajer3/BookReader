"use client";

import { ArrowLeft, ArrowUpLeft, GraduationCap, MessagesSquare, Wrench } from "lucide-react";
import "./landing.css";

interface ServicesSectionProps {
  onOpenConsultation: () => void;
  onBackToHome?: () => void;
  portalTheme?: "light" | "dark";
}
const services = [
  { icon: MessagesSquare, title: "تصمیم روشن‌تر", text: "کجا سرمایه‌گذاری کنید؟ از کجا شروع کنید؟ مسئله را با تیم شما بررسی می‌کنیم تا اولویت‌های امنیتی و مسیر اقدام روشن شود." },
  { icon: GraduationCap, title: "تیمی آماده‌تر", text: "آموزش را دور مسئله‌های واقعی تیم شما می‌چینیم؛ برای مهارتی که بعد از کلاس هم در کار روزمره به کار بیاید." },
  { icon: Wrench, title: "راهکاری برای مسئله شما", text: "وقتی پاسخ آماده کافی نیست، کنار تیم شما روی بررسی فنی، پژوهش و توسعهٔ راهکار متناسب با نیازتان کار می‌کنیم." },
];
export function ServicesSection({ onOpenConsultation, onBackToHome, portalTheme = "light" }: ServicesSectionProps) {
  return <section id="services" dir="rtl" className={`roham-landing ${portalTheme === "dark" ? "roham-landing--dark" : ""}`}>
    <div className="landing-wrap landing-course-soon">
      {onBackToHome && <button className="landing-text-link mb-8" onClick={onBackToHome}>صفحه اصلی رهام <ArrowLeft size={17} /></button>}
      <div className="landing-eyebrow">خدمات سازمانی آزمایشگاه رهام</div>
      <h1>چالش امنیتی دارید؟<br /><span className="landing-muted">با یک تیم پژوهشگر جلو بروید.</span></h1>
      <p>بین مسئله‌ای که می‌شناسید و راه‌حلی که می‌توانید اجرا کنید، گاهی جای یک تیم همراه خالی است. رهام با مشاوره، آموزش و کار فنی اختصاصی، این مسیر را کنار شما پیش می‌برد.</p>
      <div className="landing-protection-grid">{services.map(service => <div className="landing-protection" key={service.title}><service.icon size={28} strokeWidth={1.4} /><h3>{service.title}</h3><p>{service.text}</p></div>)}</div>
      <div className="landing-service-invitation"><span>از کجا شروع کنیم؟</span><h2>یک تصمیم مهم.<br />یک مهارت ضروری.<br />یک مسئلهٔ حل‌نشده.</h2><p>لازم نیست از ابتدا راه‌حل را بدانید؛ کافی است بگویید چه چیزی پیشرفت تیم شما را متوقف کرده است.</p></div><div className="landing-service-process"><span>۱. شناخت نیاز</span><ArrowLeft size={17} aria-hidden="true" /><span>۲. توافق بر دامنه و خروجی</span><ArrowLeft size={17} aria-hidden="true" /><span>۳. اجرای مسیر توافق‌شده</span></div>
      <div className="landing-product-actions"><button className="landing-button landing-button--ink" onClick={onOpenConsultation}>چالش‌تان را با ما مطرح کنید <ArrowUpLeft size={18} /></button><span>آموزش اختصاصی سازمان‌ها قابل درخواست است؛ دوره‌های سایت هنوز راه‌اندازی نشده‌اند.</span></div>
    </div>
  </section>;
}
