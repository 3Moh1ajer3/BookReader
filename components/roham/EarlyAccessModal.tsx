"use client";

import React, { useState } from "react";
import { X, CheckCircle2, ArrowLeft, Lock } from "lucide-react";
import { submitPortalLead } from "@/lib/authSync";

interface EarlyAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EarlyAccessModal: React.FC<EarlyAccessModalProps> = ({ isOpen, onClose }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [reservationCode, setReservationCode] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || saving) return;
    setSaving(true); setError("");
    const code = `ROHAM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    try {
      const result = await submitPortalLead({ type: "early_access", name: name.trim(), contact: email.trim(), email: email.trim(), organization: organization.trim(), subject: `اطلاع از عرضه آنتی‌استیلر (Windows)`, details: `سیستم‌عامل محصول: Windows`, trackingCode: code });
      if (!result.ok) throw new Error(result.error || "ثبت درخواست انجام نشد. دوباره تلاش کنید.");
      setReservationCode(code); setSubmitted(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "ارتباط با سرور برقرار نشد."); }
    finally { setSaving(false); }
  };

  const handleReset = () => {
    setSubmitted(false);
    setName("");
    setEmail("");
    setOrganization("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 text-slate-800 dark:text-slate-200 shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        style={{ direction: "rtl" }}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/50 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">از عرضه آنتی‌استیلر باخبر شوید</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Roham Anti-Stealer · Coming Soon</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 py-4 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-bold text-slate-900 dark:text-white">درخواست شما با موفقیت ثبت شد</h4>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
              علاقه‌مندی شما ثبت شد. برای اطلاع‌رسانی درباره عرضه محصول از این راه تماس استفاده می‌کنیم.
            </p>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs">
              <span className="text-slate-500 block mb-1 font-sans">کد پیگیری درخواست:</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold text-sm tracking-widest">{reservationCode}</span>
            </div>

            <button
              onClick={handleReset}
              className="mt-2 w-full py-2.5 text-xs font-semibold text-slate-700 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
            >
              بستن پنجره
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              محصول فقط برای ویندوز است، در حال توسعه است و هنوز عرضه نشده. برای دریافت خبر آماده‌شدن آن، راه تماس‌تان را ثبت کنید.
            </p>

            <div className="space-y-1 text-right">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">نام و نام خانوادگی *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: محمد امینی"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1 text-right">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">آدرس ایمیل سازمانی یا کاری *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500 text-left"
                style={{ direction: "ltr" }}
              />
            </div>

            <div className="space-y-1 text-right">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">سازمان، استارتاپ یا سمت (اختیاری)</label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="مثلاً: مدیر ارشد فناوری / کارشناس امنیت / تریدر"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">سیستم‌عامل محصول: <strong dir="ltr">Windows</strong></p>

            {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{saving ? "در حال ثبت…" : "خبر عرضه را به من اطلاع دهید"}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="block text-[11px] text-slate-500 text-center mt-2">
                اطلاعات شما کاملاً محرمانه بوده و هرگز به اشخاص ثالث ارائه نخواهد شد.
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
