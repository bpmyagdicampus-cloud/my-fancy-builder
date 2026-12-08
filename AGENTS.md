<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Project rules

- Account-owned diary data syncs through `src/lib/cloud.ts`; `src/lib/store.ts` provides the local working copy and legacy profile backups so existing editors share one persistence interface.
- Dates are stored as Bikram Sambat strings "YYYY-MM-DD" (`src/lib/bs.ts`) so they sort and filter as plain strings.
- `nepali-date-converter` is imported via namespace with default fallback — its default export differs between SSR and browser.
- Reports use the `.rtable`, `.no-print` and `.print-only` classes from `src/styles.css` for printing via `window.print()`.
- Saved collection rows open read-only details before explicit editing; lesson previews remain visible on screen and printable so View never targets print-only content.
- Saved-list actions use the shared RowActions or ActionsMenu controls; independent legacy lists retain existing action handlers and permission conditions when moved into menus.
- SQC Home notifications filter the persisted request opt-in and pending status through the signed-in data client; legacy issue columns remain available so merged entry fields never erase stored history implicitly.
- Account peer observations use participant-scoped Cloud records; publish an observer's ID-linked legacy copies without overwriting shared records or removing local originals, and restrict observed-teacher updates to acknowledgement fields.
- Entry editors share confirmation and edit-surface scrolling helpers so cancelling an edited save never writes data and opening an editor targets its actual scroll container.
- Department supervision, review and meeting records use `src/lib/supervision.ts` and department/year-scoped Cloud tables; import missing legacy rows without overwriting shared records and retain deletion markers to prevent stale-device resurrection.
- Home calendars share `month-calendar.ts` and `BsMonthCalendar`; reuse existing event reads and compute tithi with Astronomy Engine at Kathmandu sunrise so no new database or unverified panchang feed is required.

- Full-campus backups use the managed Lovable Cloud export; keep admin instructions separate from device restore because device backups omit shared records, accounts and storage files.
