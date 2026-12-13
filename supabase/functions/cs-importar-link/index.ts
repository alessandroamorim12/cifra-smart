// Cifra Smart: busca uma cifra do Cifra Club pelo link e devolve título, artista, tom e texto.
// Só atende usuários aprovados com papel de editor ou administrador.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });

const HOSTS = /(^|\.)cifraclub\.com\.br$/i;

function decode(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}

function parse(html: string) {
  const pre = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  if (!pre) return null;
  let text = pre[1]
    .replace(/<span[^>]*class="[^"]*tablatura[^"]*"[^>]*>[\s\S]*?<\/span>/gi, "")
    .replace(/<\/div>\s*<div[^>]*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/[\u200b\u200c\u200d\ufeff]/g, "");
  text = decode(text).replace(/\r/g, "").replace(/\t/g, "        ");
  text = text.split("\n").map((l) => l.replace(/\s+$/, ""))
    .filter((l) => !/^\s*[A-Ga-g][#b]?\|.*$/.test(l) && !/^\s*\[Tab\b/i.test(l) && !/^\s*Parte \d+ de \d+\s*$/i.test(l))
    .join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");

  let titulo = "", artista = "";
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]);
      const list = Array.isArray(d) ? d : [d];
      for (const x of list) {
        const types = ([] as string[]).concat(x["@type"] || []);
        if (types.includes("MusicComposition") && x.name && !titulo) titulo = x.name;
        if (x.byArtist && x.byArtist.name && !artista) artista = x.byArtist.name;
      }
    } catch (_) { /* ignora bloco inválido */ }
  }
  if (!titulo) {
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1) titulo = decode(h1[1].replace(/<[^>]+>/g, "")).trim();
  }
  if (!artista) {
    const t = html.match(/<title>([^<]*)<\/title>/i);
    if (t) { const p = decode(t[1]).split(" - "); if (p.length >= 3) artista = p[1].trim(); }
  }
  const tomM = html.match(/<span>\s*Tom(?:<!-- -->)?\s*:\s*<\/span>\s*<button[^>]*>([^<]+)<\/button>/i)
    || html.match(/id="cifra_tom"[^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/i);
  const tom = tomM ? decode(tomM[1]).trim() : "";
  const capoV = html.match(/>Capotraste<\/p>[\s\S]{0,600}?<p[^>]*>([^<]+)<\/p>/i);
  const capoM = capoV && capoV[1].match(/(\d{1,2})/);
  return { titulo, artista, tom, capo: capoM ? +capoM[1] : 0, texto: text };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: pode, error: e1 } = await sb.rpc("cs_pode_editar");
    if (e1 || !pode) return json({ erro: "Só editores aprovados podem importar por link." }, 403);

    const { url } = await req.json().catch(() => ({ url: "" }));
    let u: URL;
    try { u = new URL(String(url || "").trim()); } catch { return json({ erro: "Link inválido." }, 400); }
    if (!/^https?:$/.test(u.protocol) || !HOSTS.test(u.hostname)) {
      return json({ erro: "Por enquanto só links do Cifra Club (cifraclub.com.br)." }, 400);
    }
    u.hash = "";
    let r: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      r = await fetch(u.toString(), {
        headers: { "User-Agent": "Mozilla/5.0 (CifraSmart importador)", "Accept-Language": "pt-BR,pt;q=0.9" },
        redirect: "manual",
      });
      const loc = r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
      if (!loc) break;
      u = new URL(loc, u);
      if (!/^https?:$/.test(u.protocol) || !HOSTS.test(u.hostname)) return json({ erro: "O link levou para fora do Cifra Club." }, 400);
    }
    if (!r || !r.ok) return json({ erro: "O Cifra Club respondeu com erro " + (r ? r.status : "?") + "." }, 502);
    const fim = u;
    const html = await r.text();
    const out = parse(html);
    if (!out || !out.texto.trim()) return json({ erro: "Não encontrei a cifra nesta página. Abra a página da música (não a do artista)." }, 422);
    return json({ ...out, fonte: fim.toString() });
  } catch (e) {
    return json({ erro: "Falha ao importar: " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
