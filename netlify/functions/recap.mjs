import { json, sha256, storageMode, store } from "../../lib/store.mjs";

// GET    /api/recaps/:slug — one shareable recap, read back from the database
// DELETE /api/recaps/:slug — owner only (x-edit-token header from creation)
export default async (req, context) => {
  try {
    const slug = context?.params?.slug ?? new URL(req.url).pathname.split("/").pop();
    if (req.method === "GET") {
      const recap = await store.get(slug);
      if (!recap) return json({ error: "No recap lives at this link." }, 404);
      const { edit_token_hash, ...publicRecap } = recap;
      let community = null;
      try { community = await store.community(); } catch (e) { console.error("community aggregate", e); }
      return json({ storage: storageMode, recap: publicRecap, community });
    }
    if (req.method === "DELETE") {
      const recap = await store.get(slug);
      if (!recap) return json({ error: "No recap lives at this link." }, 404);
      const token = req.headers.get("x-edit-token") ?? "";
      if (!token || sha256(token) !== recap.edit_token_hash) {
        return json({ error: "Only the browser that created this recap can delete it." }, 403);
      }
      await store.remove(slug);
      return json({ ok: true });
    }
    return json({ error: "Method not allowed." }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: "Storage is unavailable right now." }, 503);
  }
};

export const config = { path: "/api/recaps/:slug" };
