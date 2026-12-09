-- =====================================================================
--  Fotos e vídeos que já vêm com o site passam a aparecer no painel
--  (Site → Fotos e vídeos), para ver, reordenar, ocultar ou trocar.
--  Caminhos com "/" apontam para os arquivos do próprio site.
--  Só cadastra numa seção que ainda está vazia (não mexe no que existe).
-- =====================================================================

insert into public.site_midias (tipo, secao, arquivo_path, miniatura_path, legenda, ordem)
select v.tipo, v.secao, v.arquivo, v.mini, v.legenda, v.ordem
from (values
  ('imagem', 'galeria', '/img/frota/foto-1.webp', '/img/frota/foto-1-mini.webp', 'CG 160 Start vermelha', 1),
  ('video',  'galeria', '/video/frota/frota-1.mp4', '/img/frota/frota-1-capa.webp', 'CG 160 Start de perto', 2),
  ('imagem', 'galeria', '/img/frota/foto-2.webp', '/img/frota/foto-2-mini.webp', 'CG 160 Start preta', 3),
  ('video',  'galeria', '/video/frota/frota-2.mp4', '/img/frota/frota-2-capa.webp', 'CG 160 Start de frente', 4),
  ('imagem', 'galeria', '/img/frota/foto-3.webp', '/img/frota/foto-3-mini.webp', 'CG 160 Start preta de frente', 5),
  ('video',  'galeria', '/video/frota/frota-3.mp4', '/img/frota/frota-3-capa.webp', 'Motos 0 km na loja', 6),
  ('imagem', 'galeria', '/img/frota/foto-4.webp', '/img/frota/foto-4-mini.webp', 'CG 160 Start vermelha de frente', 7),
  ('video',  'galeria', '/video/frota/frota-4.mp4', '/img/frota/frota-4-capa.webp', 'Frota pronta para alugar', 8),
  ('imagem', 'galeria', '/img/frota/foto-5.webp', '/img/frota/foto-5-mini.webp', 'Pronta para rodar', 9),
  ('video',  'galeria', '/video/frota/frota-5.mp4', '/img/frota/frota-5-capa.webp', 'Detalhes da CG 160 Start', 10),
  ('imagem', 'clientes', '/img/cliente-cg160-2.webp', null, 'Cliente VIPLOC recebendo a Honda CG 160 Start vermelha na loja', 1),
  ('imagem', 'clientes', '/img/cliente-bros-2.webp', null, 'Cliente VIPLOC recebendo a Honda Bros vermelha na loja', 2),
  ('imagem', 'estrutura', '/img/fachada-loja-galeria.webp', null, 'Fachada', 1)
) as v(tipo, secao, arquivo, mini, legenda, ordem)
where not exists (select 1 from public.site_midias m where m.secao = v.secao);
