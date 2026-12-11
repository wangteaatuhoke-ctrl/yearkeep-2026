// Data layer for YearKeep 2026.
//
// On Netlify: @netlify/database resolves the right branch/connection for the
// runtime (NETLIFY_DB_URL is injected by the platform) — no config, no keys.
// Locally (no NETLIFY_DB_URL): an in-memory store with the same interface, so
// `npm run dev` and the smoke test work with zero accounts. The in-memory
// store is NEVER used on Netlify, where the env var is always present once
// the database is provisioned.
import { createHash, randomBytes } from "node:crypto";

export const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const newSlug = () => randomBytes(6).toString("base64url").replace(/[-_]/g, "x").slice(0, 8).toLowerCase();
export const newToken = () => randomBytes(24).toString("base64url");

const useNetlifyDb = Boolean(process.env.NETLIFY_DB_URL || process.env.NETLIFY);
let dbPromise = null;
async function db() {
  if (!dbPromise) {
    dbPromise = import("@netlify/database").then(({ getDatabase }) => getDatabase());
  }
  return dbPromise;
}

// --- in-memory fallback (local dev / tests only) ---------------------------
const mem = { recaps: new Map() };
const memStore = {
  async create(recap) { mem.recaps.set(recap.id, recap); return recap; },
  async get(id) { return mem.recaps.get(id) ?? null; },
  async recent(limit) {
    return [...mem.recaps.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit)
      .map(({ edit_token_hash, ...r }) => ({ ...r, moment_count: r.moments.length }));
  },
  async remove(id) { return mem.recaps.delete(id); },
  async community() {
    const ms = [...mem.recaps.values()].flatMap((r) => r.moments);
    const top = (key) => { const m = new Map(); for (const x of ms) m.set(x[key], (m.get(x[key]) || 0) + 1);
      const rows = [...m.entries()].sort((a, b) => b[1] - a[1]);
      return rows.length && (rows.length === 1 || rows[0][1] > rows[1][1]) ? rows[0][0] : null; }; // a tie has no winner
    const by_month = Array(12).fill(0), by_category = {};
    for (const m of ms) { by_month[m.month - 1]++; by_category[m.category] = (by_category[m.category] || 0) + 1; }
    return { years: mem.recaps.size, moments: ms.length, highlights: ms.filter((m) => m.highlight).length,
      top_category: top("category"), busiest_month: top("month"), by_month, by_category };
  },
};

// --- Netlify Database (Postgres) -------------------------------------------
const pgStore = {
  async create(recap) {
    const d = await db();
    await d.sql`INSERT INTO recaps (id, name, handle, headline, edit_token_hash)
                VALUES (${recap.id}, ${recap.name}, ${recap.handle}, ${recap.headline}, ${recap.edit_token_hash})`;
    for (const [i, m] of recap.moments.entries()) {
      await d.sql`INSERT INTO moments (recap_id, title, category, month, metric_label, metric_value, note, highlight, position)
                  VALUES (${recap.id}, ${m.title}, ${m.category}, ${m.month}, ${m.metric_label},
                          ${m.metric_value}, ${m.note}, ${m.highlight}, ${i})`;
    }
    return recap;
  },
  async get(id) {
    const d = await db();
    const [recap] = await d.sql`SELECT id, name, handle, headline, edit_token_hash, created_at FROM recaps WHERE id = ${id}`;
    if (!recap) return null;
    const moments = await d.sql`SELECT title, category, month, metric_label, metric_value, note, highlight
                                FROM moments WHERE recap_id = ${id} ORDER BY month, position`;
    return { ...recap, created_at: new Date(recap.created_at).toISOString(), moments };
  },
  async recent(limit) {
    const d = await db();
    const rows = await d.sql`SELECT r.id, r.name, r.handle, r.headline, r.created_at,
                                    COUNT(m.id)::int AS moment_count
                             FROM recaps r LEFT JOIN moments m ON m.recap_id = r.id
                             GROUP BY r.id ORDER BY r.created_at DESC LIMIT ${limit}`;
    return rows.map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() }));
  },
  async remove(id) {
    const d = await db();
    const rows = await d.sql`DELETE FROM recaps WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  },
  async community() {
    const d = await db();
    const [t] = await d.sql`SELECT (SELECT COUNT(*)::int FROM recaps) AS years,
      (SELECT COUNT(*)::int FROM moments) AS moments,
      (SELECT COUNT(*)::int FROM moments WHERE highlight) AS highlights`;
    const cats = await d.sql`SELECT category, COUNT(*)::int AS n FROM moments GROUP BY category
      ORDER BY COUNT(*) DESC, category LIMIT 2`;
    const mons = await d.sql`SELECT month, COUNT(*)::int AS n FROM moments GROUP BY month
      ORDER BY COUNT(*) DESC, month LIMIT 2`;
    const winner = (rows) => rows.length && (rows.length === 1 || rows[0].n > rows[1].n) ? rows[0] : null;
    const cat = winner(cats), mon = winner(mons);
    // Distributions power the wall ring. Kept in their own try/catch so a
    // failure here can never take the totals (or the wall) down with it.
    let by_month = Array(12).fill(0), by_category = {};
    try {
      for (const r of await d.sql`SELECT month, COUNT(*)::int AS n FROM moments GROUP BY month`)
        if (r.month >= 1 && r.month <= 12) by_month[r.month - 1] = r.n;
      for (const r of await d.sql`SELECT category, COUNT(*)::int AS n FROM moments GROUP BY category`)
        by_category[r.category] = r.n;
    } catch (e) { console.error("community distributions", e); }
    return { ...t, top_category: cat?.category ?? null, busiest_month: mon?.month ?? null, by_month, by_category };
  },
};

export const store = useNetlifyDb ? pgStore : memStore;
export const storageMode = useNetlifyDb ? "netlify-database" : "local-memory";

// --- validation -------------------------------------------------------------
const CATEGORIES = ["Work", "Build", "Learn", "Health", "Family", "Money", "Travel", "Life"];
const clean = (v, max) => String(v ?? "").trim().slice(0, max);

export function validateRecap(body) {
  const name = clean(body?.name, 60);
  if (!name) return { error: "Your name is required." };
  const raw = Array.isArray(body?.moments) ? body.moments : [];
  if (raw.length < 1) return { error: "Add at least one moment from your 2026." };
  if (raw.length > 40) return { error: "Keep it to 40 moments or fewer." };
  const moments = [];
  for (const m of raw) {
    const title = clean(m?.title, 120);
    const month = Number(m?.month);
    if (!title) return { error: "Every moment needs a title." };
    if (!Number.isInteger(month) || month < 1 || month > 12) return { error: "Every moment needs a month (1-12)." };
    const metricValue = m?.metric_value === "" || m?.metric_value == null ? null : Number(m.metric_value);
    if (metricValue !== null && !Number.isFinite(metricValue)) return { error: "Metric values must be numbers." };
    moments.push({
      title,
      category: CATEGORIES.includes(m?.category) ? m.category : "Life",
      month,
      metric_label: clean(m?.metric_label, 40),
      metric_value: metricValue,
      note: clean(m?.note, 280),
      highlight: Boolean(m?.highlight),
    });
  }
  return {
    value: {
      name,
      handle: clean(body?.handle, 40).replace(/^@/, ""),
      headline: clean(body?.headline, 120),
      moments,
    },
  };
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
