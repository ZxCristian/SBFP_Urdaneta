/**
 * Which learner rows need a second look.
 *
 * The Division Office marks a record "Needs attention" when its values look
 * wrong or are missing: no birth date, dates in the future or out of order, a
 * weighing date outside the school year, missing identity fields, or a
 * measurement far outside a school learner's range. These are prompts to check
 * the record, not errors: the Division Office can accept the data as correct,
 * or mark it not correct so it stays flagged until it is fixed.
 *
 * Plain values in, a list of short sentences out, so the console table and the
 * View Student dialog use the same rules without pulling React or the server
 * into either.
 */
import type { DataReview, Student } from "./sbfp-domain.ts";

/** The fields the checks read; extra Student fields are fine. */
export type CheckableStudent = Pick<
  Student,
  | "name"
  | "sex"
  | "gradeLevel"
  | "period"
  | "sy"
  | "dateOfBirth"
  | "dateOfWeighing"
  | "ageYears"
  | "ageMonths"
  | "weight"
  | "height"
  | "bmi"
> & { dataReview?: DataReview };

function isRealIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const shown = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
  return shown === iso;
}

function numberFrom(value: string): number | null {
  const text = String(value ?? "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  return Number(text);
}

/**
 * The short reasons a learner record looks suspicious. An empty list means the
 * record looks normal. The Division Office's "correct" answer does not hide a
 * reason here; `needsAttention` decides whether it still needs a look.
 */
export function attentionReasons(student: CheckableStudent): string[] {
  const reasons: string[] = [];
  const today = Date.now();

  if (!student.name.trim()) reasons.push("Name is missing.");
  if (!student.sex) reasons.push("Sex is missing.");
  if (!student.gradeLevel) reasons.push("Grade is missing.");
  if (!student.period) reasons.push("Period is missing.");

  const dob = student.dateOfBirth.trim();
  const dobOk = dob ? isRealIsoDate(dob) : false;
  if (!dob) reasons.push("No date of birth.");
  else if (!dobOk) reasons.push("Date of birth is not a valid date.");
  else if (Date.parse(`${dob}T00:00:00`) > today) reasons.push("Date of birth is in the future.");

  const dow = student.dateOfWeighing.trim();
  const dowOk = dow ? isRealIsoDate(dow) : false;
  if (!dow) reasons.push("No date of weighing.");
  else if (!dowOk) reasons.push("Date of weighing is not a valid date.");
  else {
    if (Date.parse(`${dow}T00:00:00`) > today) reasons.push("Date of weighing is in the future.");
    if (dobOk && dow < dob) reasons.push("Date of weighing is before the date of birth.");
    const year = Number(dow.slice(0, 4));
    const sy = student.sy.trim().match(/^(\d{4})-(\d{4})$/);
    if (sy && (year < Number(sy[1]) || year > Number(sy[2]))) {
      reasons.push("Date of weighing is outside the school year.");
    }
  }

  const weightText = student.weight.trim();
  const weight = numberFrom(weightText);
  if (!weightText) reasons.push("Weight is missing.");
  else if (weight == null) reasons.push("Weight is not a number.");
  else if (weight < 5 || weight > 150) reasons.push(`Weight ${weightText} kg looks unusual.`);

  const heightText = student.height.trim();
  const height = numberFrom(heightText);
  if (!heightText) reasons.push("Height is missing.");
  else if (height == null) reasons.push("Height is not a number.");
  else if (height < 50 || height > 220) reasons.push(`Height ${heightText} cm looks unusual.`);

  const bmiText = student.bmi.trim();
  const bmi = numberFrom(bmiText);
  if (bmi != null && (bmi < 8 || bmi > 45)) reasons.push(`BMI ${bmiText} looks unusual.`);

  const ageText = student.ageYears.trim();
  if (!ageText) reasons.push("Age is missing.");
  else {
    const age = numberFrom(ageText);
    if (age == null || age < 2 || age > 25) reasons.push(`Age ${ageText} looks unusual.`);
  }

  return reasons;
}

/**
 * True when a record has suspicious data and the Division Office has not
 * accepted it as correct yet. A "not_correct" answer keeps it flagged.
 */
export function needsAttention(student: CheckableStudent): boolean {
  return (student.dataReview ?? "") !== "correct" && attentionReasons(student).length > 0;
}
