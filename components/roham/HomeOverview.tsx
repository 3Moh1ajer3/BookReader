"use client";

import { useEffect, useState } from "react";
import { SessionTheftDemo } from "./SessionTheftDemo";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowLeft, ArrowUpLeft, BookOpen, Braces, Fingerprint, Layers3, Radio, Cookie, Keyboard } from "lucide-react";
import { fetchContentStore, type BlogPost, type NewsArticle } from "@/lib/contentStore";
import { SAMPLE_BOOKS } from "@/data/sampleBooks";
import type { RohamTab } from "./RohamHeader";
import "./landing.css";

interface HomeOverviewProps {
  onNavigate: (tab: RohamTab) => void;
  onOpenReader: () => void;
  onOpenEarlyAccess: () => void;
  onOpenConsultation: () => void;
  onOpenBlog?: (slug: string) => void;
  onOpenNews?: (slug: string) => void;
  portalTheme?: "light" | "dark";
}

const protections = [
  { icon: Fingerprint, title: "حساب‌ها و برنامه‌ها", text: "مقابله با سرقت دسترسی سایت‌ها، پیام‌رسان‌ها و اپلیکیشن‌های روی سیستم" },
  { icon: Cookie, title: "اطلاعات ورود", text: "مقابله با دزدی سشن، کوکی و اطلاعاتی که راه دسترسی به حساب‌ها را باز می‌کنند" },
  { icon: Keyboard, title: "آنچه تایپ می‌کنید", text: "مقابله با کی‌لاگرها؛ ابزارهایی که مخفیانه کلیدها را ثبت می‌کنند" },
];

