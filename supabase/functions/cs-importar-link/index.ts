// Cifra Smart: busca uma cifra do Cifra Club pelo link e devolve título, artista, compositor, tom e texto.
// Só atende usuários com cadastro ativo (checado via cs_aprovado).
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
    .replace(/[​‌‍﻿]/g, "");
  text = decode(text).replace(/\r/g, "").replace(/\t/g, "        ");
  text = text.split("\n").map((l) => l.replace(/\s+$/, ""))
    .filter((l) => !/^\s*[A-Ga-g][#b]?\|.*$/.test(l) && !/^\s*\[Tab\b/i.test(l) && !/^\s*Parte \d+ de \d+\s*$/i.test(l))
    .join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");

  let titulo = "", artista = "", compositor = "";
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]);
      const list = Array.isArray(d) ? d : [d];
      for (const x of list) {
        const types = ([] as string[]).concat(x["@type"] || []);
        if (types.includes("MusicComposition")) {
          if (x.name && !titulo) titulo = x.name;
          if (x.composer && !compositor) {
            const names = ([] as any[]).concat(x.composer).map((c) => (typeof c === "string" ? c : c && c.name) || "").map((n: string) => decode(n).trim()).filter(Boolean);
            compositor = [...new Set(names)].join(", ");
          }
        }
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
  const tomM = html.match(/<span>\s*Tom(?:<!-- -->)?\s*:\s*<\/span>\s*<button[^>]*>([^<]+)/i)
    || html.match(/id="cifra_tom"[^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/i);
  const tom = tomM ? decode(tomM[1]).trim() : "";
  // com capotraste o Cifra Club mostra o tom que soa e, entre parênteses, a forma dos acordes escritos
  const formaM = html.match(/\(com forma de\s*(?:<!--\s*-->)?\s*([A-G][#b]?m?)\s*\)/i) || html.match(/forma dos acordes no tom de\s*([A-G][#b]?m?)/i);
  const forma = formaM ? formaM[1] : "";
  const ytM = html.match(/youtubeID\\?"\s*:\s*\\?"([A-Za-z0-9_-]{11})/);
  const video = ytM ? ytM[1] : "";
  const capoV = html.match(/>Capotraste<\/p>[\s\S]{0,600}?<p[^>]*>([^<]+)<\/p>/i);
  const capoM = capoV && capoV[1].match(/(\d{1,2})/);
  return { titulo, artista, compositor, tom, forma, capo: capoM ? +capoM[1] : 0, video, texto: text };
}

/* página sem cifra (lista, repertório, artista): devolve os links de músicas na ordem em que aparecem */
const NAO_MUSICA = /^(?:musico|cursos|top|estilos|generos|letras|blog|aulas|academy|afinador|metronomo|dicionario|loja|app|apps|contato|enviar|ajuda|termos|privacidade|login|cadastro|assine|pro|videos|novidades|busca|search|campanhas|tv|podcast|letra|explorar|instrumentos|repertorios|playlists|favoritos|perfil|configuracoes)$/i;
function listLinks(html: string, base: URL) {
  const out: { titulo: string; url: string }[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*href="([^"#?]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    let u: URL;
    try { u = new URL(decode(m[1]), base); } catch { continue; }
    if (!HOSTS.test(u.hostname)) continue;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length !== 2 || NAO_MUSICA.test(parts[0]) || /\.(html?|php)$/i.test(parts[1])) continue;
    const key = parts.join("/").toLowerCase();
    if (seen.has(key)) continue;
    const titulo = decode(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()
      .replace(/^\d{1,3}\s+/, "").replace(/\(\s*cifra verificada\s*\)/i, "")
      .replace(/\s+[\d.]+\s+[A-G][#b]?m?\s+Op[çc][õo]es.*$/i, "").replace(/\s+Op[çc][õo]es\s*$/i, "").replace(/\s+/g, " ").trim();
    if (!titulo || titulo.length > 140) continue;
    seen.add(key);
    out.push({ titulo, url: "https://www.cifraclub.com.br/" + parts.join("/") + "/" });
    if (out.length >= 150) break;
  }
  return out;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    if (!/^Bearer\s+\S+/.test(auth)) return json({ erro: "Entre no Cifra Smart para importar por link." }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: pode, error: e1 } = await sb.rpc("cs_aprovado");
    if (e1 || !pode) return json({ erro: "Só pessoas com cadastro ativo podem importar por link." }, 403);

    const { url } = await req.json().catch(() => ({ url: "" }));
    let u: URL;
    try { u = new URL(String(url || "").trim()); } catch { return json({ erro: "Link inválido." }, 400); }
    if (!/^https?:$/.test(u.protocol) || !HOSTS.test(u.hostname)) {
      return json({ erro: "Este link não é de um site de cifras que o app consegue ler. Envie o arquivo da cifra ou cole o link de outra página." }, 400);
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
      if (!/^https?:$/.test(u.protocol) || !HOSTS.test(u.hostname)) return json({ erro: "O link levou para outro site, que o app não consegue ler." }, 400);
    }
    if (!r || !r.ok) return json({ erro: "O site da cifra respondeu com erro " + (r ? r.status : "?") + ". Tente de novo em alguns minutos." }, 502);
    const fim = u;
    const html = await r.text();
    const out = parse(html);
    if (!out || !out.texto.trim()) {
      const lista = listLinks(html, fim);
      if (lista.length) return json({ lista, fonte: fim.toString() });
      return json({ erro: "Não encontrei cifra nem lista de músicas nesta página." }, 422);
    }
    return json({ ...out, fonte: fim.toString() });
  } catch (e) {
    return json({ erro: "Falha ao importar: " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
