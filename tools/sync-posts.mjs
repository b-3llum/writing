/* sync-posts.mjs — keep app.js and index.html in step with posts/.
   No dependencies. Run from the repo root:  node tools/sync-posts.mjs
   1. Rewrites the `posts` array in app.js from the top-level posts/*.md
      files (slug = file name without .md), sorted by file name.
   2. If app.js changed, bumps its ?v=<stamp> in index.html so returning
      visitors fetch the new list (stamp = YYYYMMDDNN, UTC date).
   Prints what changed. The feed is rebuilt separately by build-feed.mjs. */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const APP = "app.js";
const INDEX = "index.html";

const files = readdirSync("posts", { withFileTypes: true })
  .filter((e) => e.isFile() && e.name.endsWith(".md"))
  .map((e) => e.name)
  .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

const entries = files.map((name) => {
  const slug = name.replace(/\.md$/, "");
  return `  { slug: ${JSON.stringify(slug)}, file: ${JSON.stringify(`posts/${name}`)} }`;
});
const app = readFileSync(APP, "utf8");
// Keep the file's own line endings (a Windows checkout may use CRLF).
const eol = app.includes("\r\n") ? "\r\n" : "\n";
const block = `const posts = [${eol}${entries.join(`,${eol}`)}${eol}];`;
const listRe = /const posts = \[[\s\S]*?\r?\n\];/;
if (!listRe.test(app)) {
  console.error(`${APP}: no "const posts = [ ... ];" block found`);
  process.exit(1);
}
const nextApp = app.replace(listRe, block);

if (nextApp === app) {
  console.log(`${APP}: posts list already matches posts/ (${files.length} posts)`);
} else {
  writeFileSync(APP, nextApp);
  console.log(`${APP}: posts list now has ${files.length} posts`);

  const index = readFileSync(INDEX, "utf8");
  const stampRe = /(app\.js\?v=)(\d{10})/;
  const m = index.match(stampRe);
  if (!m) {
    console.error(`${INDEX}: no app.js?v=<stamp> found`);
    process.exit(1);
  }
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const old = m[2];
  const next = old.startsWith(today)
    ? String(Number(old) + 1)
    : `${today}01`;
  writeFileSync(INDEX, index.replace(stampRe, `$1${next}`));
  console.log(`${INDEX}: app.js?v=${old} -> ${next}`);
}
