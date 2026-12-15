// Cifra Smart: busca o compositor das músicas no Cifra Club (dados estruturados "composer" da página).
// Só administradores. Cada chamada verifica algumas músicas sem compositor e grava o que encontrou.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const BASE = "https://www.cifraclub.com.br/";

const norm = (s: string) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const slug = (s: string) => norm(s).replace(/['’`´]/g, "").replace(/&/g, "e").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const cmp = (s: string) => norm(s).replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
function decode(s: string) {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
export function composer(html: string): string {
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]);
      for (const x of (Array.isArray(d) ? d : [d])) {
        const t = ([] as string[]).concat(x["@type"] || []);
        if (t.includes("MusicComposition") && x.composer) {
          const names = ([] as any[]).concat(x.composer).map((c) => (typeof c === "string" ? c : c && c.name) || "").map((n: string) => decode(n).trim()).filter(Boolean);
          if (names.length) return [...new Set(names)].join(", ");
        }
      }
    } catch (_) { /* bloco inválido */ }
  }
  return "";
}
function artistSlugs(a: string): string[] {
  const out: string[] = [];
  const add = (s: string) => { const k = slug(s); if (k && !out.includes(k)) out.push(k); };
  const raw = (a || "").trim();
  if (!raw || /^[A-G][#b]?m?\d*\s/.test(raw) || /^(sugest|compositor|desconhecido|dom[ií]nio p)/i.test(raw)) { add("catolicas"); return out; }
  if (/^cat[oó]lic/i.test(raw) || /^m[uú]sicas (cat|lit)/i.test(raw)) add("catolicas");
  const first = raw.split(/\s+(?:part\.?|feat\.?|ft\.?|com)\s+|\s*[–\-\/,]\s+/i)[0].trim();
  for (const s of [raw, first]) {
    add(s);
    add(s.replace(/^Pe\.?\s+/i, "Padre ").replace(/^Marcelo Rossi$/i, "Padre Marcelo Rossi"));
    add(s.replace(/^(Comunidade Cat[oó]lica|Comunidade|Minist[eé]rio( de)?|Grupo|Banda)\s+/i, ""));
  }
  if (/colo de deus/i.test(raw)) add("colo-de-deus");
  if (/shalom/i.test(raw)) add("comunidade-catolica-shalom");
  return out.slice(0, 4);
}
function titleSlugs(t: string): string[] {
  const o: string[] = [];
  for (const s of [t, t.replace(/\(.*?\)/g, " "), t.split(/\s[–-]\s/)[0]]) { const k = slug(s); if (k && !o.includes(k)) o.push(k); }
  return o;
}
async function get(url: string): Promise<{ ok: boolean; html: string; url: string }> {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (CifraSmart compositores)", "Accept-Language": "pt-BR,pt;q=0.9" }, redirect: "follow" });
  const html = r.ok ? await r.text() : "";
  return { ok: r.ok && /MusicComposition|<pre/i.test(html), html, url: r.url || url };
}
const artistCache = new Map<string, { titulo: string; url: string }[]>();
async function artistSongs(a: string) {
  if (artistCache.has(a)) return artistCache.get(a)!;
  let list: { titulo: string; url: string }[] = [];
  try {
    const r = await fetch(BASE + a + "/", { headers: { "User-Agent": "Mozilla/5.0 (CifraSmart compositores)" } });
    if (r.ok) {
      const html = await r.text();
      for (const m of html.matchAll(/<a\b[^>]*href="\/([a-z0-9-]+)\/([a-z0-9-]+)\/"[^>]*>([\s\S]*?)<\/a>/gi)) {
        if (m[1] !== a) continue;
        const titulo = decode(m[3].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
        if (titulo) list.push({ titulo, url: BASE + m[1] + "/" + m[2] + "/" });
      }
    }
  } catch (_) { /* sem página do artista */ }
  artistCache.set(a, list);
  return list;
}
async function find(m: { titulo: string; artista: string; origem: string | null }) {
  const tries: string[] = [];
  if (m.origem && /cifraclub\.com\.br\/[^/]+\/[^/]+/.test(m.origem)) tries.push(m.origem.replace(/^http:/, "https:"));
  const as = artistSlugs(m.artista), ts = titleSlugs(m.titulo);
  for (const a of as) for (const t of ts) tries.push(BASE + a + "/" + t + "/");
  const seen = new Set<string>();
  for (const u of tries.slice(0, 6)) {
    if (seen.has(u)) continue; seen.add(u);
    const r = await get(u);
    if (r.ok) return { url: r.url, compositor: composer(r.html) };
  }
  const want = cmp(m.titulo);
  for (const a of as.slice(0, 2)) {
    const hit = (await artistSongs(a)).find((x) => cmp(x.titulo) === want) || (await artistSongs(a)).find((x) => cmp(x.titulo).startsWith(want) && want.length > 5);
    if (hit) { const r = await get(hit.url); if (r.ok) return { url: r.url, compositor: composer(r.html) }; }
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    if (!/^Bearer\s+\S+/.test(auth)) return json({ erro: "Entre no Cifra Smart." }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: adm } = await sb.rpc("cs_admin");
    if (!adm) return json({ erro: "Só administradores podem buscar compositores." }, 403);
    const body = await req.json().catch(() => ({}));
    const lote = Math.min(Math.max(+body.lote || 6, 1), 10);
    let q = sb.from("cs_musicas").select("id,titulo,artista,origem").eq("excluido", false).eq("compositor", "").order("titulo").limit(lote);
    q = body.refazer ? q.lt("compositor_busca", new Date(Date.now() - 60_000).toISOString()) : q.is("compositor_busca", null);
    const { data: musicas, error } = await q;
    if (error) return json({ erro: error.message }, 500);
    const itens: { id: string; titulo: string; compositor: string; fonte: string }[] = [];
    for (const m of musicas || []) {
      let r = null;
      try { r = await find(m as any); } catch (_) { r = null; }
      itens.push({ id: m.id, titulo: m.titulo, compositor: r ? r.compositor : "", fonte: r ? r.url : "" });
      await new Promise((ok) => setTimeout(ok, 250));
    }
    if (itens.length) {
      const { error: e2 } = await sb.rpc("cs_gravar_compositores", { p_itens: itens });
      if (e2) return json({ erro: e2.message }, 500);
    }
    let rq = sb.from("cs_musicas").select("id", { count: "exact", head: true }).eq("excluido", false).eq("compositor", "");
    rq = body.refazer ? rq.lt("compositor_busca", new Date(Date.now() - 60_000).toISOString()) : rq.is("compositor_busca", null);
    const { count } = await rq;
    return json({ itens, restantes: count ?? 0 });
  } catch (e) {
    return json({ erro: "Falha: " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
