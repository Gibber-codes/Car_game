import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Windows PowerShell 5.1 reads a UTF-8 file as the old Windows code page, so the é of "Coupé" comes out as two letters, a
// capital A with a tilde and a copyright sign; copied back into an edit, the garbled text is saved for good (three files on 2026-12-17).
const root = join(import.meta.dirname, "..");
const FOLDERS = ["src", "test", "brain", "e2e", "tools"];
const TEXT = /\.(ts|json|md|html|css|py)$/;
/** What a UTF-8 é, ° or the like becomes once read as Windows-1252: U+00C3 or U+00C2, then the character's second byte. */
const GARBLED = /[\u00c3\u00c2][\u0080-\u00bf]/;

const files = (folder: string): string[] =>
  readdirSync(join(root, folder), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(folder, e.name)) : TEXT.test(e.name) ? [join(folder, e.name)] : [],
  );

describe("the text files", () => {
  it("hold no accents garbled by being read in the wrong encoding", () => {
    const top = readdirSync(root).filter((f) => TEXT.test(f) && f !== "package-lock.json");
    const garbled = [...top, ...FOLDERS.flatMap(files)].filter((f) => GARBLED.test(readFileSync(join(root, f), "utf8")));
    expect(garbled).toEqual([]);
  });
});
