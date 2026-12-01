-- =====================================================================
--  05. Conteúdo do site, rotina diária, dashboard, busca, storage, permissões
-- =====================================================================

-- ---------------------------------------------------------------------
--  Site: configuração com rascunho/publicado e mídias
-- ---------------------------------------------------------------------
create table public.site_config (
  id smallint primary key default 1 check (id = 1),
  rascunho jsonb not null default '{}'::jsonb,
  publicado jsonb not null default '{}'::jsonb,
  publicado_em timestamptz,
  publicado_por uuid references public.profiles (id),
  atualizado_em timestamptz not null default now()
);
create trigger site_config_atualizado before update on public.site_config for each row execute function public.tocar_atualizado_em();
create trigger site_config_auditoria after update on public.site_config
  for each row execute function public.trg_auditoria('site', 'id');

-- Valores iniciais = o que o site já mostra hoje.
insert into public.site_config (id, rascunho, publicado, publicado_em) values (1,
  '{
    "intro_ativa": true,
    "hero": {"titulo": "Sua próxima moto está aqui.", "subtitulo": "Alugue sua moto por semana, tenha mais liberdade para trabalhar e conte com a praticidade que você precisa.", "imagem": "", "video": ""},
    "contatos": {"whatsapp": "5585992718458", "whatsapp_exibicao": "(85) 99271-8458", "instagram": "https://www.instagram.com/viplocoficial/", "instagram_usuario": "@viplocoficial", "email": "", "endereco": "Rua Oscar França, 3877", "cidade": "Fortaleza, CE", "mapa_link": ""},
    "horarios": ["Segunda a sexta, das 8h às 18h", "Sábado, das 8h às 13h"],
    "sobre_texto": "",
    "seo": {"titulo": "", "descricao": "", "imagem": ""},
    "vitrine_ativa": false
  }'::jsonb,
  '{}'::jsonb, null);
update public.site_config set publicado = rascunho, publicado_em = now() where id = 1;

create table public.site_midias (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('imagem', 'video')),
  secao text not null default 'galeria' check (secao in ('galeria', 'estrutura', 'clientes', 'hero')),
  arquivo_path text not null,
  miniatura_path text,
  legenda text not null default '',
  ordem integer not null default 0,
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index on public.site_midias (secao, ordem);
create trigger site_midias_auditoria after insert or update or delete on public.site_midias
  for each row execute function public.trg_auditoria('site', 'secao');

alter table public.site_config enable row level security;
alter table public.site_midias enable row level security;
create policy "site config ver" on public.site_config for select using (public.pode('site', 'ver'));
create policy "site config editar" on public.site_config for update using (public.pode('site', 'editar')) with check (public.pode('site', 'editar'));
create policy "site midias ver" on public.site_midias for select using (public.pode('site', 'ver'));
create policy "site midias criar" on public.site_midias for insert with check (public.pode('site', 'editar'));
create policy "site midias editar" on public.site_midias for update using (public.pode('site', 'editar')) with check (public.pode('site', 'editar'));
create policy "site midias excluir" on public.site_midias for delete using (public.pode('site', 'excluir'));

create or replace function public.site_publicar()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir('site', 'editar');
  update public.site_config set publicado = rascunho, publicado_em = now(), publicado_por = auth.uid() where id = 1;
  perform public.auditar('site_config', '1', 'site', '1', 'publicou', 'Conteúdo do site publicado');
end;
$$;

-- Tudo o que o site público precisa, numa chamada. Com p_preview = true e
-- permissão de site, devolve o rascunho (botão "Pré-visualizar").
create or replace function public.site_publico(p_preview boolean default false)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'config', case when p_preview and public.pode('site', 'ver') then sc.rascunho else sc.publicado end,
    'publicado_em', sc.publicado_em,
    'midias', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'tipo', m.tipo, 'secao', m.secao, 'arquivo', m.arquivo_path,
                                          'miniatura', m.miniatura_path, 'legenda', m.legenda) order by m.secao, m.ordem)
      from public.site_midias m where m.ativo
    ), '[]'::jsonb),
    'motos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', mo.id, 'marca', mo.marca, 'modelo', mo.modelo, 'cor', mo.cor, 'cilindrada', mo.cilindrada,
        'ano_modelo', mo.ano_modelo, 'titulo', mo.titulo_site, 'descricao', mo.descricao_site,
        'caracteristicas', mo.caracteristicas_site, 'fotos', mo.fotos, 'valor_semanal', mo.valor_semanal_site,
        'preco_venda', mo.preco_venda, 'status', mo.status, 'finalidade', mo.finalidade) order by mo.marca, mo.modelo, mo.cor)
      from public.motos mo
      where mo.exibir_no_site and mo.excluido_em is null and mo.status <> 'vendida'
    ), '[]'::jsonb)
  )
  from public.site_config sc where sc.id = 1;
