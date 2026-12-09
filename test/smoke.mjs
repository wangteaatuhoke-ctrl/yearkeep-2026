// Smoke test: boots the local server, exercises the real Function handlers
// (in-memory store locally; Netlify Database in production).
import { spawn } from "node:child_process";

const port = 8899, base = `http://localhost:${port}`;
const server = spawn("node", ["server.mjs"], { env: { ...process.env, PORT: port }, stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); if (!ok) failures++; };

try {
  for (let i = 0; i < 30; i++) { try { await fetch(base); break; } catch { await wait(200); } }

  const home = await (await fetch(base)).text();
  check("homepage renders", home.includes("YearKeep") && home.includes("Save &amp; get my link"));

  const bad = await fetch(`${base}/api/recaps`, { method: "POST", headers: {"content-type":"application/json"},
    body: JSON.stringify({ name: "", moments: [] }) });
  check("validation rejects empty recap (422)", bad.status === 422);

  const created = await fetch(`${base}/api/recaps`, { method: "POST", headers: {"content-type":"application/json"},
    body: JSON.stringify({ name: "Test Builder", handle: "tester", headline: "Smoke-tested year",
      moments: [
        { title: "Built YearKeep", category: "Build", month: 12, metric_label: "apps", metric_value: 1, note: "Local first.", highlight: true },
        { title: "Learned Netlify Database", category: "Learn", month: 12, metric_label: "", metric_value: null, note: "", highlight: false },
      ] }) });
  const data = await created.json();
  check("create recap (201 + slug + edit token)", created.status === 201 && !!data.recap?.id && !!data.edit_token);
  check("storage mode reported", data.storage === "local-memory");

  const got = await (await fetch(`${base}/api/recaps/${data.recap.id}`)).json();
  check("read back recap with 2 moments", got.recap?.moments?.length === 2 && got.recap.name === "Test Builder");
  check("edit token hash never exposed", !JSON.stringify(got).includes("edit_token"));

  const wall = await (await fetch(`${base}/api/recaps`)).json();
  check("wall lists recap with moment_count", wall.recaps?.[0]?.moment_count === 2);

  const sharePage = await (await fetch(`${base}/r/${data.recap.id}`)).text();
  check("share URL serves app shell", sharePage.includes("YearKeep"));

  const denied = await fetch(`${base}/api/recaps/${data.recap.id}`, { method: "DELETE", headers: {"x-edit-token":"wrong"} });
  check("delete with wrong token denied (403)", denied.status === 403);

  const deleted = await fetch(`${base}/api/recaps/${data.recap.id}`, { method: "DELETE", headers: {"x-edit-token": data.edit_token} });
  check("owner delete works", deleted.status === 200);
  const gone = await fetch(`${base}/api/recaps/${data.recap.id}`);
  check("deleted recap is 404", gone.status === 404);
} finally {
  server.kill();
}
console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL PASS");
process.exit(failures ? 1 : 0);
