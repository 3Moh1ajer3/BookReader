"use client";

import { Fragment } from "react";
import { ReaderMarkdown } from "../ReaderMarkdown";
import { bidiRuns } from "@/lib/readerInteraction";

interface MarkdownPreviewProps { markdown: string; className?: string; theme?: "dark" | "light"; }
// The reader and CMS share one Markdown parser and the same safe URL/code/table behavior.
export function MarkdownPreview({ markdown, className = "", theme = "light" }: MarkdownPreviewProps) {
  return <div dir="rtl" className={`markdown-preview-container text-sm leading-8 ${className}`}>
    {markdown.trim() ? <ReaderMarkdown content={markdown} theme={theme}
      renderText={(text, key) => <Fragment key={key}>{bidiRuns(text, true).map((run, index) => run.ltr ? <bdi dir="ltr" key={index}>{run.text}</bdi> : <Fragment key={index}>{run.text}</Fragment>)}</Fragment>}
      onImage={image => window.open(image.src, "_blank", "noopener,noreferrer")} /> : <p className="admin-muted text-xs">متن را وارد کنید تا پیش‌نمایش نمایش داده شود.</p>}
  </div>;
}
