// Cifra Smart: encontra um vídeo do YouTube para a música (1º a página do Cifra Club, depois a busca do YouTube).
// Com conta: uma música por vez (só preenche onde ainda não há vídeo). Administradores: em lotes, para o acervo.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const UA = { "User-Agent": "Mozilla/5.0 (CifraSmart midia)", "Accept-Language": "pt-BR,pt;q=0.9" };
const ID = /^[A-Za-z0-9_-]{11}$/;

async function fromCifraClub(url: string): Promise<string> {
  if (!/^https:\/\/(www\.)?cifraclub\.com\.br\/[^/]+\/[^/]+/.test(url || "")) return "";
  try {
    const r = await fetch(url, { headers: UA });
    if (!r.ok) return "";
    const h = await r.text();
    const m = h.match(/youtubeID\\?"\s*:\s*\\?"([A-Za-z0-9_-]{11})/) || h.match(/youtube\.com\/embed\/([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  } catch (_) { return ""; }
}
async function fromYouTube(q: string): Promise<string> {
  try {
    const r = await fetch("https://www.youtube.com/results?hl=pt-BR&gl=BR&search_query=" + encodeURIComponent(q), { headers: UA });
    if (!r.ok) return "";
    const h = await r.text();
    const m = h.match(/"videoRenderer"\s*:\s*\{\s*"videoId"\s*:\s*"([A-Za-z0-9_-]{11})"/) || h.match(/"videoId"\s*:\s*"([A-Za-z0-9_-]{11})"/);
    return m ? m[1] : "";
  } catch (_) { return ""; }
}
const generic = /^(cat[oó]lic|m[uú]sicas|corinhos|desconhecido|natal|advento|sugest|compositor|[A-G][#b]?m?\d*\s)/i;
async function find(m: { titulo: string; artista: string; origem: string | null; compositor_fonte: string | null }) {
  for (const u of [m.compositor_fonte, m.origem]) { const v = await fromCifraClub(u || ""); if (v) return { video: v, fonte: "cifraclub" }; }
  const art = generic.test(m.artista || "") ? "" : m.artista;
  const v = await fromYouTube([m.titulo, art, art ? "" : "música católica"].filter(Boolean).join(" "));
  return v ? { video: v, fonte: "youtube" } : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    if (!/^Bearer\s+\S+/.test(auth)) return json({ erro: "Entre no Cifra Smart." }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: ok } = await sb.rpc("cs_aprovado");
    if (!ok) return json({ erro: "Entre com sua conta para buscar vídeos." }, 403);
    const body = await req.json().catch(() => ({}));
    let musicas: any[] = [];
    if (body.id) {
      const { data } = await sb.from("cs_musicas").select("id,titulo,artista,origem,compositor_fonte,video").eq("id", String(body.id)).maybeSingle();
      if (!data) return json({ erro: "Música não encontrada." }, 404);
      if (data.video && !body.trocar) return json({ itens: [{ id: data.id, video: data.video }], restantes: 0 });
      musicas = [data];
    } else {
      const { data: adm } = await sb.rpc("cs_admin");
      if (!adm) return json({ erro: "Só administradores buscam vídeos para o acervo todo." }, 403);
      const lote = Math.min(Math.max(+body.lote || 8, 1), 12);
      const { data, error } = await sb.from("cs_musicas").select("id,titulo,artista,origem,compositor_fonte").eq("excluido", false).is("video", null).is("video_busca", null).order("titulo").limit(lote);
      if (error) return json({ erro: error.message }, 500);
      musicas = data || [];
    }
    const itens: { id: string; titulo: string; video: string; fonte: string; trocar?: boolean }[] = [];
    for (const m of musicas) {
      const r = await find(m);
      itens.push({ id: m.id, titulo: m.titulo, video: r ? r.video : "", fonte: r ? r.fonte : "", trocar: !!body.trocar });
      if (musicas.length > 1) await new Promise((k) => setTimeout(k, 300));
    }
    if (itens.length) {
      const { error: e2 } = await sb.rpc("cs_gravar_videos", { p_itens: itens });
      if (e2) return json({ erro: e2.message }, 500);
    }
    let restantes = 0;
    if (!body.id) {
      const { count } = await sb.from("cs_musicas").select("id", { count: "exact", head: true }).eq("excluido", false).is("video", null).is("video_busca", null);
      restantes = count ?? 0;
    }
    return json({ itens, restantes });
  } catch (e) {
    return json({ erro: "Falha: " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
