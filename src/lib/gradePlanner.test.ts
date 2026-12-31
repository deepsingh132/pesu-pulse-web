import { describe, expect, it } from "vitest";

import {
  COMPONENT_WEIGHTS,
  DEFAULT_ESA_MARK,
  DEFAULT_INTERNALS_MARK,
  cutoffFor,
  defaultIsa2RawEstimate,
  extractPlannerSubjects,
  gradeFor,
  projectSubject,
  scaleEsa,
  scaleIsa,
} from "./gradePlanner";

describe("PESU grade planner scheme", () => {
  it("uses the 20 + 20 + 50 + 10 split", () => {
    expect(COMPONENT_WEIGHTS).toEqual({
      isa1: 20,
      isa2: 20,
      esa: 50,
      internals: 10,
    });
    expect(scaleIsa(40, 40)).toBe(20);
    expect(scaleIsa(21.5, 40)).toBeCloseTo(10.75);
    expect(scaleIsa(30, 50)).toBeCloseTo(12);
    expect(scaleEsa(100)).toBe(50);
    expect(scaleEsa(70)).toBe(35);
    expect(scaleIsa(Number.NaN, 40)).toBe(0);
    expect(scaleEsa(150)).toBe(50);
  });

  it("extracts ISA 1 and ISA 2 per subject and leaves missing ones pending", () => {
    const subjects = extractPlannerSubjects([
      {
        assessment: "ISA 1",
        subjects: [
          {
            subject_code: "UQ26CA652A",
            subject_name: "Data Structures",
            marks: "30",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 3439,
          },
          {
            subject_code: "UQ26CA653A",
            subject_name: "Databases",
            marks: "24",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 3439,
          },
        ],
      },
      {
        assessment: "ISA 2",
        subjects: [
          {
            subject_code: "UQ26CA652A",
            subject_name: "Data Structures",
            marks: "32",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 3439,
          },
        ],
      },
      {
        assessment: "Assignments",
        subjects: [
          {
            subject_code: "UQ26CA652A",
            subject_name: "Data Structures",
            marks: "18",
            max_marks: 20,
            cutoff_marks: null,
            batch_class_id: 3439,
          },
        ],
      },
    ]);
    expect(subjects.map((subject) => subject.code)).toEqual([
      "UQ26CA652A",
      "UQ26CA653A",
    ]);
    const ds = subjects[0];
    expect(ds.name).toBe("Data Structures");
    expect(ds.isa1?.scaled).toBeCloseTo(15);
    expect(ds.isa2?.scaled).toBeCloseTo(16);
    const dbms = subjects[1];
    expect(dbms.isa1?.scaled).toBeCloseTo(12);
    expect(dbms.isa2).toBeNull();
  });

  it("projects total, grade and ESA mark needed with adjustable internals", () => {
    const subject = extractPlannerSubjects([
      {
        assessment: "ISA 1",
        subjects: [
          {
            subject_code: "CS1",
            subject_name: "Subject 1",
            marks: "32",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 1,
          },
        ],
      },
      {
        assessment: "ISA 2",
        subjects: [
          {
            subject_code: "CS1",
            subject_name: "Subject 1",
            marks: "36",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 1,
          },
        ],
      },
    ])[0];

    // ISA1 16 + ISA2 18 = 34. ESA 70 -> 35. Internals 8 -> total 77 (B).
    const withEight = projectSubject(subject, {
      esaMark: 70,
      internals: 8,
      targetCutoff: cutoffFor("A"),
    });
    expect(withEight.isaTotal).toBeCloseTo(34);
    expect(withEight.esaScaled).toBeCloseTo(35);
    expect(withEight.total).toBeCloseTo(77);
    expect(withEight.grade).toBe("B");
    // Needs 80 - 34 - 8 = 38 of 50 ESA -> 76/100.
    expect(withEight.needed).toBe(76);
    expect(withEight.secured).toBe(false);
    expect(withEight.impossible).toBe(false);

    const withTen = projectSubject(subject, {
      esaMark: 70,
      internals: 10,
      targetCutoff: cutoffFor("A"),
    });
    expect(withTen.total).toBeCloseTo(79);
    expect(withTen.needed).toBe(72);

    // With internals 10 and ESA 90: 34 + 45 + 10 = 89 (A, not S).
    const nearS = projectSubject(subject, {
      esaMark: 90,
      internals: 10,
      targetCutoff: cutoffFor("S"),
    });
    expect(nearS.total).toBeCloseTo(89);
    expect(nearS.grade).toBe("A");
    expect(nearS.needed).toBe(92);

    // Already secured: 34 + 10 = 44 -> for D (50) only 6/50 ESA -> 12/100.
    const needsLowEsa = projectSubject(subject, {
      esaMark: 0,
      internals: 10,
      targetCutoff: cutoffFor("D"),
    });
    expect(needsLowEsa.needed).toBe(12);
    // Secured: ISA 34 + internals 10 = 44 already clears E (40).
    expect(
      projectSubject(subject, {
        esaMark: 0,
        internals: 10,
        targetCutoff: cutoffFor("E"),
      }).secured,
    ).toBe(true);

    // Impossible: ISA 34 + internals 0 + max ESA 50 = 84, below S (90).
    const impossible = projectSubject(subject, {
      esaMark: 0,
      internals: 0,
      targetCutoff: cutoffFor("S"),
    });
    expect(impossible.impossible).toBe(true);
  });

  it("clamps sliders and handles missing ISA components", () => {
    const subject = extractPlannerSubjects([
      {
        assessment: "ISA 1",
        subjects: [
          {
            subject_code: "CS2",
            subject_name: "Subject 2",
            marks: "20",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 1,
          },
        ],
      },
    ])[0];
    const projection = projectSubject(subject, {
      esaMark: 120,
      internals: 15,
      targetCutoff: 80,
    });
    expect(projection.isa1Scaled).toBeCloseTo(10);
    // Default pending ISA 2 estimate mirrors ISA 1 (20/40 -> 10/20).
    expect(projection.isa2Scaled).toBeCloseTo(10);
    expect(projection.isa2Estimated).toBe(true);
    expect(defaultIsa2RawEstimate(subject)).toBe(20);
    const zeroIsa2 = projectSubject(subject, {
      esaMark: 100,
      internals: 10,
      targetCutoff: 80,
      isa2RawEstimate: 0,
    });
    expect(zeroIsa2.isa2Scaled).toBe(0);
    expect(zeroIsa2.esaMark).toBe(100);
    expect(projection.internals).toBe(10);
    expect(projection.total).toBeCloseTo(80);
    expect(projection.needed).toBe(100);

    expect(DEFAULT_ESA_MARK).toBe(60);
    expect(DEFAULT_INTERNALS_MARK).toBe(8);
    expect(gradeFor(90)).toBe("S");
    expect(gradeFor(79.9)).toBe("B");
    expect(gradeFor(0)).toBe("F");
  });

  it("projects pending ISA 2 with a default and adjustable estimate, then uses the actual mark once published", () => {
    const published = extractPlannerSubjects([
      {
        assessment: "ISA 1",
        subjects: [
          {
            subject_code: "CS3",
            subject_name: "Subject 3",
            marks: "30",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 1,
          },
        ],
      },
    ])[0];
    expect(defaultIsa2RawEstimate(published)).toBe(30);
    const estimated = projectSubject(published, {
      esaMark: 60,
      internals: 8,
      targetCutoff: cutoffFor("A"),
    });
    // ISA1 15 + ISA2 estimate 15 + ESA 30 + internals 8 = 68.
    expect(estimated.isa2Estimated).toBe(true);
    expect(estimated.isa2Scaled).toBeCloseTo(15);
    expect(estimated.total).toBeCloseTo(68);
    expect(estimated.needed).toBe(84);

    const raised = projectSubject(published, {
      esaMark: 60,
      internals: 8,
      targetCutoff: cutoffFor("A"),
      isa2RawEstimate: 40,
    });
    expect(raised.isa2Scaled).toBeCloseTo(20);
    expect(raised.total).toBeCloseTo(73);

    const withActual = extractPlannerSubjects([
      {
        assessment: "ISA 1",
        subjects: [
          {
            subject_code: "CS3",
            subject_name: "Subject 3",
            marks: "30",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 1,
          },
        ],
      },
      {
        assessment: "ISA 2",
        subjects: [
          {
            subject_code: "CS3",
            subject_name: "Subject 3",
            marks: "24",
            max_marks: 40,
            cutoff_marks: null,
            batch_class_id: 1,
          },
        ],
      },
    ])[0];
    const actual = projectSubject(withActual, {
      esaMark: 60,
      internals: 8,
      targetCutoff: cutoffFor("A"),
      isa2RawEstimate: 40,
    });
    expect(actual.isa2Estimated).toBe(false);
    expect(actual.isa2Scaled).toBeCloseTo(12);
    expect(actual.total).toBeCloseTo(65);
  });
});
