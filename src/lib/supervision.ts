import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";

export type ObservationLog = {
  id: string;
  deptId: string;
  year: string;
  date: string;
  teacherId?: string;
  teacherName: string;
  className: string;
  subject: string;
  topic: string;
  duration: string; // e.g. ४५ मिनेट, ५० मिनेट
  
  // 1. शिक्षण विधि (एक भन्दा बढी टिक लगाउन सकिने)
  methods: string[];
  otherMethod?: string;
  
  // 2. शिक्षण सामग्री तथा प्रविधि (एक भन्दा बढी टिक लगाउन सकिने)
  materials: string[];
  otherMaterial?: string;
  
  // 3. समयको पालना तथा कक्षा व्यवस्थापन
  punctuality: string; // समयमै प्रवेश र समापन / केही ढिलो / ढिलो
  timePacing: string;  // सन्तुलित / सामान्य / असन्तुलित
  discipline: string;  // उत्कृष्ट / राम्रो / सुधार आवश्यक
  boardWork: string;   // सफा र बुँदागत / सामान्य / अव्यवस्थित
  
  // 4. विद्यार्थी सहभागिता तथा अन्तरक्रिया
  engagementLevel: string; // उच्च (८०%+), मध्यम (५०-८०%), न्यून (<५०%)
  questioningOpportunity: string; // प्रशस्त अवसर / सामान्य / एकपक्षीय
  inclusiveness: string; // समान र समावेशी / सुधार आवश्यक
  
  // 5. सिकाइ परीक्षण तथा विद्यार्थी मूल्याङ्कन
  assessmentMethods: string[]; // मौखिक प्रश्नोत्तर, क्विज, बोर्ड अभ्यास, आदि
  comprehensionLevel: string;  // अधिकांशले बुझेका / मध्यम / पुनः शिक्षण आवश्यक
  immediateFeedback: string;   // दिइएको / आंशिक / नदिइएको
  homeworkAssigned: string;    // दिइयो / पूर्वतयारी निर्देशन / छैन
  homeworkDetail?: string;
  
  // 6. गुणात्मक समीक्षा तथा पृष्ठपोषण
  strengths: string;   // सबल पक्षहरू
  suggestions: string; // सुधार गर्नुपर्ने क्षेत्र तथा ठोस सुझावहरू
  
  // 7. समग्र स्तर तथा हस्ताक्षर
  overallGrade: "A" | "B" | "C" | "D"; // A=उत्कृष्ट, B=राम्रो, C=सन्तोषजनक, D=सुधार आवश्यक
  observerName: string;
  observerRole: string;
  teacherFeedback?: string; // शिक्षकको प्रतिक्रिया
};

export type MonthlyReviewNote = {
  teacherId: string;
  month: string;
  remarks: string;
  status: "reviewed" | "pending" | "action_needed";
  updatedAt: string;
};

export type DeptMeeting = {
  id: string;
  deptId: string;
  year: string;
  meetingNo: string;
  date: string;
  title: string;
  chairperson: string;
  presentMembers: string[];
  agendas: string;
  decisions: string;
  actionPlan: string;
};

export type SupervisionTable = "dept_supervision_logs" | "dept_monthly_reviews" | "dept_meetings";
export type SupervisionData = { logs: ObservationLog[]; reviews: Record<string, MonthlyReviewNote>; meetings: DeptMeeting[] };
const conflict = "department_id,academic_year,id";
const json = (value: unknown): NonNullable<Json> => {
  const parsed: unknown = JSON.parse(JSON.stringify(value));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("अभिलेखको विवरण मिलेन।");
  return parsed as NonNullable<Json>;
};
const scope = (table: SupervisionTable, dept: string, year: string) =>
  supabase.from(table).select("id,content,deleted_at").eq("department_id", dept).eq("academic_year", year);