$$;

-- ---------------------------------------------------------------------
--  Rotina diária (06h de Fortaleza): vencimentos, inadimplência e alertas
-- ---------------------------------------------------------------------
create or replace function public.rotina_diaria()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoje date := public.hoje();
  v_tol int := coalesce((select (financeiro ->> 'tolerancia_dias')::int from public.configuracoes where id = 1), 0);
  v_vencidas int;
  r record;
begin
  -- 1. Pendente → Vencida (vencimento + tolerância)
  update public.cobrancas set status = 'vencida'
  where status = 'pendente' and vencimento + v_tol < v_hoje;
  get diagnostics v_vencidas = row_count;

  -- 2. Status dos clientes (inadimplente / regularizado)
  for r in select distinct cliente_id from public.cobrancas where cliente_id is not null
           union select id from public.clientes where status = 'inadimplente' loop
    perform public.atualizar_status_cliente(r.cliente_id);
  end loop;

  -- 3. Alertas (sem repetir: a chave inclui a data ou o id)
  for r in select c.id, c.descricao, c.valor, c.vencimento, ct.numero, ct.id as contrato_id, cl.nome
           from public.cobrancas c join public.contratos ct on ct.id = c.contrato_id join public.clientes cl on cl.id = c.cliente_id
           where c.status in ('pendente', 'parcial') and c.vencimento in (v_hoje, v_hoje + 1) loop
    perform public.notificar('financeiro', 'vencendo',
      case when r.vencimento = v_hoje then 'Vence hoje' else 'Vence amanhã' end,
      r.nome || ' — ' || r.descricao || ' (' || r.numero || ') ' || to_char(r.valor, 'FM999G999G990D00'),
      '/admin/contratos/' || r.contrato_id, 'vencendo:' || r.id || ':' || r.vencimento);
  end loop;

  for r in select c.id, c.descricao, c.vencimento, ct.numero, ct.id as contrato_id, cl.nome
           from public.cobrancas c join public.contratos ct on ct.id = c.contrato_id join public.clientes cl on cl.id = c.cliente_id
           where c.status in ('vencida', 'parcial') and c.vencimento < v_hoje loop
    perform public.notificar('financeiro', 'vencida', 'Cobrança vencida',
      r.nome || ' — ' || r.descricao || ' (' || r.numero || '), venceu em ' || to_char(r.vencimento, 'DD/MM/YYYY'),
      '/admin/contratos/' || r.contrato_id, 'vencida:' || r.id);
  end loop;

  for r in select id, nome, cnh_validade from public.clientes
           where excluido_em is null and status in ('ativo', 'inadimplente') and cnh_validade between v_hoje and v_hoje + 30 loop
    perform public.notificar('clientes', 'cnh', 'CNH vencendo', r.nome || ' — vence em ' || to_char(r.cnh_validade, 'DD/MM/YYYY'),
      '/admin/clientes/' || r.id, 'cnh:' || r.id || ':' || r.cnh_validade);
  end loop;

  for r in select d.id, d.tipo, d.validade, m.placa, m.id as moto_id from public.moto_documentos d join public.motos m on m.id = d.moto_id
           where d.excluido_em is null and m.excluido_em is null and m.status <> 'vendida' and d.validade between v_hoje and v_hoje + 30 loop
    perform public.notificar('frota', 'documento', 'Documento da moto vencendo',
      r.placa || ' — ' || upper(r.tipo) || ' vence em ' || to_char(r.validade, 'DD/MM/YYYY'),
      '/admin/frota/' || r.moto_id, 'motodoc:' || r.id || ':' || r.validade);
  end loop;

  for r in select ct.id, ct.numero, cl.nome, max(c.vencimento) as fim
           from public.contratos ct join public.clientes cl on cl.id = ct.cliente_id
           join public.cobrancas c on c.contrato_id = ct.id and c.tipo = 'parcela'
           where ct.status = 'ativo' group by ct.id, ct.numero, cl.nome
           having max(c.vencimento) between v_hoje and v_hoje + 30 loop
    perform public.notificar('contratos', 'terminando', 'Contrato terminando',
      r.numero || ' — ' || r.nome || ', última parcela em ' || to_char(r.fim, 'DD/MM/YYYY'),
      '/admin/contratos/' || r.id, 'terminando:' || r.id);
  end loop;

  -- Notificações com mais de 90 dias saem da central.
  delete from public.notificacoes where criado_em < now() - interval '90 days';

  return jsonb_build_object('cobrancas_vencidas', v_vencidas, 'executada_em', now());
