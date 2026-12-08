import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const THIS_COMPUTER = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

/** The two kinds of test: Vitest's (the simulation, the view, the parts) and Playwright's (the game on a phone-sized screen). */
export type Kind = "unit" | "phone";
const DIRS: Record<Kind, { dir: string; ends: string }> = { unit: { dir: "test", ends: ".test.ts" }, phone: { dir: "e2e", ends: ".spec.ts" } };

/** One test as the page shows it: its file, the groups it is in, its own name, and how it went. */
export interface TestResult {
  file: string;
  groups: string[];
  name: string;
  status: "passed" | "failed" | "skipped";
  ms: number;
  failure?: string;
}
export interface Run {
  kind: Kind;
  files: string[];
  startedAt: number;
  endedAt?: number;
  results: TestResult[];
  /** Why the run gave no results, when it gave none. */
  error?: string;
}

/** The test files of `kind`, by name only, as they are in the folder now. */
export const testFiles = (kind: Kind, root = here) =>
  readdirSync(path.join(root, DIRS[kind].dir))
    .filter((f) => f.endsWith(DIRS[kind].ends))
    .sort();

const plain = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");
const fileOf = (p: string) => path.basename(p);

/** Vitest's JSON report as the page's results. */
export const fromVitest = (report: { testResults?: { name: string; assertionResults?: { ancestorTitles?: string[]; title: string; status: string; duration?: number | null; failureMessages?: string[] }[] }[] }): TestResult[] =>
  (report.testResults ?? []).flatMap((f) =>
    (f.assertionResults ?? []).map((t) => ({
      file: fileOf(f.name),
      groups: t.ancestorTitles ?? [],
      name: t.title,
      status: t.status === "passed" ? "passed" : t.status === "failed" ? "failed" : "skipped",
      ms: Math.round(t.duration ?? 0),
      ...(t.failureMessages?.length ? { failure: plain(t.failureMessages.join("\n")) } : {}),
    })),
  );

type PwSuite = { title: string; file?: string; specs?: { title: string; file?: string; tests?: { status?: string; results?: { status: string; duration: number; error?: { message?: string } }[] }[] }[]; suites?: PwSuite[] };

/** Playwright's JSON report as the page's results. */
export const fromPlaywright = (report: { suites?: PwSuite[] }): TestResult[] => {
  const out: TestResult[] = [];
  const walk = (s: PwSuite, groups: string[], file: string) => {
    for (const spec of s.specs ?? [])
      for (const t of spec.tests ?? []) {
        const last = t.results?.at(-1);
        const status = t.status === "skipped" ? "skipped" : last?.status === "passed" ? "passed" : last ? "failed" : "skipped";
        const failure = last?.error?.message;
        out.push({ file: fileOf(spec.file ?? file), groups, name: spec.title, status, ms: Math.round(last?.duration ?? 0), ...(failure ? { failure: plain(failure) } : {}) });
      }
    for (const inner of s.suites ?? []) walk(inner, [...groups, inner.title], inner.file ?? file);
  };
  // The top suites are the files themselves, not groups.
  for (const s of report.suites ?? []) walk(s, [], s.file ?? s.title);
  return out;
};

/**
 * On the dev server only: the Tests page (`tests.html`, on This hub's rail) runs the tests and reads how
 * they went. GET `/api/tests` gives the files and the latest run; POST `/api/tests/run` with
 * `{ kind, files? }` starts one. Only from this computer and the game's own page, one run at a time, and
 * only files that are in the test folders: nothing from the request is run as given.
 */
export const testRunner = (): Plugin => {
  let run: Run | undefined;
  let running = false;
  const start = (kind: Kind, files: string[]) => {
    const tmp = mkdtempSync(path.join(tmpdir(), "drift-sim-tests-"));
    const out = path.join(tmp, "report.json");
    const paths = files.map((f) => `${DIRS[kind].dir}/${f}`);
    const [cli, args, env] =
      kind === "unit"
        ? [path.join(here, "node_modules/vitest/vitest.mjs"), ["run", "--reporter=json", `--outputFile=${out}`, ...paths], {}]
        : [path.join(here, "node_modules/@playwright/test/cli.js"), ["test", "--reporter=json", ...paths], { PLAYWRIGHT_JSON_OUTPUT_NAME: out }];
    // This run's own record and whether it has ended: a late event from its child never touches a later run.
    const mine: Run = { kind, files, startedAt: Date.now(), results: [] };
    run = mine;
    let ended = false;
    running = true;
    const child = spawn(process.execPath, [cli, ...args], { cwd: here, env: { ...process.env, ...env, FORCE_COLOR: "0" }, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-4000)));
    const done = () => {
      ended = true;
      mine.endedAt = Date.now();
      if (run === mine) running = false;
      rmSync(tmp, { recursive: true, force: true });
    };
    // A run that could not start says why, and never takes the dev server down with it.
    child.on("error", (error) => {
      if (ended) return;
      mine.error = `the run could not start: ${error.message}`;
      done();
    });
    child.on("close", () => {
      if (ended) return;
      try {
        const report = JSON.parse(readFileSync(out, "utf8"));
        mine.results = kind === "unit" ? fromVitest(report) : fromPlaywright(report);
        if (!mine.results.length) mine.error = plain(stderr) || "no tests ran";
      } catch {
        mine.error = plain(stderr) || "the run gave no report";
      }
      done();
    });
  };
  return {
    name: "test-runner",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/tests", (req, res) => {
        const answer = (status: number, body: object) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };
        // The server is open to the Wi-Fi for the phone, but only this computer runs or reads the tests.
        if (!THIS_COMPUTER.includes(req.socket.remoteAddress ?? "")) return answer(403, { error: "only on the computer the game runs on" });
        const from = req.headers["sec-fetch-site"];
        if (from && from !== "same-origin") return answer(403, { error: "not from the game's own page" });
        if (req.method === "GET" && (req.url === "/" || req.url === "")) return answer(200, { files: { unit: testFiles("unit"), phone: testFiles("phone") }, running, run });
        if (req.method !== "POST" || req.url !== "/run") return answer(405, { error: "GET /api/tests or POST /api/tests/run" });
        if (!(req.headers["content-type"] ?? "").startsWith("application/json")) return answer(403, { error: "not from the game's own page" });
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 10_000) req.destroy();
        });
        req.on("end", () => {
          if (running) return answer(409, { error: "a run is going already" });
          try {
            const asked = JSON.parse(body) as { kind?: unknown; files?: unknown };
            if (asked.kind !== "unit" && asked.kind !== "phone") throw new Error("kind is unit or phone");
            const known = testFiles(asked.kind);
            const files = asked.files === undefined ? [] : asked.files;
            if (!Array.isArray(files) || !files.every((f) => known.includes(f))) throw new Error("not a test file here");
            start(asked.kind, files as string[]);
            answer(202, { started: true });
          } catch (error) {
            answer(400, { error: error instanceof Error ? error.message : "not read" });
          }
        });
      });
    },
  };
};
