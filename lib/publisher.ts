import { getStoredToken } from "./authSync";
import type { UpsertContentPayload } from "./contentStore";

export interface PublisherConfig {
  provider: "google_gemini" | "openai_compatible";
  baseUrl: string;
  modelName: string;
  envKeyName: string;
  maxTokens: number;
}
export interface PublisherStatus {
  config: PublisherConfig;
  keyReady: boolean;
  keySource: "environment" | "panel" | "legacy" | "missing" | "unreadable" | "other_provider";
  storedKeyReady: boolean;
  curlReady?: boolean;
}
export interface PublisherAsset {
  url: string;
  originalUrl: string;
  alt: string;
  downloadable: boolean;
}
export interface PublisherPart { index: number; text: string; translate: boolean; }
export interface PublisherPreparedSource {
  type: "blog" | "news";
  sourceUrl: string;
  sourceTitle: string;
  sourceDescription: string;
  sourceMarkdown: string;
  parts: PublisherPart[];
  assets: PublisherAsset[];
  characterCount: number;
  partCount: number;
  imageCount: number;
}
export interface PublisherStoredAsset {
  originalUrl: string;
  localPath: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}
export interface PublisherMetadata {
  title: string;
  subtitle: string;
  summary: string;
  tags: string[];
  keyPoints: string[];
}

async function publisherRequest<T>(action: string, body?: object): Promise<T> {
  const token = getStoredToken();
  if (!token) throw new Error("برای ادامه با حساب مدیر وارد شوید.");
  try {
    const response = await fetch(`/api/auto-publisher.php?action=${action}`, {
      method: body ? "POST" : "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify({ ...body, action }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(action === "translate_chunk" ? 210000 : action === "translate_metadata" ? 100000 : action === "prepare_source" ? 45000 : action === "store_image" ? 45000 : 20000),
    });
    const text = await response.text();
    let data: T & { ok?: boolean; error?: string };
    try { data = JSON.parse(text); } catch { throw new Error("پاسخ API معتبر نیست. سرویس PHP باید روی هاست فعال باشد."); }
    if (!response.ok || data.ok !== true) throw new Error(data.error || "درخواست انجام نشد.");
    return data;
  } catch (error) {
    if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)) throw new Error("زمان درخواست تمام شد. چیزی به صورت خودکار منتشر نمی‌شود؛ دوباره تلاش کنید.");
    if (error instanceof TypeError) throw new Error("ارتباط با سرور برقرار نشد. اتصال را بررسی کنید.");
    throw error;
  }
}

export const getPublisherConfig = () => publisherRequest<PublisherStatus>("get_config");
export const savePublisherConfig = (config: PublisherConfig, credential?: { apiKey?: string; clearApiKey?: boolean }) =>
  publisherRequest<PublisherStatus>("save_config", { config, ...credential });
export const preparePublisherSource = (source: {
  type: "blog" | "news"; sourceType: "url" | "markdown"; sourceUrl: string; sourceBaseUrl?: string; markdownContent: string;
}) => publisherRequest<{ prepared: PublisherPreparedSource }>("prepare_source", source);
export const storePublisherImage = (imageUrl: string) => publisherRequest<{ asset: PublisherStoredAsset }>("store_image", { imageUrl });
export const translatePublisherPart = (text: string, index: number, total: number) =>
  publisherRequest<{ translation: string; index: number; total: number }>("translate_chunk", { text, index, total });
export const translatePublisherMetadata = (type: "blog" | "news", sourceTitle: string, sourceDescription: string, translatedMarkdown: string) =>
  publisherRequest<PublisherMetadata>("translate_metadata", { type, sourceTitle, sourceDescription, translatedMarkdown });
export const finalizePublisherDraft = async (draft: {
  type: "blog" | "news"; title: string; subtitle: string; summary: string; tags: string[]; tldr: string[];
  bodyMarkdown: string; categoryId: string; sourceUrl: string;
}) => {
  const result = await publisherRequest<{ draft: UpsertContentPayload }>("finalize_draft", draft);
  const prepared = result.draft;
  if (!prepared || prepared.action !== "upsert_content" || prepared.type !== draft.type || prepared.content?.status !== "draft"
    || [prepared.content.title, prepared.content.subtitle, prepared.content.summary, prepared.content.bodyMarkdown].some(value => typeof value !== "string" || !value.trim())
    || !Array.isArray(prepared.content.tags) || !Array.isArray(prepared.content.tldr)) {
    throw new Error("پاسخ پیش‌نویس ناقص است؛ چیزی ذخیره نشده است.");
  }
  return result;
};

/** @deprecated Use the visible, resumable stage methods above; the server returns HTTP 410 for this legacy action. */
export const generatePublisherDraft = async (source: {
  type: "blog" | "news"; sourceType: "url" | "markdown";
  sourceUrl: string; markdownContent: string; categoryId: string;
}) => {
  if (!source || !source.type || !source.sourceType) throw new Error("درخواست ساخت پیش‌نویس ناقص است.");
  return publisherRequest<{ draft: UpsertContentPayload }>("generate_draft", source);
};
