# Reader annotations and unified search

- Open unified search with the floating search button or Ctrl/Cmd+K. Search supports Persian/Arabic letter variants, diacritics, half-spaces, multiple terms and source filters. Books and personal entries are searched locally; published articles/news are loaded from the existing PHP content API when opened. API errors leave local search available and display a status message.
- New selections store rendered-text offsets plus surrounding quote context. CSS Custom Highlight ranges preserve exact repeated occurrences and cross-format selections without changing React-owned DOM. Older browsers without this API retain the original inline highlighting fallback. Legacy annotations without anchors resolve to the first matching occurrence; their original positions cannot be reconstructed reliably.
- Highlight/note lists support text, chapter, color and notes-only filters, color changes, editing, source navigation and filtered Markdown export. Vocabulary supports source context, book filters, meaning edits, source navigation and filtered UTF-8 CSV export. Deletion can be undone from the on-screen message until another deletion replaces it or the message is dismissed.
- Vocabulary save is idempotent per book. Failed translations cannot be saved as dictionary meanings. Async translation responses are invalidated when selection requests or chapters change.
- Personal local caches are scoped by account id, with a separate guest library. Existing unscoped data is retained as guest data; it is not silently attached to another existing account. Book/chapter ids and v1 backup compatibility are preserved. Newer explicit edits win during merging; malformed backups are rejected without importing partial data.
- PHP manual vocabulary merging includes the book identity to preserve the same term in different books. The existing cloud snapshot protocol remains; concurrent edits/deletions across devices still need a versioned sync protocol in future work.

## Verification

Run `node --test scripts/tests/reader.test.cjs`, `npm run lint`, `npm run build`, and `php -l public/api/sync.php`.

Manual browser checks: select the second occurrence of a repeated phrase; highlight a selection spanning inline code; switch translations with identical chapter ids; edit and remove a note; undo deletion; save the same word twice; edit its meaning; export a word containing commas, quotes, # and newlines; log out and into a different account; search Persian/Arabic spelling variants; navigate to a quote in another chapter; verify API outage messages and keyboard dialog navigation. Test selection on mobile as well as desktop.

## Chapter-only progress and scrolling

The reader does not subscribe to scroll events or save scroll percentages. New sync payloads store only book id, chapter id and update time; the optional legacy scroll field remains readable for old accounts. The header and account card no longer show a scroll percentage. Chapter rendering is memoized and word translation is delegated to one article click handler, preserving text nodes instead of thousands of per-word elements. Latin runs remain isolated inside Persian paragraphs, and CSS Highlight ranges continue to mark exact selections. Fixed reader bars use opaque backgrounds without backdrop blur. A regression test renders 12,000 words and bounds span count; pointer-based translation still needs browser/device verification.
