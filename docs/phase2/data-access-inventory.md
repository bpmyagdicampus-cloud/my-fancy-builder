# Phase 2: डेटा पहुँचको सूची (Data-access inventory)

यो फाइल कोड परिवर्तन गर्दैन। Supabase मा निर्भर भागहरू कहाँ छन्, कुन तालिका कति पटक प्रयोग हुन्छ, र कुन फाइलमा छन्, त्यो देखाउँछ। यसले Phase 2 को योजना बनाउन मद्दत गर्छ।

## सारांश
- प्रयोग हुने तालिका: 29 वटा
- `.from(...)` कल: 146 ठाउँ
- Auth प्रयोग: `supabase.auth` (2 ठाउँ) र `context.supabase` बाट server functions
- Storage (`supabase.storage`) प्रयोग: 7 ठाउँ
- RPC (`supabase.rpc`) प्रयोग: 9 ठाउँ

## तालिका अनुसार प्रयोग संख्या

| तालिका | कल संख्या | repo migration मा छ? |
|---|---|---|
| `profiles` | 13 | हो |
| `teacher_data` | 11 | हो |
| `user_roles` | 8 | हो |
| `dm_plans` | 8 | **छैन** |
| `dm_budget_lines` | 8 | **छैन** |
| `dm_activities` | 7 | **छैन** |
| `dm_expenses` | 6 | **छैन** |
| `dm_academic_calendars` | 6 | **छैन** |
| `departments` | 6 | **छैन** |
| `teacher_leave_notices` | 5 | **छैन** |
| `sqc_reports` | 5 | हो |
| `sqc_members` | 5 | **छैन** |
| `peer_observations` | 5 | हो |
| `department_heads` | 5 | **छैन** |
| `campus_annual_calendar` | 5 | **छैन** |
| `sqc_classes` | 4 | **छैन** |
| `setup_students` | 4 | **छैन** |
| `setup_classes` | 4 | **छैन** |
| `dm_budget_revisions` | 4 | **छैन** |
| `class_progress_snapshots` | 4 | **छैन** |
| `academic_years` | 4 | **छैन** |
| `sqc_periods` | 3 | **छैन** |
| `dm_evidence` | 3 | **छैन** |
| `campus_cal_types` | 3 | **छैन** |
| `avatars` | 3 | **छैन** |
| `sqc_actions` | 2 | **छैन** |
| `popup_notices` | 2 | **छैन** |
| `campus_profile` | 2 | **छैन** |
| `dm_plan_revisions` | 1 | **छैन** |

## फाइल अनुसार कल

| फाइल | कल संख्या |
|---|---|
| `src/lib/dm.ts` | 61 |
| `src/lib/admin.functions.ts` | 21 |
| `src/lib/campus.ts` | 17 |
| `src/lib/sqc-data.ts` | 16 |
| `src/lib/cloud.ts` | 15 |
| `src/lib/peer-obs.ts` | 5 |
| `src/lib/leave.ts` | 5 |
| `src/lib/progress-sync.ts` | 4 |
| `src/routes/index.tsx` | 2 |
| `src/lib/pwa.ts` | 2 |
| `src/lib/classes.ts` | 2 |
| `src/components/app/ui.tsx` | 2 |
| `src/routes/reports.tsx` | 1 |
| `src/routes/admin.tsx` | 1 |
| `src/integrations/supabase/previewAuthStorage.ts` | 1 |
| `src/integrations/supabase/auth-middleware.ts` | 1 |
| `src/integrations/supabase/auth-attacher.ts` | 1 |
| `src/components/sqc/SqcSetup.tsx` | 1 |
| `src/components/sqc/ReportList.tsx` | 1 |
| `src/components/sqc/ReportForm.tsx` | 1 |
| `src/components/app/PopupNoticeAdmin.tsx` | 1 |
| `src/components/app/GlobalNoticeModal.tsx` | 1 |

## Phase 2 का चरण
1. सबै `.from(...)` कल `src/lib/data/` भित्र तालिका अनुसार module मा केन्द्रित गर्ने (उदा. `profiles.ts`, `sqc.ts`, `dm.ts`)।
2. Components र routes ले सिधै Supabase client नभई यी module मात्र प्रयोग गर्ने।
3. प्रत्येक module मा परीक्षण लेख्ने, र build चलाउने।
4. यो काम Lovable बाट आएको नवीनतम source मा गर्नुपर्छ। यो checkout पुरानो हुन सक्छ (roadmap हेर्नुहोस्)।

## खुला प्रश्नहरू
- तालिकाहरूको schema `drizzle/migrations` मा अपूर्ण छ। Phase 2 अघि पूरा schema चाहिन्छ।
- `supabase.from` भन्दा फरक नाम (जस्तै `context.supabase`) बाट पनि कल हुन्छन्, त्यसैले यो सूची पूर्ण नहुन सक्छ।
