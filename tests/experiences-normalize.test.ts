import { describe, expect, it } from "vitest";

import {
  companyKey,
  formatNotesForPrompt,
  mergeExtracted,
  sanitizeExtracted,
} from "@/lib/experiences/normalize";

describe("companyKey", () => {
  it("ignores case, accents and punctuation", () => {
    expect(companyKey("Itaú Unibanco")).toBe("itau unibanco");
    expect(companyKey("  ITAU-UNIBANCO ")).toBe("itau unibanco");
  });

  it("strips trailing legal suffixes", () => {
    expect(companyKey("Itaú Unibanco S.A.")).toBe("itau unibanco");
    expect(companyKey("Acme Tecnologia Ltda.")).toBe("acme tecnologia");
    expect(companyKey("Globex, Inc.")).toBe("globex");
  });

  it("keeps a single word even if it looks like a suffix", () => {
    expect(companyKey("Co")).toBe("co");
  });
});

describe("sanitizeExtracted", () => {
  it("drops entries without a company and trims fields", () => {
    expect(
      sanitizeExtracted({
        experiences: [
          { company: " Acme ", role: " Dev ", period: "" },
          { company: "", role: "x" },
          { role: "no company" },
          "garbage",
        ],
      }),
    ).toEqual([{ company: "Acme", role: "Dev", period: null }]);
  });

  it("returns an empty list for unexpected shapes", () => {
    expect(sanitizeExtracted(null)).toEqual([]);
    expect(sanitizeExtracted({ experiences: "nope" })).toEqual([]);
  });
});

describe("mergeExtracted", () => {
  it("returns only new companies, de-duplicated", () => {
    const result = mergeExtracted(
      ["acme"],
      [
        { company: "ACME Ltda", role: null, period: null },
        { company: "Globex", role: "Dev", period: "2020-2022" },
        { company: "Globex Inc.", role: "Senior Dev", period: null },
      ],
    );

    expect(result).toEqual([
      { company: "Globex", role: "Dev", period: "2020-2022", companyKey: "globex" },
    ]);
  });
});

describe("formatNotesForPrompt", () => {
  it("returns null when there are no notes", () => {
    expect(formatNotesForPrompt([])).toBeNull();
    expect(
      formatNotesForPrompt([{ company: "Acme", role: null, period: null, notes: [" "] }]),
    ).toBeNull();
  });

  it("groups notes by company and skips companies without notes", () => {
    expect(
      formatNotesForPrompt([
        {
          company: "Acme",
          role: "Dev",
          period: "2020-2022",
          notes: ["Reduzi o deploy de 40 para 8 min", "Criei o design system"],
        },
        { company: "Globex", role: null, period: null, notes: [] },
        { company: "Initech", role: null, period: null, notes: ["Liderei a migração"] },
      ]),
    ).toBe(
      "Acme (Dev, 2020-2022):\n- Reduzi o deploy de 40 para 8 min\n- Criei o design system\n\nInitech:\n- Liderei a migração",
    );
  });
});
