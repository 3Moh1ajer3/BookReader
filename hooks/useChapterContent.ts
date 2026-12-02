"use client";

import { useEffect, useState } from "react";
import type { Chapter } from "@/types/reader";

export function useChapterContent(chapter: Chapter, enabled: boolean) {
  const [cache, setCache] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);
  const url = chapter.contentUrl;
  const cached = url ? cache[url] : undefined;
  useEffect(() => {
    if (!enabled || !url || cached !== undefined) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setErrors(previous => ({ ...previous, [url]: "دریافت فصل بیش از حد طول کشید؛ دوباره تلاش کنید." }));
    }, 15000);
    fetch(url, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data: unknown = await response.json();
      if (!data || typeof data !== "object" || !("content" in data) || typeof data.content !== "string" || !("id" in data) || data.id !== chapter.id) throw new Error();
      if (!controller.signal.aborted) setCache(previous => ({ ...previous, [url]: data.content as string }));
    }).catch(() => {
      if (!controller.signal.aborted) setErrors(previous => ({ ...previous, [url]: "دریافت متن فصل ممکن نشد. اتصال را بررسی و دوباره تلاش کنید." }));
    }).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [enabled, url, chapter.id, cached, attempt]);
  return {
    content: cached ?? chapter.content,
    loading: !!url && cached === undefined && !errors[url],
    error: url && cached === undefined ? errors[url] : undefined,
    retry: () => { if (url) setErrors(previous => { const next = { ...previous }; delete next[url]; return next; }); setAttempt(previous => previous + 1); },
  };
}
