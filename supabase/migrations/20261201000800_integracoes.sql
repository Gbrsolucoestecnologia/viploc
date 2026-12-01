-- =====================================================================
--  12. Fase 3 — Integrações: Pix/boleto (gateway), WhatsApp API oficial,
--  assinatura digital, rastreador (Traccar) e relatório mensal por e-mail.
--  As chaves ficam nos segredos das Edge Functions; aqui ficam só as
--  opções (sem segredo) e os registros de cada integração.
-- =====================================================================

-- A chave de serviço (usada só no servidor, pelas Edge Functions) passa nas
-- checagens de perfil. Ela já ignora o RLS; isto só evita duplicar as regras.
create or replace function public.pode(p_modulo text, p_acao text default 'ver')
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role' or coalesce((
    select case p_acao
      when 'ver' then pm.ver
      when 'criar' then pm.criar
      when 'editar' then pm.editar
      when 'excluir' then pm.excluir
      else false
    end
    from public.permissoes pm
    where pm.perfil = public.perfil_atual() and pm.modulo = p_modulo
  ), false);
$$;

-- Opções das integrações (editáveis em Configurações → Integrações)
update public.configuracoes set integracoes = jsonb_build_object(
  'pagamentos', jsonb_build_object('ativo', false, 'provedor', 'asaas', 'forma', 'UNDEFINED', 'gerar_dias_antes', 5),
  'whatsapp', jsonb_build_object('ativo', false, 'idioma', 'pt_BR', 'dias_antes', 1, 'dias_depois', jsonb_build_array(1, 3, 7),
    'modelos', jsonb_build_object('lembrete', 'lembrete_vencimento', 'hoje', 'vencimento_hoje', 'vencida', 'cobranca_vencida', 'recibo', 'recibo_pagamento')),
  'assinatura', jsonb_build_object('ativo', false, 'provedor', 'zapsign', 'empresa_assina', true, 'empresa_nome', '', 'empresa_email', ''),
  'traccar', jsonb_build_object('ativo', false, 'km_origem', 'odometro', 'parada_horas', 48, 'area_lat', null, 'area_lon', null, 'area_raio_km', 30),
  'relatorio_mensal', jsonb_build_object('ativo', true)
) || integracoes
where id = 1;

-- ---------------------------------------------------------------------
--  Registro das integrações (para a tela de status)
-- ---------------------------------------------------------------------
create table public.integracao_log (
  id bigint generated always as identity primary key,
  integracao text not null,
  acao text not null,
  ok boolean not null,
  detalhe text not null default '',
  criado_em timestamptz not null default now()
);
create index integracao_log_criado on public.integracao_log (integracao, criado_em desc);

-- ---------------------------------------------------------------------
--  Pix / boleto por cobrança
-- ---------------------------------------------------------------------
alter table public.clientes add column gateway_cliente_id text;
alter table public.pagamentos add column gateway_id text;
create unique index pagamentos_gateway on public.pagamentos (gateway_id) where gateway_id is not null;

create table public.cobranca_gateway (
  id uuid primary key default gen_random_uuid(),
  cobranca_id uuid not null references public.cobrancas (id) on delete restrict,
  provedor text not null default 'asaas',
  externo_id text not null unique,
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'cancelado', 'erro')),
  valor numeric(12, 2) not null,
  vencimento date not null,
  pix_copia_cola text,
  pix_qrcode text,
  boleto_url text,
  linha_digitavel text,
  link_pagamento text,
  pago_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
-- No máximo uma cobrança em aberto no gateway por parcela.
create unique index cobranca_gateway_aberta on public.cobranca_gateway (cobranca_id) where status = 'pendente';
create trigger cobranca_gateway_atualizado before update on public.cobranca_gateway for each row execute function public.tocar_atualizado_em();

