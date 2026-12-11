import { json, newSlug, newToken, sha256, storageMode, store, validateRecap } from "../../lib/store.mjs";

// POST /api/recaps  — save a year-in-review to Netlify Database
// GET  /api/recaps  — most recent public recaps (the "wall")
export default async (req) => {
  try {
    if (req.method === "GET") {
      let community = null;
      try { community = await store.community(); } catch (e) { console.error("community aggregate", e); }
      return json({ storage: storageMode, recaps: await store.recent(12), community });
    }
    if (req.method === "POST") {
      let body;
      try { body = await req.json(); } catch { return json({ error: "Send JSON." }, 400); }
      const { value, error } = validateRecap(body);
      if (error) return json({ error }, 422);

      const editToken = newToken();
      let recap = null;
      for (let attempt = 0; attempt < 5 && !recap; attempt++) {
        const candidate = {
          id: newSlug(),
          ...value,
          edit_token_hash: sha256(editToken),
          created_at: new Date().toISOString(),
        };
        try { recap = await store.create(candidate); }
        catch (e) { if (!/duplicate|unique/i.test(String(e?.message))) throw e; }
      }
      if (!recap) return json({ error: "Could not allocate a link. Try again." }, 500);
      const { edit_token_hash, ...publicRecap } = recap;
      return json({ storage: storageMode, recap: publicRecap, edit_token: editToken, url: `/r/${recap.id}` }, 201);
    }
    return json({ error: "Method not allowed." }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: "Storage is unavailable right now. Your draft is still in this browser." }, 503);
  }
};

export const config = { path: "/api/recaps" };
