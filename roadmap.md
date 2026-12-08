# Status snapshot (uploaded checkout, Mangsir 2083)

यो सूची Lovable र अर्को Claude खातामा भएका परिवर्तनहरू पूर्ण रूपमा समेट्दैन। नयाँ काम सुरु गर्नु अघि GitHub मा भएको नवीनतम source सँग मिलाउनुहोस्।

## Repo सफाइ (Phase 1)
- [x] `.gitignore` मा `.env` र `.env.*` थपियो (`.env.example` बाहेक)। यसले नयाँ फाइलहरूलाई मात्र असर गर्छ; पहिले नै tracked भएको `.env` लाई `git rm --cached .env` गरेर हटाउनु पर्छ।
- [x] `.env.example` थपियो, जसमा नाम मात्र छन्, मान छैनन्।
- [ ] Lovable-निर्भर build config (`@lovable.dev/vite-tanstack-config`) हटाउने: यो package ले Vite, Nitro, env injection र alias सबै सम्हाल्छ, त्यसैले build परीक्षण बिना हटाउन सुरक्षित छैन।
- [ ] `LOVABLE_CRON_SECRET` र `LOVABLE_DB_MIGRATION_URL` नाम परिवर्तन: deploy भएका environment सँग मिलाएर मात्र गर्ने।
- [ ] `.lovable/` फोल्डर: Lovable ले लेखेको भनिएको छ, मेटाउनु अघि सोध्नु पर्छ।

# Account access
- [x] Require confirmation before deleting entries or saving edited entries, and scroll directly to the start of the edit form when any saved entry is edited. Confirmation tests pass.
- [x] Make saved peer observations visible to the observed teacher as well as the observer; preserve existing observation records and access boundaries. Authenticated temporary-account save and Reports read-back passed without runtime errors; separate-participant behavior covered by tests.
- [x] Move saved-list actions into three-dot menus; mobile lesson View checked with an isolated local profile, no horizontal overflow.
- [x] Use English-only menus, submenus, interface headings and View actions while retaining Nepali instructions, information and user-entered titles.
- [x] Add SQC Submit for request checkbox, opted-in pending Home notifications, and merged issue entry; additive migration applied without backfilling reports. Rule tests pass.
- [ ] Verify SQC submission and Home read-back with the requesting user's account — automatic sign-in cannot match their account; requires preview sign-in.
- [x] Make saved lesson plans, diary entries, unit plans and calendar events open their details from the list; retain editing and printing. Focused interaction tests pass and build OK.
- [ ] Verify entry previews with the user's saved data — blocked on preview sign-in: no account matches the requesting user for automatic test access. The existing cloud-recovery test also fails independently of these UI changes; recovery behavior was left unchanged.
- [x] Resolve publishing failure: restored missing recovery exports, corrected incompatible calls and optional types, removed links to the absent SQC page; build OK, 17 tests pass, repaired pages return 200 without runtime errors.
- [ ] Fix loading in the latest externally edited version — blocked on its current source files: published /profiles shows an error while this checkout reaches login; preview telemetry reports missing login connection configuration and an SQC page absent from this checkout. Cloud is healthy. Obtain the latest source before replacing any externally added features.
- [x] Enable Cloud and email authentication.
- [x] Create account-owned profiles and diary data with admin/teacher RLS.
- [ ] Connect existing screens to Cloud, add login/logout and admin teacher selection.
- [ ] Verify sign-in, persistence, and cross-teacher access restrictions.
# Department record continuity
- [ ] Store supervision, monthly reviews and meetings in Cloud with department-scoped permissions and preserve legacy copies.
- [ ] Test save/read-back and head handover permissions; provide external-app SQL and source update files.

# Home monthly calendar
- [x] Show the current BS month, weekdays, astronomical tithi and existing campus events on staff and representative Home.
- [x] Support month arrows, horizontal swipe/scroll, Today and day details; 13 targeted tests pass and signed-in staff/representative checks pass at desktop, 508px and 360px widths. Existing event details read back without changing records.

# Full campus backup
- [x] Add admin-only managed-export instructions; no custom all-table dump or unsafe restore. Temporary admin/teacher browser checks passed on desktop/mobile; build OK.
- [ ] Download the full database export and separate storage files — requires the owner to start export in Lovable.
