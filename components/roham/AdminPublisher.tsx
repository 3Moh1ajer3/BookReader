"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, LoaderCircle, Save, Settings2, Sparkles, Upload } from "lucide-react";
import { adminUpsertContent, DEFAULT_CATEGORIES, fetchContentStore, type ContentCategory, type UpsertContentPayload } from "@/lib/contentStore";
import { finalizePublisherDraft, getPublisherConfig, preparePublisherSource, savePublisherConfig, storePublisherImage, translatePublisherMetadata, translatePublisherPart, type PublisherConfig, type PublisherMetadata, type PublisherPreparedSource, type PublisherStatus, type PublisherStoredAsset } from "@/lib/publisher";
import { MarkdownPreview } from "./MarkdownPreview";

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
type PipelineStage = "prepare" | "media" | "translate" | "metadata" | "finalize" | "ready";
type PipelineProgress = { stage: PipelineStage; current: number; total: number; detail: string; failed?: string };
type PublisherPipelineCache = {
  fingerprint: string;
  prepared: PublisherPreparedSource | null;
  media: Record<string, PublisherStoredAsset | { error: string }>;
  translations: (string | undefined)[];
  metadata: PublisherMetadata | null;
};

export function AdminPublisher({ onOpenContent, theme, onDirtyChange }: { onOpenContent: () => void; theme: "light" | "dark"; onDirtyChange: (dirty: boolean) => void }) {
  const [status, setStatus] = useState<PublisherStatus | null>(null);
  const [config, setConfig] = useState<PublisherConfig | null>(null);
  const [categories, setCategories] = useState<ContentCategory[]>(DEFAULT_CATEGORIES);
  const [sourceType, setSourceType] = useState<"url" | "markdown">("url");
  const [type, setType] = useState<"blog" | "news">("news");
  const [categoryId, setCategoryId] = useState("security-alerts");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceBaseUrl, setSourceBaseUrl] = useState("");
  const [markdownContent, setMarkdownContent] = useState("");
  const [submittedSourceFingerprint, setSubmittedSourceFingerprint] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [draft, setDraft] = useState<UpsertContentPayload | null>(null);
  const [busy, setBusy] = useState<"generate" | "save" | "config" | null>(null);
  const [saved, setSaved] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const configChanged = !!status && !!config && JSON.stringify(config) !== JSON.stringify(status.config);
  const credentialChanged = !!apiKeyInput.trim() || clearApiKey;
  const sourceFingerprint = JSON.stringify([type, categoryId, sourceType, sourceType === "url" ? sourceUrl.trim() : "", sourceType === "markdown" ? sourceBaseUrl.trim() : "", sourceType === "markdown" ? markdownContent : ""]);
  const sourceDirty = (!!sourceUrl.trim() || !!markdownContent.trim() || (sourceType === "markdown" && !!sourceBaseUrl.trim())) && submittedSourceFingerprint !== sourceFingerprint;
  // Same payload gets the same key on a retry; edits produce a new request identity.
  const saveAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const pipelineCache = useRef<PublisherPipelineCache | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const lastPipelineFingerprint = useRef(sourceFingerprint);

  useEffect(() => {
    let active = true;
    getPublisherConfig().then(result => { if (active) { setStatus(result); setConfig(result.config); } }).catch(error => { if (active) setMessage({ ok: false, text: error.message }); });
    fetchContentStore().then(result => { if (active && result.categories.length) setCategories(result.categories); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (lastPipelineFingerprint.current === sourceFingerprint) return;
    lastPipelineFingerprint.current = sourceFingerprint;
    pipelineCache.current = null;
    setProgress(null);
  }, [sourceFingerprint]);
  useEffect(() => {
    if ((!draft || saved) && !configChanged && !credentialChanged && !sourceDirty) return;
    const preventLoss = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, [draft, saved, configChanged, credentialChanged, sourceDirty]);

  useEffect(() => {
    onDirtyChange((!!draft && !saved) || !!busy || configChanged || credentialChanged || sourceDirty);
    return () => onDirtyChange(false);
  }, [draft, saved, busy, configChanged, credentialChanged, sourceDirty, onDirtyChange]);

  const showError = (error: unknown) => setMessage({ ok: false, text: error instanceof Error ? error.message : "درخواست انجام نشد." });
  const updateContent = (changes: Partial<UpsertContentPayload["content"]>) => {
    setDraft(current => current ? { ...current, content: { ...current.content, ...changes } } : null);
    setReviewed(false);
  };
  const generate = async (event: FormEvent) => {
    event.preventDefault(); setBusy("generate"); setMessage(null);
    let cache = pipelineCache.current;
    if (!cache || cache.fingerprint !== sourceFingerprint) {
      cache = { fingerprint: sourceFingerprint, prepared: null, media: {}, translations: [], metadata: null };
      pipelineCache.current = cache;
    }
    try {
      if (!cache.prepared) {
        setProgress({ stage: "prepare", current: 0, total: 1, detail: "در حال دریافت منبع و استخراج متن، تیترها، لینک‌ها و تصاویر…" });
        const result = await preparePublisherSource({ type, sourceType, sourceUrl: sourceType === "url" ? sourceUrl.trim() : "", sourceBaseUrl: sourceType === "markdown" ? sourceBaseUrl.trim() : "", markdownContent: sourceType === "markdown" ? markdownContent : "" });
        cache.prepared = result.prepared;
        cache.translations = Array(result.prepared.parts.length);
        setProgress({ stage: "prepare", current: 1, total: 1, detail: `${result.prepared.characterCount.toLocaleString("fa-IR")} نویسه در ${result.prepared.partCount.toLocaleString("fa-IR")} بخش استخراج شد؛ ${result.prepared.imageCount.toLocaleString("fa-IR")} تصویر پیدا شد.` });
      }
      const prepared = cache.prepared;
      if (!prepared) throw new Error("آماده‌سازی منبع کامل نشد.");
      const unsupported = prepared.assets.filter(asset => !asset.downloadable);
      if (unsupported.length) throw new Error(`${unsupported.length.toLocaleString("fa-IR")} تصویر آدرس نسبی دارد. آدرس پایهٔ فایل Markdown را وارد کنید تا تصاویر پیدا شوند.`);

      const pendingAssets = prepared.assets.filter(asset => !cache?.media[asset.url] || "error" in cache.media[asset.url]);
      if (prepared.assets.length) {
        for (const asset of pendingAssets) if (cache.media[asset.url] && "error" in cache.media[asset.url]) delete cache.media[asset.url];
        let done = prepared.assets.length - pendingAssets.length;
        setProgress({ stage: "media", current: done, total: prepared.assets.length, detail: `تصویر ${done.toLocaleString("fa-IR")} از ${prepared.assets.length.toLocaleString("fa-IR")} روی سرور ذخیره شده است.` });
        let cursor = 0;
        const workers = Array.from({ length: Math.min(3, pendingAssets.length) }, async () => {
          while (cursor < pendingAssets.length) {
            const asset = pendingAssets[cursor++];
            setProgress({ stage: "media", current: done, total: prepared.assets.length, detail: `در حال دریافت و ذخیرهٔ تصاویر؛ ${done.toLocaleString("fa-IR")} از ${prepared.assets.length.toLocaleString("fa-IR")} تکمیل شده است.` });
            try { cache!.media[asset.url] = (await storePublisherImage(asset.url)).asset; }
            catch (error) { cache!.media[asset.url] = { error: error instanceof Error ? error.message : "دریافت تصویر ناموفق بود." }; }
            done++;
            setProgress({ stage: "media", current: done, total: prepared.assets.length, detail: `بررسی تصویر ${done.toLocaleString("fa-IR")} از ${prepared.assets.length.toLocaleString("fa-IR")} انجام شد.` });
          }
        });
        await Promise.all(workers);
        const failedAssets = prepared.assets.filter(asset => !cache?.media[asset.url] || "error" in cache.media[asset.url]);
        if (failedAssets.length) throw new Error(`${failedAssets.length.toLocaleString("fa-IR")} تصویر از ${prepared.assets.length.toLocaleString("fa-IR")} ذخیره نشد. برای تلاش دوباره، همین دکمه را بزنید؛ تصاویر موفق دوباره دانلود نمی‌شوند.`);
      } else setProgress({ stage: "media", current: 0, total: 0, detail: "تصویری در منبع پیدا نشد؛ مرحلهٔ رسانه رد شد." });

      const replacements = new Map(prepared.assets.map(asset => [asset.url, (cache!.media[asset.url] as PublisherStoredAsset).localPath]));
      const replaceAssets = (text: string) => {
        let localized = text;
        for (const [originalUrl, localPath] of replacements) localized = localized.split(originalUrl).join(localPath);
        return localized;
      };
      const translatableParts = prepared.parts.filter(part => part.translate);
      let translatedDone = prepared.parts.filter((part, index) => !part.translate || !!cache?.translations[index]).length;
      setProgress({ stage: "translate", current: translatedDone, total: prepared.parts.length, detail: `ترجمهٔ کامل متن در ${translatableParts.length.toLocaleString("fa-IR")} بخش انجام می‌شود؛ قطعه‌های کد بدون مدل حفظ می‌شوند.` });
      for (const part of prepared.parts) {
        if (!part.translate) { cache.translations[part.index] = part.text; continue; }
        if (cache.translations[part.index]) continue;
        setProgress({ stage: "translate", current: translatedDone, total: prepared.parts.length, detail: `در حال ترجمهٔ بخش ${ (part.index + 1).toLocaleString("fa-IR")} از ${prepared.parts.length.toLocaleString("fa-IR")}…` });
        const result = await translatePublisherPart(replaceAssets(part.text), part.index, prepared.parts.length);
        cache.translations[part.index] = result.translation;
        translatedDone++;
        setProgress({ stage: "translate", current: translatedDone, total: prepared.parts.length, detail: `ترجمهٔ بخش ${translatedDone.toLocaleString("fa-IR")} از ${prepared.parts.length.toLocaleString("fa-IR")} تکمیل شد.` });
      }
      const translatedParts = prepared.parts.map(part => cache!.translations[part.index] ?? replaceAssets(part.text));
      const bodyMarkdown = translatedParts.join("\n\n");
      if (!cache.metadata) {
        let sourceTitle = prepared.sourceTitle;
        if (!sourceTitle) sourceTitle = prepared.parts.find(part => part.translate)?.text.replace(/^#{1,6}\s+/m, "").slice(0, 1000) || "گزارش امنیتی";
        setProgress({ stage: "metadata", current: 0, total: 1, detail: "در حال تکمیل عنوان، زیرعنوان، چکیده، تگ‌ها و نکات کلیدی…" });
        cache.metadata = await translatePublisherMetadata(type, sourceTitle, prepared.sourceDescription, bodyMarkdown);
      }
      let summary = cache.metadata.summary;
      if (!summary) {
        const firstParagraph = translatedParts.find(part => part && !/^\s*(?:```|~~~|!\[)/.test(part)) || "";
        summary = firstParagraph.replace(/^#{1,6}\s+/gm, "").replace(/^>\s?/gm, "").replace(/[\\*_~`#>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 800);
      }
      setProgress({ stage: "finalize", current: 0, total: 1, detail: "در حال اعتبارسنجی متن و آماده‌سازی پیش‌نویس برای بازبینی…" });
      const result = await finalizePublisherDraft({
        type, title: cache.metadata.title, subtitle: cache.metadata.subtitle, summary,
        tags: cache.metadata.tags, tldr: cache.metadata.keyPoints,
        bodyMarkdown, categoryId, sourceUrl: prepared.sourceUrl,
      });
      setDraft(result.draft); setSaved(false); setReviewed(false); saveAttempt.current = null;
      setSubmittedSourceFingerprint(sourceFingerprint);
      setProgress({ stage: "ready", current: 1, total: 1, detail: "ترجمه و رسانه‌ها آماده‌اند؛ پیش‌نویس هنوز منتشر یا ذخیره نشده است." });
      setMessage({ ok: true, text: "پیش‌نویس آماده است. متن و ادعاها را با منبع تطبیق دهید." });
    } catch (error) {
      const text = error instanceof Error ? error.message : "درخواست انجام نشد.";
      setProgress(current => current ? { ...current, failed: text } : null);
      setMessage({ ok: false, text });
    } finally { setBusy(null); }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault(); if (!draft || !reviewed || saved) return;
    setBusy("save"); setMessage(null);
    try {
      const payload = { ...draft, content: { ...draft.content, status: "draft" as const } };
      const fingerprint = JSON.stringify(payload);
      if (saveAttempt.current?.fingerprint !== fingerprint) saveAttempt.current = { fingerprint, key: createIdempotencyKey() };
      const result = await adminUpsertContent({ ...payload, idempotencyKey: saveAttempt.current.key });
      if (!result.ok) throw new Error(result.error || result.message);
      setSaved(true); setMessage({ ok: true, text: "پیش‌نویس در سرور ذخیره شد. انتشار از بخش مقالات و اخبار انجام می‌شود." });
    } catch (error) { showError(error); } finally { setBusy(null); }
  };
  const configure = async (event: FormEvent) => {
    event.preventDefault(); if (!config) return; setBusy("config"); setMessage(null);
    const hasNewKey = !!apiKeyInput.trim();
    try {
      const result = await savePublisherConfig(config, { apiKey: apiKeyInput.trim(), clearApiKey });
      setStatus(result); setConfig(result.config); setApiKeyInput(""); setClearApiKey(false);
      setMessage({ ok: true, text: clearApiKey ? "تنظیمات ذخیره شد و کلید پنل حذف شد." : hasNewKey ? "تنظیمات ذخیره شد و کلید جدید روی سرور ثبت شد." : "تنظیمات ذخیره شد؛ کلید قبلی بدون تغییر ماند." });
    }
    catch (error) { showError(error); } finally { setBusy(null); }
  };
  const relevantCategories = categories.filter(item => item.targetType === "all" || item.targetType === type);
  const progressSteps: { id: PipelineStage; title: string }[] = [
    { id: "prepare", title: "دریافت و استخراج منبع" }, { id: "media", title: "ذخیره تصاویر" },
    { id: "translate", title: "ترجمه کامل متن" }, { id: "metadata", title: "تکمیل فراداده" },
    { id: "finalize", title: "ساخت پیش‌نویس" }, { id: "ready", title: "آماده بازبینی" },
  ];
  const progressStepIndex = progress ? progressSteps.findIndex(step => step.id === progress.stage) : -1;
  const progressPercent = !progress ? 0 : progress.stage === "ready" ? 100 : progress.stage === "prepare" ? (progress.current ? 8 : 3)
    : progress.stage === "media" ? 10 + (progress.total ? 22 * progress.current / progress.total : 22)
    : progress.stage === "translate" ? 34 + (progress.total ? 55 * progress.current / progress.total : 0)
    : progress.stage === "metadata" ? 92 : 97;

  return <div className="space-y-5" dir="rtl">
    <div><h2 className="text-lg font-extrabold flex items-center gap-2"><Sparkles size={21} className="admin-accent" /> دستیار تولید محتوا</h2><p className="text-xs admin-muted mt-2 leading-7">یک منبع بدهید، پیش‌نویس فارسی بگیرید و بعد از بازبینی ذخیره کنید.</p></div>
    {message && <div role={message.ok ? "status" : "alert"} className={`p-4 rounded-xl border text-xs leading-7 flex items-start gap-2 ${message.ok ? "admin-accent-soft admin-accent-border admin-accent" : "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300"}`}>{message.ok ? <CheckCircle2 size={17} className="shrink-0 mt-1" /> : <AlertCircle size={17} className="shrink-0 mt-1" />}{message.text}</div>}
    <form onSubmit={generate} className="admin-card space-y-5">
      <h3 className="admin-step"><span>۱</span> منبع و مقصد</h3>
      <fieldset disabled={!!busy || (!!draft && !saved)} className="space-y-5 disabled:opacity-60">
        <div className="grid sm:grid-cols-3 gap-4">
          <label className="admin-field">نوع محتوا<select value={type} onChange={event => { const next = event.target.value as "blog" | "news"; setType(next); setCategoryId(next === "news" ? "security-alerts" : "writeups-research"); }}><option value="news">خبر امنیتی</option><option value="blog">مقاله بلاگ</option></select></label>
          <label className="admin-field">دسته‌بندی<select value={categoryId} onChange={event => setCategoryId(event.target.value)}>{!relevantCategories.some(item => item.slug === categoryId) && <option value={categoryId}>{categoryId === "security-alerts" ? "اخبار و هشدارها" : "گزارش‌های فنی"}</option>}{relevantCategories.map(item => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
          <label className="admin-field">نوع منبع<select value={sourceType} onChange={event => setSourceType(event.target.value as "url" | "markdown")}><option value="url">لینک مقاله</option><option value="markdown">متن یا فایل Markdown</option></select></label>
        </div>
        {sourceType === "url" ? <label className="admin-field">آدرس مقاله<input type="url" dir="ltr" className="font-mono" placeholder="https://example.com/article" required maxLength={2048} value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} /></label> : <div className="space-y-3"><label className="admin-field">متن منبع · ۸۰ تا ۴۰٬۰۰۰ نویسه<textarea dir="auto" required minLength={80} maxLength={40000} rows={9} value={markdownContent} onChange={event => setMarkdownContent(event.target.value)} /></label><input ref={upload} type="file" accept=".md,.markdown,.txt,text/plain,text/markdown" className="hidden" aria-label="انتخاب فایل منبع" onChange={async event => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 160000) { setMessage({ ok: false, text: "فایل بیش از حد بزرگ است." }); return; } try { const text = await file.text(); if ([...text].length > 40000) throw new Error("منبع باید حداکثر ۴۰٬۰۰۰ نویسه باشد."); setMarkdownContent(text); } catch (error) { showError(error); } event.target.value = ""; }} /><button type="button" className="admin-action admin-soft" onClick={() => upload.current?.click()}><Upload size={15} /> انتخاب فایل</button><label className="admin-field">آدرس پایهٔ تصاویر نسبی (اختیاری)<input type="url" dir="ltr" className="font-mono" placeholder="https://example.com/articles/report/" maxLength={2048} value={sourceBaseUrl} onChange={event => setSourceBaseUrl(event.target.value)} /><span className="admin-muted text-[11px]">برای تصویرهایی مثل ‎![تصویر](./image.png)‎، آدرس صفحه یا پوشهٔ منبع را وارد کنید.</span></label></div>}
        <div className="flex items-center gap-4 flex-wrap"><button disabled={configChanged || credentialChanged || !status?.keyReady || !config?.modelName || status?.curlReady === false} className="admin-action admin-primary" type="submit">{busy === "generate" ? <LoaderCircle className="animate-spin" size={16} /> : <Sparkles size={16} />}{busy === "generate" ? "ادامهٔ پردازش…" : progress?.failed ? "ادامه / تلاش دوباره" : "ساخت پیش‌نویس"}</button><span className="text-xs admin-muted">{!status ? "در انتظار اتصال به سرویس" : configChanged || credentialChanged ? "ابتدا تنظیمات یا کلید جدید را ذخیره کنید." : !status.keyReady || !config?.modelName ? "ابتدا تنظیمات مدل و کلید سرور را کامل کنید." : "هر مرحله جدا انجام می‌شود؛ هیچ محتوایی خودکار منتشر نمی‌شود."}</span></div>
      </fieldset>
    </form>
    {progress && <section className="admin-card space-y-3" aria-label="پیشرفت پردازش" aria-live="polite">
      <div className="flex items-center justify-between gap-3"><strong className="text-sm">مراحل آماده‌سازی پیش‌نویس</strong><span className="text-xs admin-muted">{Math.round(progressPercent).toLocaleString("fa-IR")}٪</span></div>
      <div className="h-2 rounded-full overflow-hidden bg-black/10 dark:bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressPercent)}><div className="h-full rounded-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${progressPercent}%` }} /></div>
      <ol className="grid grid-cols-2 md:grid-cols-3 gap-2">{progressSteps.map((step, index) => {
        const complete = index < progressStepIndex || progress.stage === "ready";
        const active = index === progressStepIndex;
        return <li key={step.id} className={`rounded-lg border px-3 py-2 text-[11px] ${complete ? "admin-accent-soft admin-accent-border admin-accent" : active ? "border-sky-500/40 bg-sky-500/5 text-sky-700 dark:text-sky-300" : "border-black/10 dark:border-white/10 admin-muted"}`}>
          <span className="inline-flex items-center gap-1.5">{complete ? <CheckCircle2 size={13} /> : active && busy === "generate" ? <LoaderCircle size={13} className="animate-spin" /> : <span>{(index + 1).toLocaleString("fa-IR")}</span>}{step.title}</span>
          {active && <span className="block mt-1 leading-5">{progress.detail}</span>}
        </li>;
      })}</ol>
      {progress.failed && <p className="text-xs text-rose-600 dark:text-rose-300 leading-6">این مرحله کامل نشد: {progress.failed}</p>}
    </section>}
    {draft && <form onSubmit={save} className="admin-card publisher-review-form space-y-5">
      <h3 className="admin-step"><span>۲</span> بازبینی و ویرایش</h3>
      <fieldset disabled={!!busy || saved} className="publisher-review-fields space-y-4">
        <label className="admin-field">عنوان<input dir="rtl" required maxLength={220} value={draft.content.title} onChange={event => updateContent({ title: event.target.value })} /></label>
        <label className="admin-field">زیرعنوان تحلیلی (Subtitle)<input dir="rtl" maxLength={320} value={draft.content.subtitle || ""} onChange={event => updateContent({ subtitle: event.target.value })} /></label>
        <label className="admin-field">تگ‌ها و کلیدواژه‌ها (با کامای انگلیسی جدا شوند)<input dir="ltr" className="font-mono text-left" maxLength={600} value={(draft.content.tags || []).join(", ")} onChange={event => updateContent({ tags: event.target.value.split(",").map(tag => tag.trim()).filter(Boolean) })} placeholder="Chromium, App-Bound Encryption, DPAPI" /></label>
        <label className="admin-field">{type === "blog" ? "چکیده کوتاه مقاله (نمایش در کارت‌های وبلاگ)" : "خلاصه اصلی بولتن خبری"}<textarea dir="rtl" required maxLength={800} rows={3} value={draft.content.summary} onChange={event => updateContent({ summary: event.target.value })} /></label>
        <label className="admin-field">{type === "blog" ? "خلاصه مدیریتی (TL;DR — هر خط یک نکته کلیدی)" : "نکات کلیدی خبر (هر خط یک مورد)"}<textarea dir="rtl" maxLength={2400} rows={4} value={(draft.content.tldr || []).join("\n")} onChange={event => updateContent({ tldr: event.target.value.split("\n").map(point => point.trim()).filter(Boolean) })} /></label>
        <div className="publisher-markdown-grid"><label className="admin-field min-w-0">متن Markdown<textarea required dir="auto" rows={18} maxLength={100000} className="font-mono leading-7 min-w-0 max-w-full" value={draft.content.bodyMarkdown} onChange={event => updateContent({ bodyMarkdown: event.target.value })} /></label><div className="min-w-0"><p className="text-xs font-semibold mb-2">پیش‌نمایش</p><div className="admin-preview"><MarkdownPreview theme={theme} markdown={draft.content.bodyMarkdown} /></div></div></div>
        {draft.content.references?.map(reference => <a key={reference.url} href={reference.url} target="_blank" rel="noopener noreferrer" className="text-xs underline admin-accent inline-block">باز کردن منبع: {reference.title}</a>)}
        <label className="flex items-start gap-2 text-xs leading-7"><input className="mt-2" type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} /> متن، نام‌ها و ادعاهای فنی را بررسی کرده‌ام.</label>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3"><button type="submit" disabled={!!busy || !reviewed || saved} className="admin-action admin-primary"><Save size={16} />{busy === "save" ? "در حال ذخیره…" : saved ? "پیش‌نویس ذخیره شد" : "ذخیره پیش‌نویس"}</button>{saved && <button type="button" className="admin-action admin-soft" onClick={onOpenContent}>رفتن به مقالات و اخبار <ArrowLeft size={15} /></button>}<button type="button" disabled={!!busy} className="admin-action" onClick={() => { if (!saved && !window.confirm("پیش‌نویس ذخیره نشده کنار گذاشته شود؟")) return; setDraft(null); setSaved(false); setReviewed(false); setSourceUrl(""); setSourceBaseUrl(""); setMarkdownContent(""); setSubmittedSourceFingerprint(""); setProgress(null); pipelineCache.current = null; setMessage(null); }}>منبع جدید</button></div>
    </form>}
    <details className="admin-card"><summary className="text-xs font-bold flex items-center gap-2"><Settings2 size={16} /> تنظیمات اتصال</summary>
      {config ? (
        <form onSubmit={configure} className="space-y-4 mt-5">
          <fieldset disabled={!!busy} className="space-y-4">
            <p className="text-xs admin-muted leading-7">
              کلید API را همین‌جا وارد کنید؛ برای ذخیره به PHP ارسال و روی سرور رمز می‌شود. مقدار کلید به مرورگر برگردانده نمی‌شود. با خالی گذاشتن این فیلد، کلید قبلی حفظ می‌شود. متغیر محیطی {config.envKeyName} روی هاست، در صورت تنظیم، اولویت دارد.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="admin-field">سرویس
                <select value={config.provider} onChange={event => {
                  const provider = event.target.value as PublisherConfig["provider"];
                  setConfig({ ...config, provider, baseUrl: provider === "google_gemini" ? "https://generativelanguage.googleapis.com/v1beta" : "", modelName: "", envKeyName: provider === "google_gemini" ? "GEMINI_API_KEY" : "PUBLISHER_API_KEY" });
                }}>
                  <option value="google_gemini">Google Gemini</option>
                  <option value="openai_compatible">سرویس سازگار با OpenAI</option>
                </select>
              </label>
              <label className="admin-field">شناسه مدل
                <input required dir="ltr" className="font-mono" value={config.modelName} placeholder="شناسه دقیق از ارائه‌دهنده" onChange={event => setConfig({ ...config, modelName: event.target.value })} />
              </label>
              <label className="admin-field">آدرس پایه HTTPS
                <input required dir="ltr" className="font-mono" type="url" value={config.baseUrl} onChange={event => setConfig({ ...config, baseUrl: event.target.value })} />
              </label>
              <label className="admin-field sm:col-span-2">کلید API
                <input dir="ltr" className="font-mono" type="password" autoComplete="new-password" spellCheck={false} maxLength={2048} value={apiKeyInput} placeholder={status?.storedKeyReady ? "کلید روی سرور ذخیره است؛ برای جایگزینی، کلید جدید را وارد کنید" : "کلید سرویس را وارد کنید"} disabled={clearApiKey} onChange={event => setApiKeyInput(event.target.value)} />
                <span className="admin-muted text-[11px] mt-1">
                  وضعیت: {configChanged ? "پس از ذخیرهٔ تنظیمات، کلید فعال دوباره بررسی می‌شود." : status?.keySource === "environment" ? `کلید از ${config.envKeyName} روی هاست خوانده می‌شود و اولویت دارد.` : status?.keySource === "panel" ? "کلید ذخیره‌شدهٔ پنل آماده است." : status?.keySource === "legacy" ? "کلید قبلی Gemini روی سرور فعال است." : status?.keySource === "unreadable" ? "کلید ذخیره‌شده خوانده نشد؛ آن را دوباره وارد و ذخیره کنید." : status?.keySource === "other_provider" ? "کلید ذخیره‌شده برای سرویس دیگری است؛ کلید این سرویس را وارد کنید." : "هنوز کلیدی ثبت نشده است."}
                </span>
              </label>
            </div>
            {status?.storedKeyReady && (
              <label className="flex items-center gap-2 text-xs admin-muted">
                <input type="checkbox" checked={clearApiKey} onChange={event => { setClearApiKey(event.target.checked); if (event.target.checked) setApiKeyInput(""); }} />
                حذف کلید ذخیره‌شده از پنل
              </label>
            )}
            <button type="submit" className="admin-action admin-primary">
              <Save size={15} />{busy === "config" ? "در حال ذخیره…" : "ذخیره تنظیمات و کلید"}
            </button>
          </fieldset>
        </form>
      ) : <p className="text-xs admin-muted mt-4">تنظیمات از سرور دریافت نشده است. ارتباط و نشست مدیریت را بررسی کنید.</p>}
    </details>
  </div>;
}
