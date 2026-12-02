"use client";

import React, { useMemo } from "react";
import { lexer, type MarkedToken, type Token } from "marked";
import { CodeBlock } from "./CodeBlock";
import type { ThemeMode } from "@/types/reader";

export interface ReaderMarkdownHeading { id: string; text: string; depth: number; }

export function extractReaderMarkdownHeadings(content: string): ReaderMarkdownHeading[] {
  const tokens = lexer(content.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, ""), { gfm: true });
  const headings: ReaderMarkdownHeading[] = [];
  const collect = (items: Token[], prefix: string) => items.forEach((item, index) => {
    const token = item as MarkedToken;
    const key = `${prefix}-${index}`;
    if (token.type === "heading") headings.push({ id: `section-${key}`, text: token.text, depth: token.depth });
    if (token.type === "blockquote" && token.tokens) collect(token.tokens, key);
  });
  collect(tokens, "md");
  return headings;
}

export function safeReaderUrl(value: string): string | undefined {
  const url = decodeText(value).trim();
  if (!url || /[\u0000-\u0020\u007f-\u009f\\]/.test(url)) return;
  if (/^(https?:\/\/|mailto:|#|\/(?!\/))/i.test(url)) return url;
  if (!/^[a-z][a-z\d+.-]*:/i.test(url) && !url.startsWith("//")) return url;
}

function decodeText(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const number = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
    }
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" } as Record<string, string>)[entity.toLowerCase()] || match;
  });
}

export const ReaderMarkdown = React.memo(function ReaderMarkdown({ content, theme, renderText, onImage }: {
  content: string; theme: ThemeMode;
  renderText: (text: string, key: string) => React.ReactNode;
  onImage: (image: { src: string; alt: string }) => void;
}) {
  const tokens = useMemo(() => lexer(content.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, ""), { gfm: true }), [content]);
  const inline = (items: Token[] | undefined, prefix: string): React.ReactNode => items?.map((item, i) => {
    const token = item as MarkedToken, key = `${prefix}-${i}`;
    switch (token.type) {
      case "strong": return <strong key={key}>{inline(token.tokens, key)}</strong>;
      case "em": return <em key={key}>{inline(token.tokens, key)}</em>;
      case "del": return <del key={key}>{inline(token.tokens, key)}</del>;
      case "br": return <br key={key} />;
      case "codespan": return <code key={key} dir="ltr" className="font-mono inline-block rounded bg-slate-200/50 dark:bg-slate-800 px-1.5 text-[0.9em]" style={{ unicodeBidi: "isolate" }}>{decodeText(token.text)}</code>;
      case "link": return <a key={key} href={safeReaderUrl(token.href)} rel="noopener noreferrer" className="reader-markdown-link text-blue-600 dark:text-blue-400 underline break-words" dir="auto">{inline(token.tokens, key)}</a>;
      case "image": {
        const src = safeReaderUrl(token.href);
        const imageLabel = token.text.trim();
        const hasSourcePageNumber = /(?:\bpage\s+[0-9]+|صفحه[ٔ‌]?\s*[0-9۰-۹٠-٩]+)/iu.test(imageLabel);
        const isGenericImageLabel = /^(?:illustration|image|book cover|تصویر(?: کتاب)?|جلد کتاب)$/iu.test(imageLabel);
        return src ? <button type="button" key={key} className="block my-5 max-w-full" onClick={() => onImage({ src, alt: token.text })}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={token.text} loading="lazy" className="max-h-[80vh] max-w-full rounded-lg object-contain" />
          {!hasSourcePageNumber && !isGenericImageLabel && <span dir="auto" className="block text-xs text-slate-500 mt-2">{token.text}</span>}
        </button> : <span key={key}>{token.text}</span>;
      }
      case "escape": return <React.Fragment key={key}>{token.text}</React.Fragment>;
      case "html": return <React.Fragment key={key}>{token.text.startsWith("<!--") ? null : token.text}</React.Fragment>;
      case "text": return <React.Fragment key={key}>{"tokens" in token && token.tokens ? inline(token.tokens, key) : renderText(decodeText(token.text), key)}</React.Fragment>;
      default: return <React.Fragment key={key}>{renderText(decodeText(token.raw), key)}</React.Fragment>;
    }
  });
  const blocks = (items: Token[], prefix: string): React.ReactNode => items.map((item, i) => {
    const token = item as MarkedToken, key = `${prefix}-${i}`;
    switch (token.type) {
      case "space": case "def": return null;
      case "heading": {
        const Heading = `h${token.depth}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
        return <Heading key={key} id={`section-${key}`} dir="auto" className="font-bold mt-8 mb-4 text-[1.25em] leading-relaxed">{inline(token.tokens, key)}</Heading>;
      }
      case "code": return <CodeBlock key={key} code={token.text} language={token.lang?.split(/\s/)[0] || "text"} theme={theme} />;
      case "paragraph": return <div key={key} dir="auto" className="my-5 sm:my-4 leading-[inherit]">{inline(token.tokens, key)}</div>;
      case "blockquote": return <blockquote key={key} dir="auto" className="border-s-4 border-blue-400 ps-3 sm:ps-4 my-5 text-slate-600 dark:text-slate-300">{blocks(token.tokens, key)}</blockquote>;
      case "list": {
        const List = token.ordered ? "ol" : "ul";
        return <List key={key} dir="auto" start={token.ordered ? Number(token.start) || 1 : undefined} className={`my-4 ps-6 sm:ps-7 space-y-2 ${token.ordered ? "list-decimal" : "list-disc"}`}>
          {token.items.map((entry, n) => <li key={n}>{entry.task && <input type="checkbox" checked={!!entry.checked} disabled aria-label={entry.text} className="me-2" />}{blocks(entry.tokens, `${key}-${n}`)}</li>)}
        </List>;
      }
      case "table": return <div key={key} className="overflow-x-auto overscroll-x-contain my-6"><table dir="ltr" className="font-mono text-sm w-full border-collapse text-left">
        <thead><tr>{token.header.map((cell, n) => <th key={n} className="border border-slate-300 dark:border-slate-700 p-2 sm:p-3" style={{ textAlign: token.align[n] || "left" }}>{inline(cell.tokens, `${key}-h-${n}`)}</th>)}</tr></thead>
        <tbody>{token.rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c} className="border border-slate-300 dark:border-slate-700 p-2 sm:p-3" style={{ textAlign: token.align[c] || "left" }}>{inline(cell.tokens, `${key}-${r}-${c}`)}</td>)}</tr>)}</tbody>
      </table></div>;
      case "hr": return <hr key={key} className="my-8 border-slate-300 dark:border-slate-700" />;
      case "text": return <React.Fragment key={key}>{"tokens" in token && token.tokens ? inline(token.tokens, key) : renderText(decodeText(token.text), key)}</React.Fragment>;
      case "html": return <React.Fragment key={key}>{token.text.startsWith("<!--") ? null : token.text}</React.Fragment>;
      default: return <React.Fragment key={key}>{inline([token], key)}</React.Fragment>;
    }
  });
  return <div className="reader-markdown [overflow-wrap:anywhere]">{blocks(tokens, "md")}</div>;
});
