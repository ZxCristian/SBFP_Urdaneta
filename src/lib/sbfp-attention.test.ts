import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { attentionReasons, needsAttention } from "./sbfp-attention.ts";
import type { Student } from "./sbfp-domain.ts";

function student(overrides: Partial<Student> = {}): Student {
  return {
    id: "s1",
    schoolId: "es01",
    period: "Baseline",
    sy: "2026-2027",
    name: "SANTOS, MARIA C.",
    sex: "F",
    gradeLevel: "Grade 1",
    section: "",
    dateOfBirth: "2019-05-10",
    dateOfWeighing: "2026-09-15",
    ageYears: "7",
    ageMonths: "4",
    weight: "21.3",
    height: "115",
    bmi: "16.11",
    bmiStatus: "Normal",
    hfaStatus: "Normal",
    nutritionalStatus: "Normal",
    classificationOfBeneficiary: "Primary",
    pregnant: "No",
    hasYoungChildren: "No",
    dewormed: "Yes",
    parentConsentMilk: "Yes",
    fourPs: "Yes",
    sbfpPreviousYears: "No",
    ...overrides,
  };
}

describe("learner data attention checks", () => {
  it("finds nothing wrong with a complete record", () => {
    assert.deepEqual(attentionReasons(student()), []);
    assert.equal(needsAttention(student()), false);
  });

  it("flags a missing date of birth until the Division Office accepts it", () => {
    const row = student({ dateOfBirth: "", ageYears: "", ageMonths: "" });
    assert.ok(attentionReasons(row).includes("No date of birth."));
    assert.ok(attentionReasons(row).includes("Age is missing."));
    assert.equal(needsAttention(row), true);
    assert.equal(needsAttention({ ...row, dataReview: "correct" }), false);
    assert.equal(needsAttention({ ...row, dataReview: "not_correct" }), true);
  });

  it("flags impossible dates, unusual measures and missing fields", () => {
    const reasons = attentionReasons(
      student({
        dateOfWeighing: "2018-01-01",
        weight: "300",
        height: "20",
        bmi: "60",
        ageYears: "40",
        sex: "",
        gradeLevel: "",
      }),
    );
    for (const expected of [
      "Date of weighing is before the date of birth.",
      "Weight 300 kg looks unusual.",
      "Height 20 cm looks unusual.",
      "BMI 60 looks unusual.",
      "Age 40 looks unusual.",
      "Sex is missing.",
      "Grade is missing.",
    ]) {
      assert.ok(reasons.includes(expected), `missing reason: ${expected}`);
    }
  });

  it("flags a weighing date outside the school year", () => {
    const reasons = attentionReasons(student({ dateOfWeighing: "2024-09-15" }));
    assert.ok(reasons.includes("Date of weighing is outside the school year."));
  });

  it("flags future dates and a blank weighing date", () => {
    const future = attentionReasons(
      student({ dateOfBirth: "2099-01-01", dateOfWeighing: "2099-06-01" }),
    );
    assert.ok(future.includes("Date of birth is in the future."));
    assert.ok(future.includes("Date of weighing is in the future."));
    assert.ok(attentionReasons(student({ dateOfWeighing: "" })).includes("No date of weighing."));
  });
});