end;
$$;

-- Agendamento: todo dia às 06h de Fortaleza (09h UTC).
create extension if not exists pg_cron;
select cron.schedule('viploc-rotina-diaria', '0 9 * * *', 'select public.rotina_diaria()');

-- ---------------------------------------------------------------------
--  Dashboard
-- ---------------------------------------------------------------------
create or replace function public.dashboard_resumo()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoje date := public.hoje();
  v_ini date := date_trunc('month', v_hoje)::date;
  v_fim date := (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date;
  v_total_motos int;
  v_alugadas int;
  v_fin boolean := public.pode('financeiro', 'ver');
  v_res jsonb;
begin
  perform public.exigir('dashboard', 'ver');
  select count(*) filter (where status <> 'vendida'), count(*) filter (where status = 'alugada')
  into v_total_motos, v_alugadas from public.motos where excluido_em is null;

  v_res := jsonb_build_object(
    'motos_por_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                         from (select status, count(*) n from public.motos where excluido_em is null group by status) x),
    'ocupacao', case when v_total_motos = 0 then 0 else round(v_alugadas::numeric * 100 / v_total_motos, 1) end,
    'contratos_ativos', (select count(*) from public.contratos where status = 'ativo' and excluido_em is null),
    'contratos_novos_mes', (select count(*) from public.contratos where liberado_em::date between v_ini and v_fim),
    'aguardando_aprovacao', (select count(*) from public.contratos where status = 'aguardando_aprovacao' and excluido_em is null)
  );
  if v_fin then
    v_res := v_res || jsonb_build_object(
      'receita_prevista_mes', (select coalesce(sum(valor), 0) from public.cobrancas where status <> 'cancelada' and vencimento between v_ini and v_fim),
      'receita_recebida_mes', (select coalesce(sum(valor), 0) from public.pagamentos where status = 'confirmado' and data_pagamento between v_ini and v_fim),
      'vencido_valor', (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas where status in ('vencida', 'parcial') and vencimento < v_hoje),
      'carteira_aberta', (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas where status in ('pendente', 'vencida', 'parcial')),
      'serie', (
        select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
          'previsto', (select coalesce(sum(valor), 0) from public.cobrancas where status <> 'cancelada' and date_trunc('month', vencimento) = m),
          'recebido', (select coalesce(sum(valor), 0) from public.pagamentos where status = 'confirmado' and date_trunc('month', data_pagamento) = m))
          order by m)
        from generate_series(date_trunc('month', v_hoje) - interval '5 months', date_trunc('month', v_hoje), interval '1 month') m
      )
    );
  end if;
  return v_res;
end;
$$;

