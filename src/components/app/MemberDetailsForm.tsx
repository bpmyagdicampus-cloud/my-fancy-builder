import { useState, type ReactNode } from "react";
import { BsDate } from "@/components/app/ui";

export type MemberValues = {
  name: string;
  phone: string;
  homeAddress: string;
  designation: string;
  qualification: string;
  joinedOn: string;
  dept: string;
};

/** Department chosen from the list set up by the Admin (a department typed earlier that is not in the list is kept). */
export function DeptSelect({
  value,
  departments,
  onChange,
  disabled,
}: {
  value: string;
  departments: { id: string; name: string }[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const match = departments.find((d) => d.name.trim().toLowerCase() === (value || "").trim().toLowerCase());
  return (
    <select className="field" disabled={disabled} value={match ? match.name : value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Select</option>
      {!match && value && <option value={value}>{value} (Setup मा दर्ता छैन)</option>}
      {departments.map((d) => (
        <option key={d.id} value={d.name}>
          {d.name}
        </option>
      ))}
    </select>
  );
}

const BS_OK = /^\d{4}-\d{2}-\d{2}$/;

/** Joined date: typed as yyyy-mm-dd (or yyyy/mm/dd) or picked from the Nepali calendar. Can be left empty. */
function JoinedOn({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [pick, setPick] = useState(false);
  const bad = !!value && !BS_OK.test(value.replace(/\//g, "-"));
  return (
    <div>
      <div className="flex gap-2">
        <input
          className="field"
          inputMode="numeric"
          placeholder="yyyy-mm-dd"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\//g, "-"))}
        />
        <button type="button" className="btn-soft" title="Nepali calendar" onClick={() => setPick((v) => !v)}>
          📅
        </button>
        {value && (
          <button type="button" className="btn-soft" onClick={() => onChange("")}>
            Clear
          </button>
        )}
      </div>
      <p className={`mt-1 text-xs ${bad ? "text-destructive" : "text-muted-foreground"}`}>
        {bad ? "मिति yyyy-mm-dd ढाँचामा लेख्नुहोस्।" : "Nepali (BS) date · yyyy-mm-dd"}
      </p>
      {pick && (
        <div className="mt-1">
          <BsDate
            value={BS_OK.test(value) ? value : ""}
            onChange={(v) => {
              onChange(v);
              setPick(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * "Member details": the same form for creating a user and for Setup → Teacher details.
 * Login e-mail and role are passed in by the page (editable when creating, read-only or Admin-only when editing).
 */
export function MemberDetailsForm({
  value,
  onChange,
  departments,
  loginField,
  roleField,
  deptDisabled,
  children,
}: {
  value: MemberValues;
  onChange: (v: MemberValues) => void;
  departments: { id: string; name: string }[];
  loginField?: ReactNode;
  roleField?: ReactNode;
  deptDisabled?: boolean;
  children?: ReactNode;
}) {
  const set = (k: keyof MemberValues, v: string) => onChange({ ...value, [k]: v });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="lbl">Full name · पूरा नाम</label>
        <input className="field" value={value.name} onChange={(e) => set("name", e.target.value)} />
      </div>
      <div>
        <label className="lbl">Phone · फोन</label>
        <input className="field" inputMode="tel" value={value.phone} onChange={(e) => set("phone", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className="lbl">Address · ठेगाना</label>
        <input className="field" value={value.homeAddress} onChange={(e) => set("homeAddress", e.target.value)} />
      </div>
      <div>
        <label className="lbl">Designation · पद</label>
        <input className="field" value={value.designation} onChange={(e) => set("designation", e.target.value)} />
      </div>
      <div>
        <label className="lbl">Qualification · योग्यता</label>
        <input className="field" value={value.qualification} onChange={(e) => set("qualification", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className="lbl">Joined on · नियुक्ति / सेवा प्रवेश मिति</label>
        <JoinedOn value={value.joinedOn} onChange={(v) => set("joinedOn", v)} />
      </div>
      {loginField && <div className="sm:col-span-2">{loginField}</div>}
      {roleField && <div>{roleField}</div>}
      <div>
        <label className="lbl">Department · विभाग</label>
        <DeptSelect value={value.dept} departments={departments} disabled={deptDisabled} onChange={(v) => set("dept", v)} />
      </div>
      {children && <div className="sm:col-span-2">{children}</div>}
    </div>
  );
}
