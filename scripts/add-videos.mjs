// One-time bulk add of portfolio videos, doing exactly what the Telegram bot's "Add Video" does:
// reads each link, asks YouTube/TikTok for the title and cover, saves TikTok covers in the
// video-covers bucket, and adds the video to the website.
//
//   export SUPABASE_URL="https://<project-ref>.supabase.co"
//   read -s -p "Service role key: " SUPABASE_SERVICE_ROLE_KEY; export SUPABASE_SERVICE_ROLE_KEY
//   node scripts/add-videos.mjs --dry     # check only, writes nothing
//   node scripts/add-videos.mjs           # add them
//
// The service role key is a full-access secret: never commit it or put it in a file.
// Videos already on the site are skipped, so running it twice is safe.
import { readFileSync } from "node:fs";
import { parseVideoLink } from "../supabase/functions/_shared/video-links.js";

const ADMIN_ID = 741217385; // recorded in the audit log as the person who added them
const BUCKET = "video-covers";
const MAX_COVER = 2 * 1024 * 1024;
const TIKTOK_IMG = /^https:\/\/[a-z0-9.-]+\.(tiktokcdn(-us|-eu)?\.com|tiktokv\.(com|us|eu)|byteimg\.com|ibyteimg\.com)\//i;
const DRY = process.argv.includes("--dry");

const base = (process.env.SUPABASE_URL ?? "").replace(/\/+$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base) || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first (see the top of this file).");
  process.exit(1);
}
// Old-style keys are JWTs (start with "eyJ") and go in both headers. New-style keys (sb_secret_...) are not
// JWTs and go in the apikey header only.
const auth = key.startsWith("eyJ") ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key };

const imageType = (b) =>
  b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? { mime: "image/jpeg", ext: "jpg" }
  : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? { mime: "image/png", ext: "png" }
  : b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" ? { mime: "image/webp", ext: "webp" }
  : null;

async function uploadCover(bytes) {
  const type = imageType(bytes);
  if (!type) return { error: "not a JPG, PNG or WebP picture" };
  if (bytes.length > MAX_COVER) return { error: "picture is over 2 MB" };
  if (DRY) return { url: "(cover would be saved)" };
  const path = `${crypto.randomUUID()}.${type.ext}`;
  const up = await fetch(`${base}/storage/v1/object/${BUCKET}/${path}`, {
    method: "POST", headers: { ...auth, "Content-Type": type.mime }, body: bytes,
  });
  return up.ok ? { url: `${base}/storage/v1/object/public/${BUCKET}/${path}` } : { error: `storage said ${up.status}` };
}

async function saveCover(url) {
  if (!TIKTOK_IMG.test(url ?? "")) return { error: `unexpected cover host (${String(url).slice(0, 60)})` };
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { error: `cover download gave HTTP ${res.status}` };
    return await uploadCover(new Uint8Array(await res.arrayBuffer()));
  } catch (e) {
    return { error: `cover download failed (${e.cause?.code ?? e.name})` };
  }
}

