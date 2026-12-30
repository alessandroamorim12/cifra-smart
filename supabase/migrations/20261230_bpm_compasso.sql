-- Andamento padrão da música (BPM e compasso) para o metrônomo.
-- Aplicada no Supabase em 30/12/2026 com os nomes cifra_smart_bpm_compasso e cifra_smart_sugestao_bpm:
--   cs_musicas ganhou bpm (30 a 240) e compasso (2/4, 3/4, 4/4, 6/8), os dois opcionais;
--   cs_ev_musicas registra a mudança como "andamento" (antes/depois) no Registro de eventos;
--   cs_resolver_sugestao aplica bpm e compasso quando vêm na sugestão.
alter table public.cs_musicas add column if not exists bpm smallint;
alter table public.cs_musicas add column if not exists compasso text;
alter table public.cs_musicas add constraint cs_musicas_bpm check (bpm is null or bpm between 30 and 240);
alter table public.cs_musicas add constraint cs_musicas_compasso check (compasso is null or compasso in ('2/4','3/4','4/4','6/8'));
