import { getStore } from "@netlify/blobs";

const store = getStore({ name: "oko-trade", consistency: "strong" });

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function readPrefix(prefix) {
  const { blobs } = await store.list({ prefix });
  const rows = await Promise.all(blobs.map(async ({ key }) => store.get(key, { type: "json", consistency: "strong" })));
  return rows.filter(Boolean).sort((a, b) => Number(b.date || 0) - Number(a.date || 0));
}

export default async (request) => {
  let stage = "request";
  try {
    if (request.method === "GET") {
      const [listings, pending] = await Promise.all([
        readPrefix("listings/"),
        readPrefix("pending/")
      ]);
      return json({ listings, pending });
    }

    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

    stage = "parse-body";
    const body = await request.json();

    if (body.action === "submit") {
      const source = body.post || {};
      const item = String(source.item || "").trim().slice(0, 70);
      const itemId = String(source.itemId || "").trim().toLowerCase().slice(0, 100);
      if (itemId && !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(itemId)) {
        return json({ error: "アイテムIDは minecraft:diamond の形式で入力してください。" }, 400);
      }
      const author = String(source.author || "").trim().slice(0, 32);
      const price = Number(source.price);
      if (!item || !author || !Number.isFinite(price) || price < 0) {
        return json({ error: "入力内容を確認してください。" }, 400);
      }
      const id = crypto.randomUUID();
      const post = {
        id,
        item,
        itemId,
        price,
        kind: ["プレイヤー間取引", "ショップ価格", "市場平均"].includes(source.kind) ? source.kind : "プレイヤー間取引",
        quantity: String(source.quantity || "").slice(0, 60),
        stock: source.stock === "" || source.stock === undefined || source.stock === null ? null : Math.max(0, Math.floor(Number(source.stock))),
        author,
        shop: String(source.shop || "").slice(0, 50),
        note: String(source.note || "").slice(0, 300),
        date: Date.now(),
        likes: 0
      };
      stage = "save-pending";
      await store.setJSON("pending/" + id, post);
      return json({ ok: true, post }, 201);
    }

    if (body.action === "like") {
      const id = String(body.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "投稿IDが不正です。" }, 400);
      const key = "listings/" + id;
      const post = await store.get(key, { type: "json", consistency: "strong" });
      if (!post) return json({ error: "価格登録が見つかりません。" }, 404);
      post.likes = Math.max(0, Number(post.likes) || 0) + 1;
      await store.setJSON(key, post);
      return json({ ok: true, likes: post.likes });
    }

    const password = process.env.OKO_ADMIN_PASSWORD;
    if (!password) return json({ error: "管理者パスワードがNetlifyに設定されていません。" }, 503);
    if (typeof body.password !== "string" || body.password !== password) {
      return json({ error: "管理者パスワードが違います。" }, 401);
    }

    if (body.action === "approve") {
      const key = "pending/" + String(body.id || "");
      const post = await store.get(key, { type: "json", consistency: "strong" });
      if (!post) return json({ error: "投稿が見つかりません。" }, 404);
      await store.setJSON("listings/" + post.id, post);
      await store.delete(key);
      return json({ ok: true });
    }

    if (body.action === "reject") {
      const key = "pending/" + String(body.id || "");
      const post = await store.get(key, { type: "json", consistency: "strong" });
      if (!post) return json({ error: "投稿が見つかりません。" }, 404);
      await store.delete(key);
      return json({ ok: true });
    }

    if (body.action === "delete") {
      const id = String(body.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "削除対象のIDが不正です。" }, 400);
      const key = "listings/" + id;
      const post = await store.get(key, { type: "json", consistency: "strong" });
      if (!post) return json({ error: "登録が見つかりません。" }, 404);
      await store.delete(key);
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("OKO TRADE API error at", stage, error);
    return json({ error: "サーバー側でエラーが発生しました。（確認コード: " + stage + "）" }, 500);
  }
};