export function HomeOverview({ onNavigate, onOpenReader, onOpenEarlyAccess, onOpenConsultation, onOpenBlog, onOpenNews, portalTheme = "light" }: HomeOverviewProps) {
  const reducedMotion = useReducedMotion();
  const [content, setContent] = useState<{ news: NewsArticle[]; posts: BlogPost[]; loaded: boolean; error?: string }>({ news: [], posts: [], loaded: false });
  const [mediaTab, setMediaTab] = useState<"news" | "blog">("news");
  useEffect(() => {
    let active = true;
    fetchContentStore().then(result => {
      if (!active) return;
      const newest = (a: { publishedAt?: string }, b: { publishedAt?: string }) => (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0);
      setContent({ news: result.newsArticles.filter(item => item.status === "published").sort(newest), posts: result.blogPosts.filter(item => item.status === "published").sort(newest), loaded: true, error: result.error });
    }).catch(() => { if (active) setContent({ news: [], posts: [], loaded: true, error: "دریافت مطالب انجام نشد." }); });
    return () => { active = false; };
  }, []);
  const book = SAMPLE_BOOKS.find(item => item.language === "en") || SAMPLE_BOOKS[0];
  const visibleItems = (mediaTab === "news" ? content.news : content.posts).slice(0, 3);
  const openNews = (item: NewsArticle) => onOpenNews ? onOpenNews(item.slug) : onNavigate("radar");
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
  const reveal = { initial: { opacity: reducedMotion ? 1 : 0, y: reducedMotion ? 0 : 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.1 }, transition: { duration: 0.65 } };

  return <div className={`roham-landing ${portalTheme === "dark" ? "roham-landing--dark" : ""}`} dir="rtl">
    <section className="landing-hero landing-wrap" aria-labelledby="landing-title">
      <div className="landing-hero-copy">
        <motion.div {...reveal} className="landing-eyebrow"><span className="landing-status-dot" /> پژوهش، محصول و خدمات امنیت سایبری</motion.div>
        <motion.h1 {...reveal} transition={{ duration: 0.75, delay: 0.08 }} id="landing-title">آزمایشگاه امنیت<br />و دفاع سایبری<br /><span>رهام</span></motion.h1>
        <motion.p {...reveal} transition={{ duration: 0.75, delay: 0.15 }} className="landing-hero-description">رهام، جایی برای پژوهش در امنیت، ساخت راهکار و پرورش مهارت است. از تحقیق و توسعهٔ محصول تا آموزش و همراهی با تیم‌ها و سازمان‌ها، دانش را به دفاع مؤثر تبدیل می‌کنیم.</motion.p>
        <motion.div {...reveal} transition={{ duration: 0.75, delay: 0.22 }} className="landing-hero-actions">
          <button className="landing-button landing-button--ink" onClick={() => onNavigate("anti-stealer")}>آشنایی با آنتی‌استیلر <ArrowUpLeft size={19} /></button>
          <button className="landing-button landing-button--outline" onClick={onOpenEarlyAccess}>خبرم کنید <ArrowLeft size={18} /></button>
        </motion.div>
        <div className="landing-hero-footnote"><span className="landing-tiny-cross">+</span><span>آنتی‌استیلر برای ویندوز · در حال توسعه، به‌زودی</span></div>
      </div>
      <div className="landing-hero-demo"><SessionTheftDemo /></div>
      <div className="landing-hero-bottom">
        <div className="landing-hero-chapters">
          <button onClick={() => scrollTo("landing-research")}><span dir="ltr">01 /</span> آنتی‌استیلر</button>
          <button onClick={() => scrollTo("landing-library")}><span dir="ltr">02 /</span> کتابخانه</button>
          <button onClick={() => scrollTo("landing-contact")}><span dir="ltr">03 /</span> خدمات سازمانی</button>
        </div>
        <button className="landing-scroll-cue" onClick={() => scrollTo("landing-research")} aria-label="آشنایی با محصول"><ArrowDown size={17} /><span>نگاهی به رهام</span></button>
      </div>
    </section>

    <div className="landing-disciplines" aria-label="حوزه‌های پژوهش"><div className="landing-wrap" dir="ltr"><span>MALWARE ANALYSIS</span><i /><span>THREAT INTELLIGENCE</span><i /><span>VULNERABILITY RESEARCH</span><i /><span>DEFENSIVE SECURITY</span></div></div>

    <section className="landing-section landing-wrap landing-product" id="landing-research" aria-labelledby="landing-product-title">
      <motion.div {...reveal} className="landing-section-heading"><div><div className="landing-eyebrow"><span className="landing-status-dot" /> آنتی‌استیلر رهام · مخصوص ویندوز · در حال توسعه</div><h2 id="landing-product-title">رمزتان را ندارد.<br /><span className="landing-muted">اما شاید وارد حساب‌تان شود.</span></h2></div><p className="landing-heading-aside">سایت‌ها و برنامه‌ها می‌توانند شما را واردشده نگه دارند. سرقت اطلاعات این دسترسی گاهی یعنی ورود فرد دیگری بدون دانستن رمز شما. آنتی‌استیلر رهام برای مقابله با این تهدیدها در سراسر سیستم ویندوز در حال توسعه است.</p></motion.div>
      <div className="landing-protection-grid">{protections.map(item => <motion.div {...reveal} key={item.title} className="landing-protection"><item.icon size={28} strokeWidth={1.3} /><h3>{item.title}</h3><p>{item.text}</p></motion.div>)}</div>
      <div className="landing-product-actions"><button className="landing-text-link" onClick={onOpenEarlyAccess}>از آماده‌شدن محصول باخبر شوید <ArrowUpLeft size={20} /></button><span>نسخه عمومی هنوز عرضه نشده است.</span></div>
    </section>

    <section className="landing-library" id="landing-library" aria-labelledby="landing-library-title"><div className="landing-wrap landing-library-inner">
      <motion.div {...reveal} className="landing-library-copy"><div className="landing-eyebrow"><span className="landing-section-number" dir="ltr">02 /</span> کتابخانه تعاملی رهام</div><h2 id="landing-library-title">از خواندن،<br />به <span>فهمیدن</span> برسید.</h2><p>کتاب‌های فنی برای جامعه امنیت؛ با ترجمه، هایلایت و یادداشت، در یک محیط متمرکز.</p><div className="landing-library-features"><span><BookOpen size={15} /> متن و ترجمه</span><span><Braces size={15} /> کدهای خوانا</span><span><Layers3 size={15} /> یادداشت و هایلایت</span></div><button className="landing-button landing-button--lime" onClick={onOpenReader}>ورود به کتابخانه <ArrowUpLeft size={19} /></button></motion.div>
      <motion.div {...reveal} className="landing-book-scene" aria-label={`کتاب نمونه: ${book.title}`}>
        <div className="landing-book-orbit" /><div className="landing-book-back" />
        <div className="landing-book"><div className="landing-book-spine" /><div className="landing-book-cover"><span className="landing-book-edition" dir="ltr">ROHAM / RESEARCH LIBRARY</span><div className="landing-book-symbol" aria-hidden="true"><Fingerprint strokeWidth={0.65} /></div><div className="landing-book-title" dir="auto">{book.title}</div><span className="landing-book-author" dir="auto">{book.author}</span><span className="landing-book-bottom" dir="ltr">READ. QUESTION. DISCOVER. <ArrowUpLeft size={17} /></span></div></div>
        <div className="landing-book-note"><span><BookOpen size={17} /></span><div><strong>یک کتاب. چند لایه فهم.</strong><small>بخوانید، هایلایت کنید، دوباره برگردید.</small></div></div>
      </motion.div>
    </div></section>

    <section className="landing-section landing-wrap landing-threats" id="landing-threats" aria-labelledby="landing-threats-title">
      <motion.div {...reveal} className="landing-threats-intro"><div className="landing-eyebrow"><span className="landing-section-number" dir="ltr">03 /</span> اخبار و بلاگ</div><h2 id="landing-threats-title">اخبار و نوشته‌ها.<br /><span className="landing-muted">از نگاه رهام.</span></h2><p>خبرهای امنیت، نوشته‌های فنی و دیدگاه‌هایی برای عمیق‌تر شدن.</p><button className="landing-text-link" onClick={() => onNavigate("radar")}>ورود به رادار تهدید <ArrowUpLeft size={20} /></button><button className="landing-text-link landing-blog-link" onClick={() => onNavigate("blog")}>بلاگ فنی <ArrowUpLeft size={20} /></button><div className="landing-radar-illustration" aria-hidden="true"><div /><div /><div /><Radio strokeWidth={1} /><span /></div></motion.div>
      <div className="landing-news-panel"><div className="landing-news-panel-top"><span className="landing-mono" dir="ltr">{mediaTab === "news" ? "ROHAM / NEWS" : "ROHAM / BLOG"}</span><Radio size={18} /></div><div className="landing-news-filters" aria-label="نوع مطالب">{([{ id: "news", label: "اخبار" }, { id: "blog", label: "بلاگ" }] as const).map(tab => <button key={tab.id} onClick={() => setMediaTab(tab.id)} aria-pressed={mediaTab === tab.id} className={mediaTab === tab.id ? "is-active" : ""}>{tab.label}</button>)}</div>
        <div className="landing-news-list" aria-live="polite">{!content.loaded ? <p className="landing-news-empty">در حال دریافت مطالب…</p> : content.error ? <p role="status" className="landing-news-empty">{content.error}</p> : visibleItems.length ? visibleItems.map(item => <button key={item.id} className="landing-news-item" onClick={() => mediaTab === "news" ? openNews(item as NewsArticle) : onOpenBlog ? onOpenBlog(item.slug) : onNavigate("blog")}><div className="landing-news-meta"><span className="landing-severity">{mediaTab === "news" ? "خبر" : "بلاگ"}</span><span>{item.category}</span></div><h3>{item.title}</h3><span className="landing-news-arrow"><ArrowUpLeft size={21} /></span></button>) : <p className="landing-news-empty">{mediaTab === "news" ? "هنوز خبری منتشر نشده است." : "هنوز پستی منتشر نشده است."}</p>}</div>
      </div>
    </section>

    <section className="landing-wrap landing-contact-section" id="landing-contact"><motion.div {...reveal} className="landing-contact"><span className="landing-contact-spark" aria-hidden="true">✳</span><div className="landing-eyebrow">مشاوره و آموزش سازمانی</div><h2>برای چالش بعدی،<br /><span>یک تیم همراه داشته باشید.</span></h2><p>تصمیم امنیتی مهم، تیمی که باید آماده‌تر شود یا مسئله‌ای که راهکار آماده ندارد؟ با رهام درباره‌اش گفت‌وگو کنید.</p><button className="landing-button landing-button--ink" onClick={onOpenConsultation}>چالش‌تان را با ما مطرح کنید <ArrowUpLeft size={20} /></button><p className="landing-training-note">آموزش در سایت هم به‌زودی به رهام اضافه می‌شود.</p><span className="landing-contact-coordinate landing-mono" dir="ltr">LET’S THINK DEEPER, TOGETHER.</span></motion.div></section>
    <button className="landing-back-top" onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" })}>بازگشت به بالا <ArrowUpLeft size={15} /></button>
  </div>;
}
