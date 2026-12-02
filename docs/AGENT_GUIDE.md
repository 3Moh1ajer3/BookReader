# Agent Guide — Context & Workflow Rules

> **Read order for any task:** 
> 1) `AGENTS.md` → 2) `docs/AGENT_GUIDE.md` → 3) `docs/ARCHITECTURE.md` → 4) the files you edit.
> For book-related tasks, also refer to `docs/BOOK_PIPELINE.md`.

---

## 1. Verification Loop (Fast & Reliable)

Always execute checks in this sequence:

```bash
npm run lint           # Fast syntax & type check (~2-3s)
npm run book:validate  # Run only if data/ or chapter content changed (~2s)
npm run build          # Next.js static production export check
```

In the AI Studio environment, run `compile_applet` at the conclusion of your code edits.

---

## 2. Core Architecture Invariants

1. **Static Export Frontend + PHP Backend:**
   - The Next.js frontend builds as a static export (`output: 'export'` in `next.config.ts`) ready for deployment into cPanel `public_html/`.
   - All backend APIs reside in `public/api/*.php` and connect to the MySQL database (`corpel_roham`).
   - Do NOT create `app/api/*` Node.js server routes. The project uses pure PHP on the host for all backend needs.

2. **Clean Direct API Calls (`lib/authSync.ts` & `lib/contentStore.ts`):**
   - The frontend communicates directly with `/api/*.php` endpoints using standard `fetch` with Bearer tokens.
   - Do NOT introduce fake local database emulation layers or mock data fallbacks in the client.

3. **Bilingual RTL/LTR Strict Contract:**
   - In `components/ChapterViewer.tsx`:
     - Persian text, titles, and paragraphs **MUST** render with `dir="rtl"` and proper Persian font (`Vazirmatn`).
     - Technical code blocks (```` ```...``` ````), inline code (`` `...` ``), terminal commands, and markdown tables **MUST ALWAYS** render with `dir="ltr"` and `font-mono`.
     - Boundary punctuation must stay in the outer RTL context.

4. **Icons & Animations:**
   - Import icons exclusively from `lucide-react` using named imports. Never write inline SVG icons.
   - Import animations exclusively from `motion/react`.

5. **Stability of IDs:**
   - `Book.id` and `Chapter.id` keys map directly to user reading progress. Never rename existing IDs without an explicit migration path.

6. **Content Ingestion & Auto-Posting Specification (v3.0 pipeline / v2.0 CMS):**
   - For source-based drafting, use the staged `prepare_source` → image `store_image` → per-part `translate_chunk` → `translate_metadata` → `finalize_draft` flow in `docs/AI_POSTING_API.md`.
   - For CMS writes, keep using the unified action: `action: "upsert_content"` with `type: "blog" | "news"` and clean metadata + `bodyMarkdown`.
     - Do NOT use the retired one-call `generate_draft` action.
     - Do NOT send deprecated nested blocks (`intro`, `sections`, `conclusion`, etc.).
     - Do NOT send server-managed control fields (`id`, `views`, generated timestamps). If an intentional `publishedAt` is provided, use ISO 8601.
     - Provide `Idempotency-Key` header on automated POST requests to prevent double-publishing on network retries.

---

## 3. Pre-Flight Checklist

Before completing any task, ensure:
- [ ] `npm run lint` finishes with 0 errors.
- [ ] `npm run build` or `compile_applet` succeeds cleanly.
- [ ] No server-side Node.js assumptions or `app/api` routes are introduced.
- [ ] RTL and LTR formatting remains intact across reader components.
- [ ] All API communication goes through `public/api/*.php`.
- [ ] Content creation uses `upsert_content` with metadata + `bodyMarkdown`.


## Owner verification preference

Heavy tests, full book validation and production builds are run by the owner. Agents should use focused lightweight lint/static checks and provide manual verification steps; do not run the heavy checks unless the owner asks.

## Owner verification preference

Heavy tests, full book validation and production builds are run by the owner. Agents should use focused lightweight lint/static checks and provide manual verification steps; do not run heavy checks unless the owner asks.