async function meta(link) {
  if (link.provider !== "youtube" && link.provider !== "tiktok") return {};
  const watch = link.provider === "youtube" ? `https://www.youtube.com/watch?v=${link.id}` : link.sourceUrl;
  const endpoint = link.provider === "youtube"
    ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`
    : `https://www.tiktok.com/oembed?url=${encodeURIComponent(watch)}`;
  try {
    let res;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        res = await fetch(endpoint, { signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0" } });
        if (res.status < 500 && res.status !== 429) break;
      } catch (e) {
        if (attempt) throw e;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    if (res.status === 404 || res.status === 400) return { missing: true };
    if (res.status === 401 || res.status === 403) return { blocked: true };
    if (!res.ok) return { note: `${link.provider} did not answer (HTTP ${res.status})` };
    const j = await res.json();
    const out = {
      title: typeof j.title === "string" ? j.title : "",
      portrait: Number(j.height ?? j.thumbnail_height) > Number(j.width ?? j.thumbnail_width),
    };
    if (link.provider === "tiktok") {
      const c = await saveCover(j.thumbnail_url);
      out.thumb = c.url ?? null;
      if (c.error) out.note = c.error;
      const a = typeof j.author_url === "string" ? j.author_url.match(/^https:\/\/www\.tiktok\.com\/(@[A-Za-z0-9._-]{1,40})$/) : null;
      if (a) out.sourceUrl = `https://www.tiktok.com/${a[1]}/video/${link.id}`;
    }
    return out;
  } catch (e) {
    return { note: `${link.provider} could not be reached (${e.cause?.code ?? e.name})` };
  }
}

// Captions are full of hashtags; keep the readable part.
const cleanTitle = (t) => t.replace(/#[^\s#]+/g, "").replace(/\s+/g, " ").trim().slice(0, 150);

const list = JSON.parse(readFileSync(new URL("./videos.json", import.meta.url), "utf8"));
let added = 0, skipped = 0, failed = 0, updated = 0;

// Added bottom-to-top so the first entry ends up first on the site (newest first).
for (const item of [...list].reverse()) {
  const link = parseVideoLink(item.url);
  if (!link?.id) { console.log(`SKIP    not a usable link: ${item.url}`); failed++; continue; }

  const q = `${base}/rest/v1/portfolio_videos?provider=eq.${link.provider}&video_id=eq.${encodeURIComponent(link.id)}&select=id,category,studio`;
  let exists;
  try {
    const r = await fetch(q, { headers: auth });
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "the service role key was rejected" : `Supabase answered ${r.status}`);
    exists = await r.json();
  } catch (e) {
    console.error(`\nStopped: could not check the database (${e.cause?.code ?? e.message}). Check SUPABASE_URL, the key and your internet.`);
    process.exit(1);
  }
  if (exists.length) {
    const cur = exists[0];
    if (cur.category === item.category && (cur.studio ?? null) === (item.studio ?? null)) {
      console.log(`EXISTS  ${item.studio}: already on the site`); skipped++; continue;
    }
    const what = `${cur.studio ?? "no studio"} / ${cur.category}  ->  ${item.studio ?? "no studio"} / ${item.category}`;
    if (DRY) { console.log(`UPDATE  would change ${what}`); updated++; continue; }
    const r = await fetch(`${base}/rest/v1/portfolio_videos?id=eq.${cur.id}`, {
      method: "PATCH", headers: { ...auth, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ category: item.category, studio: item.studio ?? null }),
    });
    if (r.ok) { console.log(`UPDATED ${what}`); updated++; } else { console.log(`FAILED  could not update ${item.studio} (${r.status})`); failed++; }
    continue;
  }

  const m = await meta(link);
  if (m.missing || m.blocked) {
    console.log(`FAILED  ${item.studio}: ${m.missing ? "video not found or private" : "embedding is switched off"} (${item.url})`);
    failed++; continue;
  }
  if (item.cover) {
    try {
      const c = await uploadCover(new Uint8Array(readFileSync(new URL(item.cover, import.meta.url))));
      if (c.url) { m.thumb = c.url; m.note = undefined; } else m.note = `cover file: ${c.error}`;
    } catch {
      m.note = `cover file not found: scripts/${item.cover}`;
    }
  }
  const title = item.title || cleanTitle(m.title ?? "") || `${item.studio} video`;
  const row = {
    p_provider: link.provider,
    p_video_id: link.id,
    p_title: title,
    p_studio: item.studio ?? null,
    p_category: item.category,
    p_thumbnail: link.provider === "youtube" ? `https://i.ytimg.com/vi/${link.id}/maxresdefault.jpg` : m.thumb ?? null,
    p_orientation: link.portrait || m.portrait ? "portrait" : "landscape",
    p_source_url: m.sourceUrl ?? link.sourceUrl ?? null,
    p_admin: ADMIN_ID,
  };
  const cover = (row.p_thumbnail ? "cover ok" : "NO COVER") + (m.note ? ` [${m.note}]` : "");
  if (DRY) { console.log(`DRY     ${item.studio} | ${row.p_category} | ${row.p_orientation} | ${cover} | "${title}"`); added++; continue; }

  const res = await fetch(`${base}/rest/v1/rpc/add_video`, {
    method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(row),
  });
  const out = await res.json().catch(() => null);
  if (res.ok && out === "ok") { console.log(`ADDED   ${item.studio} | ${row.p_category} | ${cover} | "${title}"`); added++; }
  else if (out === "duplicate") { console.log(`EXISTS  ${item.studio}`); skipped++; }
  else { console.log(`FAILED  ${item.studio}: ${res.status} ${JSON.stringify(out)}`); failed++; }
  await new Promise((r) => setTimeout(r, 400));
}
console.log(`\n${DRY ? "Checked" : "Done"}: ${added} ${DRY ? "ready" : "added"}, ${updated} ${DRY ? "to update" : "updated"}, ${skipped} already correct, ${failed} failed.`);
process.exit(failed ? 1 : 0);