-- ---------------------------------------------------------------------
--  Busca global (Ctrl+K): placa, nome, CPF, telefone, nº de contrato
-- ---------------------------------------------------------------------
create or replace function public.busca_global(p_q text)
returns table (tipo text, id uuid, titulo text, subtitulo text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  q text := trim(coalesce(p_q, ''));
  qd text := regexp_replace(q, '\D', '', 'g');
  qp text := upper(regexp_replace(q, '[^A-Za-z0-9]', '', 'g'));
begin
  if length(q) < 2 then
    return;
  end if;
  if public.pode('clientes', 'ver') then
    return query
      select 'cliente'::text, c.id, c.nome, c.cpf_mascarado || ' · ' || c.status::text
      from public.clientes c
      where c.excluido_em is null and (c.nome ilike '%' || q || '%'
        or (length(qd) >= 3 and (c.cpf like '%' || qd || '%' or c.telefone like '%' || qd || '%')))
      order by c.nome limit 8;
  end if;
  if public.pode('frota', 'ver') then
    return query
      select 'moto'::text, m.id, m.placa || ' — ' || m.marca || ' ' || m.modelo, m.status::text
      from public.motos m
      where m.excluido_em is null and (m.placa like '%' || qp || '%' or (m.marca || ' ' || m.modelo) ilike '%' || q || '%')
      order by m.placa limit 8;
  end if;
  if public.pode('contratos', 'ver') then
    return query
      select 'contrato'::text, ct.id, ct.numero, cl.nome || ' · ' || m.placa || ' · ' || ct.status::text
      from public.contratos ct join public.clientes cl on cl.id = ct.cliente_id join public.motos m on m.id = ct.moto_id
      where ct.excluido_em is null and (ct.numero ilike '%' || q || '%' or m.placa like '%' || qp || '%' or cl.nome ilike '%' || q || '%')
      order by ct.criado_em desc limit 8;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  Storage
--  site       → público (mídias do site e fotos da vitrine)
--  documentos → privado, URLs assinadas. A primeira pasta define o módulo:
--               clientes/, motos/, contratos/, vistorias/, pagamentos/, contas/
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('site', 'site', true, 52428800, array['image/webp', 'image/jpeg', 'image/png', 'video/mp4']),
  ('documentos', 'documentos', false, 20971520, array['application/pdf', 'image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create or replace function public.modulo_do_arquivo(p_nome text)
returns text
language sql
immutable
as $$
  select case split_part(p_nome, '/', 1)
    when 'clientes' then 'clientes'
    when 'motos' then 'frota'
    when 'contratos' then 'contratos'
    when 'vistorias' then 'contratos'
    when 'pagamentos' then 'financeiro'
    when 'contas' then 'financeiro'
    else 'configuracoes'
  end;
$$;

create policy "site leitura publica" on storage.objects for select using (bucket_id = 'site');
create policy "site envio equipe" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and (public.pode('site', 'editar') or public.pode('frota', 'editar')));
create policy "site altera equipe" on storage.objects for update to authenticated
  using (bucket_id = 'site' and (public.pode('site', 'editar') or public.pode('frota', 'editar')));
create policy "site apaga equipe" on storage.objects for delete to authenticated
  using (bucket_id = 'site' and (public.pode('site', 'excluir') or public.pode('frota', 'editar')));

create policy "documentos leitura" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.pode(public.modulo_do_arquivo(name), 'ver'));
create policy "documentos envio" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (public.pode(public.modulo_do_arquivo(name), 'criar') or public.pode(public.modulo_do_arquivo(name), 'editar')));

-- ---------------------------------------------------------------------
--  Permissões de execução: nada é chamável sem estar nesta lista.
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

-- Usadas pelas regras de acesso (RLS), inclusive para visitantes.
grant execute on function public.perfil_atual(), public.eh_equipe(), public.eh_gerencia(), public.pode(text, text),
  public.hoje(), public.cpf_valido(text), public.placa_valida(text), public.modulo_do_arquivo(text) to anon, authenticated;

-- Site público e login
grant execute on function public.site_publico(boolean), public.registrar_lead(text, text, text, text, text, text),
  public.login_status(text), public.login_falhou(text) to anon, authenticated;
grant execute on function public.login_ok() to authenticated;

-- Painel (cada função confere o perfil por dentro)
grant execute on function
  public.contrato_criar(jsonb), public.contrato_atualizar(uuid, jsonb), public.contrato_mudar_status(uuid, text, text),
  public.contrato_registrar_versao(uuid, text, text), public.contrato_marcar_assinado(uuid, text), public.contrato_ativar(uuid),
  public.contrato_encerrar(uuid, text, text), public.contrato_quitacao_antecipada(uuid), public.contrato_resumo(uuid),
  public.cronograma_preview(public.contrato_modalidade, numeric, numeric, public.periodicidade, integer, date, date),
  public.cobranca_valor_atualizado(uuid, date), public.vistoria_concluir(uuid),
  public.registrar_pagamento(uuid, numeric, public.pagamento_forma, date, text, text), public.estornar_pagamento(uuid, text),
  public.cobranca_avulsa(jsonb), public.cancelar_cobranca(uuid, text),
  public.caixa_aberto(), public.caixa_abrir(numeric), public.caixa_movimentar(text, public.pagamento_forma, numeric, text, uuid),
  public.caixa_resumo(uuid), public.caixa_fechar(numeric, text), public.pagar_conta(uuid, date, numeric, public.pagamento_forma, text),
  public.site_publicar(), public.dashboard_resumo(), public.busca_global(text)
to authenticated;