export async function loadSupervision(dept: string, year: string): Promise<SupervisionData> {
  const results = await Promise.all([
    scope("dept_supervision_logs", dept, year).order("created_at", { ascending: false }),
    scope("dept_monthly_reviews", dept, year),
    scope("dept_meetings", dept, year).order("created_at", { ascending: false }),
  ]);
  for (const result of results) if (result.error) throw new Error(result.error.message);
  const [logs, reviews, meetings] = results;
  if (!logs || !reviews || !meetings) throw new Error("अभिलेख प्राप्त भएन।");
  return {
    logs: (logs.data ?? []).filter(r => !r.deleted_at).map(r => ({ ...(r.content as unknown as ObservationLog), id: r.id, deptId: dept, year })),
    reviews: Object.fromEntries((reviews.data ?? []).filter(r => !r.deleted_at).map(r => [r.id, r.content as unknown as MonthlyReviewNote])),
    meetings: (meetings.data ?? []).filter(r => !r.deleted_at).map(r => ({ ...(r.content as unknown as DeptMeeting), id: r.id, deptId: dept, year })),
  };
}

export async function writeSupervisionRecord(table: SupervisionTable, dept: string, year: string, id: string, content: unknown, existing: boolean) {
  const query = existing
    ? supabase.from(table).update({ content: json(content) }).eq("department_id", dept).eq("academic_year", year).eq("id", id).is("deleted_at", null)
    : supabase.from(table).insert({ department_id: dept, academic_year: year, id, content: json(content) });
  const { error } = await query.select("id").single();
  if (error) throw new Error(error.message);
}

export async function removeSupervisionRecord(table: SupervisionTable, dept: string, year: string, id: string) {
  const { error } = await supabase.from(table).update({ deleted_at: new Date().toISOString() })
    .eq("department_id", dept).eq("academic_year", year).eq("id", id).is("deleted_at", null).select("id").single();
  if (error) throw new Error(error.message);
}

// Copy missing records only. A retained deletion marker also wins over a stale device copy.
export async function importLegacySupervision(dept: string, year: string, legacy: SupervisionData) {
  const batches: [SupervisionTable, [string, unknown][]][] = [
    ["dept_supervision_logs", legacy.logs.map(r => [r.id, r])],
    ["dept_monthly_reviews", Object.entries(legacy.reviews)],
    ["dept_meetings", legacy.meetings.map(r => [r.id, r])],
  ];
  for (const [table, records] of batches) {
    if (!records.length) continue;
    const { error } = await supabase.from(table).upsert(records.map(([id, content]) => ({
      department_id: dept, academic_year: year, id, content: json(content),
    })), { onConflict: conflict, ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
}

const legacyEntry = z.object({ id: z.string().min(1), deptId: z.string().optional(), year: z.string().optional() }).passthrough();
const legacyReview = z.object({ teacherId: z.string(), month: z.string(), remarks: z.string(), status: z.enum(["reviewed", "pending", "action_needed"]), updatedAt: z.string() });
export function readLegacySupervision(dept: string, year: string): SupervisionData {
  const read = (key: string) => { const raw = localStorage.getItem(key); return raw === null ? null : JSON.parse(raw); };
  const current = read(`shikshak-dept-supervision-v2-${dept}-${year}`);
  const logs = z.array(legacyEntry).parse(current ?? read(`shikshak-dept-supervision-${dept}-${year}`) ?? []);
  const meetings = z.array(legacyEntry).parse(read(`shikshak-dept-meetings-${dept}-${year}`) ?? []);
  for (const row of [...logs, ...meetings]) {
    if ((row.deptId && row.deptId !== dept) || (row.year && row.year !== year)) throw new Error("पुरानो अभिलेखको विभाग वा वर्ष मिलेन; स्थानीय प्रति सुरक्षित छ।");
  }
  return {
    logs: logs.map(row => ({ ...row, deptId: dept, year,
      methods: Array.isArray(row['methods']) ? row['methods'] : row['method'] ? [row['method']] : [],
      materials: Array.isArray(row['materials']) ? row['materials'] : [],
      assessmentMethods: Array.isArray(row['assessmentMethods']) ? row['assessmentMethods'] : [],
      engagementLevel: row['engagementLevel'] || row['participation'] || "",
    } as unknown as ObservationLog)),
    reviews: z.record(legacyReview).parse(read(`shikshak-dept-monthly-reviews-${dept}-${year}`) ?? {}),
    meetings: meetings.map(row => ({ ...row, deptId: dept, year } as unknown as DeptMeeting)),
  };
}
