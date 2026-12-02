"use client";

import React from "react";
import { bidiRuns } from "@/lib/readerInteraction";
import { ReaderMarkdown } from "../ReaderMarkdown";

export function ArticleMarkdown({ markdown, fontSize, canvasTheme, bodyClassName }: {
  markdown: string;
  fontSize: number;
  canvasTheme: "slate" | "oled" | "sepia" | "light";
  bodyClassName: string;
}) {
  const readerTheme = canvasTheme === "slate" ? "dark" : canvasTheme;
  return (
    <div
      dir="rtl"
      className={`article-reader-prose article-reader-prose--${canvasTheme} prose prose-lg w-full min-w-0 [overflow-wrap:anywhere] ${bodyClassName} leading-relaxed my-6`}
      style={{ fontSize: `${fontSize}px` }}
    >
      <ReaderMarkdown
        content={markdown}
        theme={readerTheme}
        renderText={(text, key) => (
          <React.Fragment key={key}>
            {bidiRuns(text, true).map((run, index) => run.ltr
              ? <bdi dir="ltr" key={index} style={{ unicodeBidi: "isolate" }}>{run.text}</bdi>
              : <React.Fragment key={index}>{run.text}</React.Fragment>)}
          </React.Fragment>
        )}
        onImage={(image) => window.open(image.src, "_blank", "noopener,noreferrer")}
      />
    </div>
  );
}