-- Baixa automática vinda do gateway (webhook ou sincronização). Idempotente.
create or replace function public.gateway_registrar_pagamento(p_externo text, p_valor numeric, p_data date, p_forma text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.cobranca_gateway;
  c public.cobrancas;
  v_calc jsonb;
  v_aberto numeric;
  v_principal numeric;
  v_pag uuid;
  v_forma public.pagamento_forma := case upper(coalesce(p_forma, '')) when 'PIX' then 'pix' when 'BOLETO' then 'boleto'
    when 'CREDIT_CARD' then 'cartao_credito' when 'DEBIT_CARD' then 'cartao_debito' else 'pix' end;
begin
  select * into g from public.cobranca_gateway where externo_id = p_externo for update;
  if g.id is null then
    return jsonb_build_object('ok', false, 'motivo', 'cobrança do gateway desconhecida');
  end if;
  if exists (select 1 from public.pagamentos where gateway_id = p_externo) then
    update public.cobranca_gateway set status = 'pago', pago_em = coalesce(pago_em, now()) where id = g.id;
    return jsonb_build_object('ok', true, 'repetido', true);
  end if;
  select * into c from public.cobrancas where id = g.cobranca_id for update;
  v_aberto := greatest(c.valor - c.valor_pago, 0);
  v_calc := public.cobranca_valor_atualizado(c.id, least(coalesce(p_data, public.hoje()), public.hoje()));
  -- O que passar do principal em aberto é multa/juros (até o calculado; o resto também vira encargo).
  v_principal := least(p_valor, v_aberto);
  insert into public.pagamentos (recibo_numero, cobranca_id, contrato_id, cliente_id, data_pagamento, valor, valor_principal,
                                 valor_encargos, forma, observacao, gateway_id)
  values (public.proximo_numero('RC'), c.id, c.contrato_id, c.cliente_id, least(coalesce(p_data, public.hoje()), public.hoje()),
          p_valor, v_principal, p_valor - v_principal, v_forma, 'Baixa automática (' || g.provedor || ')', p_externo)
  returning id into v_pag;
  update public.cobranca_gateway set status = 'pago', pago_em = now() where id = g.id;
  perform public.recalcular_cobranca(c.id);
  perform public.caixa_lancar_pagamento(v_pag);
  if c.contrato_id is not null then
    perform public.rotina_cobrancas_contrato(c.contrato_id);
  end if;
  if c.cliente_id is not null then
    perform public.atualizar_status_cliente(c.cliente_id);
  end if;
  perform public.auditar('pagamentos', v_pag::text, case when c.contrato_id is null then 'financeiro' else 'contratos' end,
    coalesce(c.contrato_id::text, ''), 'pagamento',
    'Pagamento de ' || to_char(p_valor, 'FM999G999G990D00') || ' recebido pelo ' || g.provedor || ' (' || v_forma || ') — ' || c.descricao);
  perform public.notificar('financeiro', 'pago_gateway', 'Pagamento recebido',
    c.descricao || ' — ' || to_char(p_valor, 'FM999G999G990D00') || ' (' || v_forma || ')',
    case when c.contrato_id is null then '/admin/financeiro' else '/admin/contratos/' || c.contrato_id end, 'pago_gateway:' || p_externo);
  return jsonb_build_object('ok', true, 'pagamento_id', v_pag, 'calculado', v_calc);
end;
$$;

-- ---------------------------------------------------------------------
--  WhatsApp API oficial: mensagens enviadas
-- ---------------------------------------------------------------------
create table public.whatsapp_mensagens (
  id uuid primary key default gen_random_uuid(),
  cobranca_id uuid references public.cobrancas (id),
  cliente_id uuid references public.clientes (id),
  tipo text not null,
  telefone text not null,
  modelo text not null,
  chave text unique,
  externo_id text unique,
  status text not null default 'enviando' check (status in ('enviando', 'enviada', 'entregue', 'lida', 'erro')),
  erro text not null default '',
  automatica boolean not null default false,
  enviado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index whatsapp_mensagens_cobranca on public.whatsapp_mensagens (cobranca_id, criado_em desc);
create trigger whatsapp_mensagens_atualizado before update on public.whatsapp_mensagens for each row execute function public.tocar_atualizado_em();

-- Cobranças que devem receber lembrete automático hoje (antes, no dia e depois do vencimento).
create or replace function public.whatsapp_fila(p_dias_antes integer, p_dias_depois integer[])
returns table (cobranca_id uuid, cliente_id uuid, tipo text, chave text, nome text, telefone text, descricao text,
               valor numeric, vencimento date, contrato_numero text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, cl.id,
         case when c.vencimento > public.hoje() then 'lembrete' when c.vencimento = public.hoje() then 'hoje' else 'vencida' end,
         'auto:' || c.id || ':' || public.hoje(),
         cl.nome, cl.telefone, c.descricao, c.valor - c.valor_pago, c.vencimento, ct.numero
  from public.cobrancas c
  join public.clientes cl on cl.id = c.cliente_id
  left join public.contratos ct on ct.id = c.contrato_id
  where c.status in ('pendente', 'parcial', 'vencida') and c.tipo <> 'caucao'
    and (c.vencimento = public.hoje() + p_dias_antes or c.vencimento = public.hoje()
         or (public.hoje() - c.vencimento) = any (p_dias_depois))
    and cl.telefone <> '' and cl.status <> 'bloqueado';
$$;

-- ---------------------------------------------------------------------
--  Assinatura digital do contrato (por versão do PDF)
-- ---------------------------------------------------------------------
alter table public.contrato_versoes
  add column assinatura_provedor text,
  add column assinatura_externo_id text unique,
  add column assinatura_status text check (assinatura_status in ('enviado', 'assinado', 'recusado', 'erro')),
  add column assinatura_links jsonb not null default '[]'::jsonb,
  add column assinatura_enviada_em timestamptz;

create or replace function public.assinatura_concluida(p_externo text, p_arquivo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.contrato_versoes;
begin
  select * into v from public.contrato_versoes where assinatura_externo_id = p_externo for update;
  if v.id is null then
    return jsonb_build_object('ok', false, 'motivo', 'documento desconhecido');
  end if;
  if v.assinado then
    return jsonb_build_object('ok', true, 'repetido', true);
  end if;
  update public.contrato_versoes set assinado = true, arquivo_assinado_path = p_arquivo, assinado_em = now(), assinatura_status = 'assinado'
  where id = v.id;
  perform public.auditar('contratos', v.contrato_id::text, 'contratos', v.contrato_id::text, 'assinou',
    'Versão ' || v.codigo || ' assinada digitalmente (' || coalesce(v.assinatura_provedor, '') || ')');
  perform public.notificar('contratos', 'assinado', 'Contrato assinado', 'Versão ' || v.codigo || ' assinada pelo cliente',
    '/admin/contratos/' || v.contrato_id, 'assinado:' || v.id);
  return jsonb_build_object('ok', true, 'contrato_id', v.contrato_id);
end;
$$;

-- ---------------------------------------------------------------------
--  Rastreador (Traccar): última posição por moto
-- ---------------------------------------------------------------------
create table public.moto_rastreio (
  moto_id uuid primary key references public.motos (id) on delete cascade,
  dispositivo_id text not null,
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  velocidade_kmh numeric(6, 1),
  ignicao boolean,
  online boolean,
  posicao_em timestamptz,
  ultimo_movimento_em timestamptz,
  km_rastreador numeric(12, 1),
  km_ajuste numeric(12, 1),
  distancia_base_km numeric(10, 2),
  atualizado_em timestamptz not null default now()
);

-- Distância aproximada em km entre dois pontos (fórmula de haversine).
create or replace function public.distancia_km(lat1 numeric, lon1 numeric, lat2 numeric, lon2 numeric)
returns numeric
language sql
immutable
as $$
  select round((6371 * 2 * asin(sqrt(
    power(sin(radians((lat2 - lat1)::float8) / 2), 2) +
    cos(radians(lat1::float8)) * cos(radians(lat2::float8)) * power(sin(radians((lon2 - lon1)::float8) / 2), 2)
  )))::numeric, 2);
$$;

-- Recebe a posição do rastreador: atualiza km (só se aumentou) e gera alertas.
create or replace function public.rastreio_atualizar(p_moto uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.motos;
  r public.moto_rastreio;
  cfg jsonb := (select integracoes -> 'traccar' from public.configuracoes where id = 1);
  v_km_bruto numeric := nullif(p ->> 'km', '')::numeric;
  v_ajuste numeric;
  v_km int;
  v_lat numeric := nullif(p ->> 'latitude', '')::numeric;
  v_lon numeric := nullif(p ->> 'longitude', '')::numeric;
  v_pos timestamptz := nullif(p ->> 'posicao_em', '')::timestamptz;
  v_mov timestamptz;
  v_dist numeric;
begin
  select * into m from public.motos where id = p_moto;
  select * into r from public.moto_rastreio where moto_id = p_moto;
  -- Na 1ª leitura, o ajuste faz o km do rastreador bater com o km atual da moto.
  v_ajuste := coalesce(r.km_ajuste, case when v_km_bruto is null then null else m.km_atual - v_km_bruto end);
  v_mov := case
    when r.moto_id is null or coalesce((p ->> 'em_movimento')::boolean, false) or coalesce(nullif(p ->> 'velocidade_kmh', '')::numeric, 0) > 3
         or (r.latitude is not null and v_lat is not null and public.distancia_km(r.latitude, r.longitude, v_lat, v_lon) > 0.2)
      then coalesce(v_pos, now())
    else r.ultimo_movimento_em end;
  insert into public.moto_rastreio (moto_id, dispositivo_id, latitude, longitude, velocidade_kmh, ignicao, online, posicao_em,
                                    ultimo_movimento_em, km_rastreador, km_ajuste)
  values (p_moto, coalesce(p ->> 'dispositivo_id', ''), v_lat, v_lon, nullif(p ->> 'velocidade_kmh', '')::numeric,
          nullif(p ->> 'ignicao', '')::boolean, nullif(p ->> 'online', '')::boolean, v_pos, v_mov, v_km_bruto, v_ajuste)
  on conflict (moto_id) do update set dispositivo_id = excluded.dispositivo_id, latitude = excluded.latitude, longitude = excluded.longitude,
    velocidade_kmh = excluded.velocidade_kmh, ignicao = excluded.ignicao, online = excluded.online, posicao_em = excluded.posicao_em,
    ultimo_movimento_em = excluded.ultimo_movimento_em, km_rastreador = excluded.km_rastreador, km_ajuste = excluded.km_ajuste,
    atualizado_em = now();

  if v_km_bruto is not null then
    v_km := floor(v_km_bruto + v_ajuste)::int;
    if v_km > m.km_atual and v_km < m.km_atual + 5000 then
      perform set_config('viploc.km_origem', 'rastreador', true);
      update public.motos set km_atual = v_km where id = p_moto;
      perform set_config('viploc.km_origem', '', true);
    end if;
  end if;

  -- Alertas: parada há muitas horas (alugada) e fora da área definida.
  if m.status = 'alugada' and v_mov < now() - make_interval(hours => coalesce((cfg ->> 'parada_horas')::int, 48)) then
    perform public.notificar('frota', 'rastreio_parada', 'Moto alugada sem se mover',
      m.placa || ' parada desde ' || to_char(v_mov at time zone 'America/Fortaleza', 'DD/MM HH24:MI'),
      '/admin/frota/' || p_moto, 'rastreio_parada:' || p_moto || ':' || v_mov::date);
  end if;
  if v_lat is not null and nullif(cfg ->> 'area_lat', '') is not null then
    v_dist := public.distancia_km((cfg ->> 'area_lat')::numeric, (cfg ->> 'area_lon')::numeric, v_lat, v_lon);
    if v_dist > coalesce((cfg ->> 'area_raio_km')::numeric, 30) then
      perform public.notificar('frota', 'fora_area', 'Moto fora da área',
        m.placa || ' a ' || round(v_dist) || ' km do centro da área permitida',
        '/admin/frota/' || p_moto, 'fora_area:' || p_moto || ':' || public.hoje());
    end if;
  end if;
  return jsonb_build_object('ok', true, 'km', v_km);
end;
$$;

-- ---------------------------------------------------------------------
--  Relatório mensal (PDF guardado no Storage e enviado por e-mail)
-- ---------------------------------------------------------------------
create table public.relatorios_mensais (
  mes text primary key check (mes ~ '^\d{4}-\d{2}$'),
  arquivo_path text not null,
  gerado_em timestamptz not null default now(),
  enviado_para text[] not null default '{}'
);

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
    when 'multas' then 'contratos'
    when 'pagamentos' then 'financeiro'
    when 'contas' then 'financeiro'
    when 'os' then 'manutencao'
    when 'garantias' then 'garantias'
    when 'patrimonio' then 'patrimonio'
    when 'relatorios' then 'relatorios'
    else 'configuracoes'
  end;
$$;

-- ---------------------------------------------------------------------
--  Agendamentos: o banco chama a Edge Function "integracoes"
-- ---------------------------------------------------------------------
create or replace function public.chamar_funcao(p_caminho text, p_corpo jsonb default '{}'::jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
  v_segredo text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') then
    return 'pg_net ausente';
  end if;
  begin
    execute $q$select decrypted_secret from vault.decrypted_secrets where name = 'viploc_url'$q$ into v_url;
    execute $q$select decrypted_secret from vault.decrypted_secrets where name = 'viploc_cron_secret'$q$ into v_segredo;
  exception when others then
    return 'vault indisponível';
  end;
  if v_url is null or v_segredo is null then
    return 'segredos viploc_url / viploc_cron_secret não configurados';
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := 30000)'
  using rtrim(v_url, '/') || '/functions/v1/' || p_caminho,
        jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_segredo), coalesce(p_corpo, '{}'::jsonb);
  return 'disparado';
end;
$$;

-- Cada rotina confere se a integração está ligada antes de chamar.
create or replace function public.agenda_integracao(p_integracao text)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce((select (integracoes -> p_integracao ->> 'ativo')::boolean from public.configuracoes where id = 1), false) then
    return 'desligada';
  end if;
  return public.chamar_funcao('integracoes/cron/' || p_integracao);
end;
$$;

select cron.schedule('viploc-pagamentos', '*/15 * * * *', $$select public.agenda_integracao('pagamentos')$$);
select cron.schedule('viploc-whatsapp', '0 12 * * *', $$select public.agenda_integracao('whatsapp')$$);           -- 09h Fortaleza
select cron.schedule('viploc-traccar', '*/10 * * * *', $$select public.agenda_integracao('traccar')$$);
select cron.schedule('viploc-relatorio-mensal', '45 9 1 * *', $$select public.agenda_integracao('relatorio_mensal')$$); -- dia 1, 06h45

-- ---------------------------------------------------------------------
--  RLS
-- ---------------------------------------------------------------------
alter table public.integracao_log enable row level security;
alter table public.cobranca_gateway enable row level security;
alter table public.whatsapp_mensagens enable row level security;
alter table public.moto_rastreio enable row level security;
alter table public.relatorios_mensais enable row level security;

create policy "log integracoes ver" on public.integracao_log for select using (public.pode('configuracoes', 'ver'));
create policy "gateway ver" on public.cobranca_gateway for select using (public.pode('financeiro', 'ver') or public.pode('contratos', 'ver'));
create policy "whatsapp ver" on public.whatsapp_mensagens for select using (public.pode('financeiro', 'ver') or public.pode('contratos', 'ver'));
create policy "rastreio ver" on public.moto_rastreio for select using (public.pode('frota', 'ver'));
create policy "relatorios mensais ver" on public.relatorios_mensais for select using (public.pode('relatorios', 'ver'));

-- Permissões de execução: as funções novas são só do servidor (chave de serviço).
revoke execute on function public.gateway_registrar_pagamento(text, numeric, date, text), public.whatsapp_fila(integer, integer[]),
  public.assinatura_concluida(text, text), public.rastreio_atualizar(uuid, jsonb), public.chamar_funcao(text, jsonb),
  public.agenda_integracao(text), public.distancia_km(numeric, numeric, numeric, numeric)
  from public, anon, authenticated;
grant execute on function public.gateway_registrar_pagamento(text, numeric, date, text), public.whatsapp_fila(integer, integer[]),
  public.assinatura_concluida(text, text), public.rastreio_atualizar(uuid, jsonb)
  to service_role;
grant execute on function public.pode(text, text), public.modulo_do_arquivo(text) to anon, authenticated;
