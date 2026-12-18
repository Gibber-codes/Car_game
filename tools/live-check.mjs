// Is the live game behind this checkout? `npm run live-check` builds the game, then compares the list of files the
// live service worker keeps (https://drift-sim.netlify.app/sw.js) with the new build's: a model, a page or a picture
// the build has and the live game lacks is listed by name. The bundle's own files are named for their contents, so
// for those it only counts how many differ. It changes nothing and deploys nothing: going live stays Gabriel's word.
import { readFileSync } from "node:fs";

const LIVE = "https://drift-sim.netlify.app";

/** The cache's version and its files, read from a built sw.js (serviceWorker.ts writes both on its first two lines). */
const listOf = (sw) => ({
  version: sw.match(/const CACHE = "([^"]+)"/)?.[1],
  files: JSON.parse(sw.match(/const FILES = (\[.*?\]);/s)?.[1] ?? "[]"),
});

const local = listOf(readFileSync(new URL("../dist/sw.js", import.meta.url), "utf8"));
const response = await fetch(`${LIVE}/sw.js`, { cache: "no-store" });
if (!response.ok) throw new Error(`${LIVE}/sw.js answered ${response.status}`);
const live = listOf(await response.text());

if (local.version === live.version) {
  console.log(`The live game is this build (${live.version}).`);
} else {
  const hashed = (f) => f.startsWith("/assets/");
  const missing = local.files.filter((f) => !hashed(f) && !live.files.includes(f));
  const extra = live.files.filter((f) => !hashed(f) && !local.files.includes(f));
  const bundle = local.files.filter((f) => hashed(f) && !live.files.includes(f)).length;
  console.log(`The live game (${live.version}) is not this build (${local.version}).`);
  if (missing.length) console.log(`Not live yet:\n  ${missing.join("\n  ")}`);
  if (extra.length) console.log(`Live, but gone from this build:\n  ${extra.join("\n  ")}`);
  console.log(`${bundle} of the bundle's ${local.files.filter(hashed).length} files differ.`);
}
