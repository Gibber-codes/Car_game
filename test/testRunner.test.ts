import { describe, expect, it } from "vitest";
import { fromPlaywright, fromVitest, testFiles } from "../testRunner";

describe("the Tests page's runner", () => {
  it("reads Vitest's report: each test's file, groups, name, how it went and why it failed", () => {
    const out = fromVitest({
      testResults: [
        { name: "C:/x/test/sim.test.ts", assertionResults: [
          { ancestorTitles: ["grip"], title: "holds", status: "passed", duration: 3.4 },
          { ancestorTitles: ["grip", "on grass"], title: "slides", status: "failed", duration: 1, failureMessages: ["\x1b[31mexpected 1\x1b[39m"] },
        ] },
      ],
    });
    expect(out).toEqual([
      { file: "sim.test.ts", groups: ["grip"], name: "holds", status: "passed", ms: 3 },
      { file: "sim.test.ts", groups: ["grip", "on grass"], name: "slides", status: "failed", ms: 1, failure: "expected 1" },
    ]);
  });

  it("reads Playwright's report, the file not counted as a group", () => {
    const out = fromPlaywright({
      suites: [{ title: "phone.spec.ts", file: "phone.spec.ts", specs: [
        { title: "Throttle drives", tests: [{ results: [{ status: "passed", duration: 4100 }] }] },
        { title: "Brake stops", tests: [{ results: [{ status: "failed", duration: 900, error: { message: "timed out" } }] }] },
      ] }],
    });
    expect(out).toEqual([
      { file: "phone.spec.ts", groups: [], name: "Throttle drives", status: "passed", ms: 4100 },
      { file: "phone.spec.ts", groups: [], name: "Brake stops", status: "failed", ms: 900, failure: "timed out" },
    ]);
  });

  it("knows only the files in the test folders", () => {
    expect(testFiles("unit")).toContain("sim.test.ts");
    expect(testFiles("phone")).toContain("phone.spec.ts");
    expect(testFiles("unit").every((f) => f.endsWith(".test.ts"))).toBe(true);
  });
});
