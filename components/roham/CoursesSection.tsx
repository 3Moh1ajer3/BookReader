"use client";

import { ArrowUpLeft, BookOpen, GraduationCap } from "lucide-react";
import "./landing.css";

export interface Course {
  id: string;
  code: string;
  title: string;
  englishTitle: string;
  duration: string;
  level: "پیشرفته" | "متوسط تا پیشرفته" | "سازمانی و مدیریتی" | "فوق تخصصی";
  audience: string;
  mode: "آنلاین تعاملی + آزمایشگاه ابری" | "حضوری سازمانی یا آنلاین" | "بوت‌کمپ کارگاهی فشرده";
  description: string;
  highlights: string[];
  syllabus: {
    title: string;
    topics: string[];
  }[];
  prerequisites: string;
}

// Kept as an empty catalog until real courses are available.
export const ROHAM_COURSES: Course[] = [];
interface CoursesSectionProps {
  onOpenEnrollModal?: (course: Course) => void;
  onOpenConsultation?: () => void;
  onOpenReader?: () => void;
  onBackToHome?: () => void;
  portalTheme?: "light" | "dark";
}
export function CoursesSection({ onOpenConsultation, onOpenReader, onBackToHome, portalTheme = "light" }: CoursesSectionProps) {
  return <section dir="rtl" className={`roham-landing ${portalTheme === "dark" ? "roham-landing--dark" : ""}`}>
    <div className="landing-wrap landing-course-soon">
      <div className="landing-eyebrow"><GraduationCap size={21} /> آموزش در رهام · به‌زودی</div>
      <h1>جای یادگیری عمیق،<br /><span className="landing-muted">در حال آماده‌شدن است.</span></h1>
      <p>هنوز دوره‌ای در سایت ارائه نشده است. تا آن زمان، کتابخانه فنی همراه شماست.</p>
      <div className="landing-hero-actions"><button className="landing-button landing-button--ink" onClick={onOpenReader}><BookOpen size={18} /> ورود به کتابخانه</button><button className="landing-button landing-button--outline" onClick={onOpenConsultation}>آموزش برای سازمان شما <ArrowUpLeft size={18} /></button></div>
      <p className="landing-muted">مشاوره و آموزش اختصاصی تیم‌ها همین حالا قابل درخواست است.</p>
      {onBackToHome && <button className="landing-text-link" onClick={onBackToHome}>بازگشت به رهام <ArrowUpLeft size={18} /></button>}
    </div>
  </section>;
}
