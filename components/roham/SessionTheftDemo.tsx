"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { AppWindow, MessageCircle, ArrowLeft, Check, Cookie, Globe, KeyRound, Monitor, Pause, Play, RotateCcw, ShieldCheck, UserRound, UserRoundX } from "lucide-react";

const scenes = [
  { title: "حساب‌های شما باز هستند.", text: "سایت‌ها، پیام‌رسان‌ها و برنامه‌ها." },
  { title: "رمز شما لازم نیست.", text: "مجوز ورود، شما را وارد حساب نگه می‌دارد." },
  { title: "دسترسی شما، دست دیگری.", text: "سرقت این مجوز می‌تواند راه ورود را باز کند." },
  { title: "دفاع از دسترسی‌های شما.", text: "هدف آنتی‌استیلر رهام در سراسر ویندوز؛ در حال توسعه." },
];

export function SessionTheftDemo() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    if (root.current) observer.observe(root.current);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", updateVisibility); };
  }, []);
  const running = playing && visible && pageVisible && !reducedMotion;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setStep(current => (current + 1) % scenes.length), 4800);
    return () => clearTimeout(timer);
  }, [step, running]);
  return <div ref={root} data-running={running} className={`session-demo session-demo--${step}`} aria-label="نمایش تعاملی مفهوم سرقت دسترسی">
    <div className="session-demo-top"><span dir="ltr">ROHAM / ACCESS LAB</span><span><i /> شبیه‌سازی آموزشی</span></div>
    <div className="session-browser">
      <div className="session-address"><span className="session-window-dots" aria-hidden="true"><i /><i /><i /></span><span><Globe size={12} /> سیستم شما</span><ShieldCheck size={14} /></div>
      <div className="session-apps"><span><Globe size={19} />سایت‌ها</span><span><MessageCircle size={19} />پیام‌رسان‌ها</span><span><AppWindow size={19} />برنامه‌ها</span></div>
      <div className="session-account"><span className="session-avatar"><UserRound size={27} /></span><div><strong>حساب شما</strong><small><Check size={12} /> وارد شده‌اید</small></div><span className="session-password"><KeyRound size={14} /> رمز عبور <b dir="ltr">••••••</b></span></div>
      <div className="session-token-stage" aria-hidden="true"><div className="session-route" /><div className="session-token"><Cookie size={20} /><span>مجوز ورود<small dir="ltr">SESSION · DEMO</small></span></div>{step === 3 && <span className="session-shield"><ShieldCheck size={31} /></span>}<div className="session-stranger"><UserRoundX size={25} /><span>{step === 3 ? "مسیر دفاع" : "شخص دیگر"}</span></div></div>
      <div className="session-browser-status"><Monitor size={14} /><span>{step < 2 ? "دسترسی‌های ذخیره‌شده روی سیستم" : step === 2 ? "دسترسی دزدیده‌شده؛ بدون دانستن رمز" : "مقابله با سرقت دسترسی · هدف رهام"}</span></div>
    </div>
    <div className="session-story" aria-live={running ? "off" : "polite"} aria-atomic="true"><span className="session-story-index" dir="ltr">0{step + 1} / 04</span><h2 key={step}>{scenes[step].title}</h2><p>{scenes[step].text}</p></div>
    <div className="session-controls"><div className="session-steps" aria-label="مراحل نمایش">{scenes.map((scene, index) => <button key={scene.title} type="button" onClick={() => { setStep(index); setPlaying(false); }} aria-label={`مرحله ${index + 1}: ${scene.title}`} aria-pressed={index === step}><span className={index <= step ? "is-filled" : ""} /></button>)}</div>{!reducedMotion && <button type="button" className="session-play" onClick={() => setPlaying(current => !current)} aria-label={playing ? "توقف پخش خودکار" : "ادامه پخش خودکار"}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>}<button type="button" className="session-next" onClick={() => { setPlaying(false); setStep(current => (current + 1) % scenes.length); }}>{step === 3 ? "از ابتدا" : "بعدش چه می‌شود؟"}{step === 3 ? <RotateCcw size={15} /> : <ArrowLeft size={15} />}</button></div>
    <p className="session-disclaimer">نمایش مفهومی است؛ هیچ داده‌ای از سیستم شما خوانده نمی‌شود.</p>
  </div>;
}
