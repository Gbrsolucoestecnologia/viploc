-- =====================================================================
--  08. Revisões & Manutenção: km da moto, planos preventivos, ordens de
--  serviço (OS), multas de trânsito e sinistros.
-- =====================================================================

-- ---------------------------------------------------------------------
--  Histórico de km e "status desde" (base para revisões e moto parada)
-- ---------------------------------------------------------------------
alter table public.motos add column status_desde timestamptz not null default now();
update public.motos set status_desde = atualizado_em;

create table public.moto_km (
  id bigint generated always as identity primary key,
  moto_id uuid not null references public.motos (id) on delete restrict,
  km integer not null check (km >= 0),
  data date not null default public.hoje(),
  origem text not null default 'manual',
  registrado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index moto_km_moto on public.moto_km (moto_id, criado_em desc);
insert into public.moto_km (moto_id, km, data, origem, registrado_por, criado_em)
select id, km_atual, criado_em::date, 'cadastro', null, criado_em from public.motos;

-- Cada mudança de km fica registrada; a origem vem de set_config('viploc.km_origem').
create or replace function public.motos_km_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.km_atual is distinct from old.km_atual then
    insert into public.moto_km (moto_id, km, origem)
    values (new.id, new.km_atual, case when tg_op = 'INSERT' then 'cadastro'
                                       else coalesce(nullif(current_setting('viploc.km_origem', true), ''), 'manual') end);
  end if;
  return null;
end;
$$;
create trigger motos_km after insert or update of km_atual on public.motos
  for each row execute function public.motos_km_status();

create or replace function public.motos_marcar_status()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status then
    new.status_desde := now();
  end if;
  return new;
end;
$$;
create trigger motos_status_desde before update of status on public.motos
  for each row execute function public.motos_marcar_status();

-- Atualização manual de km (check-in semanal, pagamento, oficina).
create or replace function public.registrar_km(p_moto uuid, p_km integer, p_origem text default 'manual')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.motos;
begin
  if not (public.pode('frota', 'editar') or public.pode('manutencao', 'editar') or public.pode('contratos', 'editar')) then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
  select * into m from public.motos where id = p_moto and excluido_em is null for update;
  if m.id is null then
    raise exception 'Moto não encontrada.' using errcode = 'P0001';
  end if;
  if p_km is null or p_km < 0 then
    raise exception 'Informe a quilometragem.' using errcode = 'P0001';
  end if;
  if p_km < m.km_atual then
    raise exception 'A quilometragem não pode ser menor que a atual (% km).', to_char(m.km_atual, 'FM999G999G999') using errcode = 'P0001';
  end if;
  if p_km > m.km_atual + 20000 then
    raise exception 'Confira o valor: são mais de 20.000 km acima do último registro.' using errcode = 'P0001';
  end if;
  perform set_config('viploc.km_origem', left(coalesce(nullif(p_origem, ''), 'manual'), 20), true);
  update public.motos set km_atual = p_km where id = p_moto;
  perform set_config('viploc.km_origem', '', true);
end;
$$;

-- ---------------------------------------------------------------------
--  Planos de manutenção preventiva (por modelo, km e/ou tempo)
-- ---------------------------------------------------------------------
create table public.planos_manutencao (
  id uuid primary key default gen_random_uuid(),
  item text not null check (length(trim(item)) >= 3),
  -- Vazio = vale para todas as motos. Senão, compara com "marca modelo" (ex.: "CG 160").
  modelo text not null default '',
  intervalo_km integer check (intervalo_km is null or intervalo_km > 0),
  intervalo_dias integer check (intervalo_dias is null or intervalo_dias > 0),
  alerta_km integer not null default 300 check (alerta_km >= 0),
  alerta_dias integer not null default 7 check (alerta_dias >= 0),
  ativo boolean not null default true,
  observacao text not null default '',
  criado_em timestamptz not null default now(),
  check (intervalo_km is not null or intervalo_dias is not null)
);
create trigger planos_manutencao_auditoria after insert or update on public.planos_manutencao
  for each row execute function public.trg_auditoria('configuracoes', 'id');

-- Valores de exemplo: ajuste em Configurações → Planos de manutenção.
insert into public.planos_manutencao (item, intervalo_km, intervalo_dias, observacao) values
  ('Troca de óleo', 1500, 45, 'Exemplo: ajuste ao manual do fabricante.'),
  ('Kit relação (corrente, coroa e pinhão)', 15000, null, 'Exemplo: ajuste ao manual do fabricante.'),
  ('Pastilhas de freio', 6000, null, 'Exemplo: ajuste ao manual do fabricante.'),
  ('Pneus (inspeção e troca)', 10000, null, 'Exemplo: ajuste ao manual do fabricante.'),
  ('Revisão geral', 6000, 180, 'Exemplo: ajuste ao manual do fabricante.');

-- ---------------------------------------------------------------------
--  Ordens de serviço
-- ---------------------------------------------------------------------
create type public.os_tipo as enum ('preventiva', 'corretiva', 'sinistro');
create type public.os_status as enum ('agendada', 'aberta', 'concluida', 'cancelada');

create table public.ordens_servico (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  moto_id uuid not null references public.motos (id) on delete restrict,
  contrato_id uuid references public.contratos (id) on delete restrict,
  tipo public.os_tipo not null,
  status public.os_status not null default 'aberta',
  km integer check (km is null or km >= 0),
  km_saida integer check (km_saida is null or km_saida >= 0),
  defeito text not null default '',
  servicos text not null default '',
  oficina text not null default '',
  mecanico text not null default '',
  mao_obra numeric(12, 2) not null default 0 check (mao_obra >= 0),
  responsavel_custo text not null default 'empresa' check (responsavel_custo in ('empresa', 'cliente')),
  agendada_para timestamptz,
  entrada timestamptz,
  saida timestamptz,
  total numeric(12, 2) not null default 0,
  conta_pagar_id uuid references public.contas_pagar (id),
  cobranca_id uuid references public.cobrancas (id),
  cancelada_motivo text not null default '',
  observacoes text not null default '',
  criado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index ordens_servico_moto on public.ordens_servico (moto_id, criado_em desc);
create index ordens_servico_status on public.ordens_servico (status);

create table public.os_itens (
  id uuid primary key default gen_random_uuid(),
  os_id uuid not null references public.ordens_servico (id) on delete cascade,
  tipo text not null default 'peca' check (tipo in ('peca', 'servico')),
  descricao text not null check (length(trim(descricao)) >= 2),
  quantidade numeric(10, 2) not null default 1 check (quantidade > 0),
  valor_unitario numeric(12, 2) not null default 0 check (valor_unitario >= 0),
  plano_id uuid references public.planos_manutencao (id),
  criado_em timestamptz not null default now()
);
create index on public.os_itens (os_id);
create index os_itens_plano on public.os_itens (plano_id) where plano_id is not null;

create table public.os_fotos (
  id uuid primary key default gen_random_uuid(),
  os_id uuid not null references public.ordens_servico (id) on delete cascade,
  momento text not null check (momento in ('antes', 'depois')),
  arquivo_path text not null,
  criado_em timestamptz not null default now()
);
create index on public.os_fotos (os_id);

create trigger ordens_servico_atualizado before update on public.ordens_servico for each row execute function public.tocar_atualizado_em();
create trigger ordens_servico_auditoria after insert or update on public.ordens_servico
  for each row execute function public.trg_auditoria('manutencao', 'id');
create trigger os_itens_auditoria after insert or update or delete on public.os_itens
  for each row execute function public.trg_auditoria('manutencao', 'os_id');

-- Itens e fotos só mudam com a OS em aberto.
create or replace function public.os_editavel(p_os uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.ordens_servico where id = p_os and status in ('agendada', 'aberta'));
$$;

-- A OS fica com o contrato ativo da moto (para cobrar avaria do cliente).
create or replace function public.contrato_ativo_da_moto(p_moto uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.contratos where moto_id = p_moto and status in ('ativo', 'suspenso') and excluido_em is null limit 1;
$$;

-- Moto entra em manutenção (guarda o status para voltar depois).
create or replace function public.moto_entrar_manutencao(p_moto uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.motos;
begin
  select * into m from public.motos where id = p_moto for update;
  if m.status = 'vendida' then
    raise exception 'Moto vendida não recebe OS da frota.' using errcode = 'P0001';
  end if;
  if m.status <> 'manutencao' then
    update public.motos set status_anterior = m.status, status = 'manutencao' where id = p_moto;
  end if;
end;
$$;

-- Moto sai da manutenção quando não há mais OS em aberto.
create or replace function public.moto_sair_manutencao(p_moto uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.motos;
begin
  select * into m from public.motos where id = p_moto for update;
  if m.status = 'manutencao' and not exists (select 1 from public.ordens_servico where moto_id = p_moto and status = 'aberta') then
    update public.motos set status = coalesce(
      case when public.contrato_ativo_da_moto(p_moto) is not null then 'alugada'::public.moto_status end,
      nullif(m.status_anterior, 'manutencao'), 'disponivel'), status_anterior = null
    where id = p_moto;
  end if;
end;
$$;

create or replace function public.os_criar(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.motos;
  v_id uuid;
  v_agendada boolean := nullif(p ->> 'agendada_para', '') is not null;
begin
  perform public.exigir('manutencao', 'criar');
  select * into m from public.motos where id = (p ->> 'moto_id')::uuid and excluido_em is null;
  if m.id is null then
    raise exception 'Escolha a moto.' using errcode = 'P0001';
  end if;
  if m.status = 'vendida' then
    raise exception 'Moto vendida não recebe OS da frota.' using errcode = 'P0001';
  end if;
  if nullif(p ->> 'km', '')::int is not null and (p ->> 'km')::int < m.km_atual then
    raise exception 'O km de entrada não pode ser menor que o atual da moto (% km).', m.km_atual using errcode = 'P0001';
  end if;
  insert into public.ordens_servico (numero, moto_id, contrato_id, tipo, status, km, defeito, oficina, mecanico,
                                     responsavel_custo, agendada_para, entrada, observacoes)
  values (public.proximo_numero('OS'), m.id, public.contrato_ativo_da_moto(m.id),
          coalesce(nullif(p ->> 'tipo', ''), 'preventiva')::public.os_tipo,
          case when v_agendada then 'agendada' else 'aberta' end::public.os_status,
          coalesce(nullif(p ->> 'km', '')::int, m.km_atual), coalesce(p ->> 'defeito', ''), coalesce(p ->> 'oficina', ''),
          coalesce(p ->> 'mecanico', ''), coalesce(nullif(p ->> 'responsavel_custo', ''), 'empresa'),
          nullif(p ->> 'agendada_para', '')::timestamptz, case when v_agendada then null else now() end, coalesce(p ->> 'observacoes', ''))
  returning id into v_id;
  -- Itens do plano de manutenção já entram na OS (preventiva).
  insert into public.os_itens (os_id, tipo, descricao, plano_id)
  select v_id, 'servico', pm.item, pm.id
  from public.planos_manutencao pm
  where pm.id in (select (jsonb_array_elements_text(coalesce(p -> 'planos', '[]'::jsonb)))::uuid);
  if not v_agendada then
    perform public.moto_entrar_manutencao(m.id);
    if nullif(p ->> 'km', '')::int > m.km_atual then
      perform set_config('viploc.km_origem', 'os', true);
      update public.motos set km_atual = (p ->> 'km')::int where id = m.id;
      perform set_config('viploc.km_origem', '', true);
    end if;
  end if;
  return v_id;
end;
$$;

-- Agendada → aberta (moto chegou na oficina).
create or replace function public.os_iniciar(p_id uuid, p_km integer default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.ordens_servico;
  v_km int;
begin
  perform public.exigir('manutencao', 'editar');
  select * into o from public.ordens_servico where id = p_id for update;
  if o.status <> 'agendada' then
    raise exception 'Só OS agendadas podem ser iniciadas.' using errcode = 'P0001';
  end if;
  v_km := greatest(coalesce(p_km, 0), (select km_atual from public.motos where id = o.moto_id));
  update public.ordens_servico set status = 'aberta', entrada = now(), km = v_km,
    contrato_id = coalesce(public.contrato_ativo_da_moto(o.moto_id), contrato_id) where id = p_id;
  perform public.moto_entrar_manutencao(o.moto_id);
  perform set_config('viploc.km_origem', 'os', true);
  update public.motos set km_atual = v_km where id = o.moto_id and km_atual < v_km;
  perform set_config('viploc.km_origem', '', true);
end;
$$;

-- Fecha a OS: custo vai para contas a pagar (e, se for avaria do cliente,
-- vira cobrança no contrato); a moto volta ao status anterior.
create or replace function public.os_concluir(p_id uuid, p jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.ordens_servico;
  m public.motos;
  ct public.contratos;
  v_pecas numeric;
  v_total numeric;
  v_km int;
  v_conta uuid;
  v_cob uuid;
  v_resp text;
begin
  perform public.exigir('manutencao', 'editar');
  select * into o from public.ordens_servico where id = p_id for update;
  if o.status <> 'aberta' then
    raise exception 'Só OS em aberto podem ser concluídas.' using errcode = 'P0001';
  end if;
  select * into m from public.motos where id = o.moto_id;
  v_resp := coalesce(nullif(p ->> 'responsavel_custo', ''), o.responsavel_custo);
  if length(trim(coalesce(nullif(p ->> 'servicos', ''), o.servicos))) < 3
     and not exists (select 1 from public.os_itens where os_id = p_id) then
    raise exception 'Descreva os serviços executados ou lance os itens.' using errcode = 'P0001';
  end if;
  select coalesce(sum(round(quantidade * valor_unitario, 2)), 0) into v_pecas from public.os_itens where os_id = p_id;
  v_total := v_pecas + coalesce(nullif(p ->> 'mao_obra', '')::numeric, o.mao_obra);
  v_km := greatest(coalesce(nullif(p ->> 'km_saida', '')::int, 0), coalesce(o.km, 0), m.km_atual);

  if v_total > 0 then
    -- Quem paga a oficina é a empresa; avaria do cliente é cobrada dele no contrato.
    insert into public.contas_pagar (descricao, categoria_id, fornecedor, moto_id, valor, vencimento, observacao)
    values (o.numero || ' — ' || m.placa || ' (' || o.tipo || ')',
            (select id from public.categorias_financeiras where nome = 'Oficina' and tipo = 'despesa'),
            coalesce(nullif(p ->> 'oficina', ''), o.oficina), o.moto_id, v_total,
            coalesce(nullif(p ->> 'vencimento_conta', '')::date, public.hoje()), 'Gerada automaticamente pela ' || o.numero)
    returning id into v_conta;
    if v_resp = 'cliente' then
      if o.contrato_id is null then
        raise exception 'Esta OS não tem contrato ativo vinculado: o custo só pode ser da empresa.' using errcode = 'P0001';
      end if;
      select * into ct from public.contratos where id = o.contrato_id;
      insert into public.cobrancas (contrato_id, cliente_id, tipo, descricao, vencimento, valor, categoria_id, observacao)
      values (ct.id, ct.cliente_id, 'avaria', 'Avaria — ' || o.numero,
              coalesce(nullif(p ->> 'vencimento_cobranca', '')::date, public.hoje() + 7), v_total,
              (select id from public.categorias_financeiras where nome = 'Avaria cobrada'), coalesce(nullif(p ->> 'defeito', ''), o.defeito))
      returning id into v_cob;
      perform public.recalcular_cobranca(v_cob);
      insert into public.cliente_ocorrencias (cliente_id, contrato_id, tipo, descricao, valor)
      values (ct.cliente_id, ct.id, 'avaria', o.numero || ': ' || coalesce(nullif(o.defeito, ''), 'avaria por mau uso'), v_total);
    end if;
  end if;

  update public.ordens_servico set
    status = 'concluida', saida = coalesce(nullif(p ->> 'saida', '')::timestamptz, now()), km_saida = v_km,
    servicos = coalesce(nullif(p ->> 'servicos', ''), servicos), oficina = coalesce(nullif(p ->> 'oficina', ''), oficina),
    mecanico = coalesce(nullif(p ->> 'mecanico', ''), mecanico),
    mao_obra = coalesce(nullif(p ->> 'mao_obra', '')::numeric, mao_obra), responsavel_custo = v_resp,
    total = v_total, conta_pagar_id = v_conta, cobranca_id = v_cob
  where id = p_id;

  perform set_config('viploc.km_origem', 'os', true);
  update public.motos set km_atual = v_km where id = o.moto_id and km_atual < v_km;
  perform set_config('viploc.km_origem', '', true);
  perform public.moto_sair_manutencao(o.moto_id);
  perform public.auditar('ordens_servico', p_id::text, 'motos', o.moto_id::text, 'os',
    o.numero || ' concluída — total ' || to_char(v_total, 'FM999G999G990D00') || case when v_resp = 'cliente' then ' (cobrado do cliente)' else '' end);
  return jsonb_build_object('total', v_total, 'conta_pagar_id', v_conta, 'cobranca_id', v_cob);
end;
$$;

create or replace function public.os_cancelar(p_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.ordens_servico;
begin
  perform public.exigir('manutencao', 'editar');
  if length(trim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Informe o motivo.' using errcode = 'P0001';
  end if;
  select * into o from public.ordens_servico where id = p_id for update;
  if o.status not in ('agendada', 'aberta') then
    raise exception 'Esta OS já foi encerrada.' using errcode = 'P0001';
  end if;
  update public.ordens_servico set status = 'cancelada', cancelada_motivo = p_motivo where id = p_id;
  perform public.moto_sair_manutencao(o.moto_id);
end;
$$;

-- ---------------------------------------------------------------------
--  Previsão das revisões (o que vencer primeiro: km ou data)
-- ---------------------------------------------------------------------
create or replace function public.manutencao_previsao_base(p_moto uuid default null)
returns table (
  moto_id uuid, placa text, modelo text, status public.moto_status, km_atual integer, plano_id uuid, item text,
  ultimo_km integer, ultima_data date, proximo_km integer, proxima_data date, km_restante integer, dias_restantes integer,
  situacao text, cliente_nome text, cliente_telefone text
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  return query
  with base as (
    select m.id as mid, m.placa as mplaca, (m.marca || ' ' || m.modelo) as mmodelo, m.status as mstatus, m.km_atual as mkm,
           pm.id as pid, pm.item as pitem, pm.intervalo_km, pm.intervalo_dias, pm.alerta_km, pm.alerta_dias,
           ult.km as u_km, ult.data as u_data,
           ini.km as i_km, ini.data as i_data
    from public.motos m
    join public.planos_manutencao pm on pm.ativo
      and (pm.modelo = '' or lower(m.marca || ' ' || m.modelo) like '%' || lower(trim(pm.modelo)) || '%')
    left join lateral (
      select coalesce(o.km_saida, o.km) as km, o.saida::date as data
      from public.os_itens i join public.ordens_servico o on o.id = i.os_id
      where i.plano_id = pm.id and o.moto_id = m.id and o.status = 'concluida'
      order by o.saida desc limit 1
    ) ult on true
    left join lateral (
      select k.km, k.data from public.moto_km k where k.moto_id = m.id order by k.criado_em asc limit 1
    ) ini on true
    where m.excluido_em is null and m.status <> 'vendida' and (p_moto is null or m.id = p_moto)
  ), calc as (
    select b.*,
      case when b.intervalo_km is not null then coalesce(b.u_km, b.i_km, 0) + b.intervalo_km end as prox_km,
      case when b.intervalo_dias is not null then coalesce(b.u_data, b.i_data, public.hoje()) + b.intervalo_dias end as prox_data
    from base b
  )
  select c.mid, c.mplaca, c.mmodelo, c.mstatus, c.mkm, c.pid, c.pitem, c.u_km, c.u_data, c.prox_km, c.prox_data,
         c.prox_km - c.mkm, c.prox_data - public.hoje(),
         case
           when (c.prox_km is not null and c.prox_km - c.mkm <= 0) or (c.prox_data is not null and c.prox_data - public.hoje() <= 0) then 'vencida'
           when (c.prox_km is not null and c.prox_km - c.mkm <= c.alerta_km) or (c.prox_data is not null and c.prox_data - public.hoje() <= c.alerta_dias) then 'proxima'
           else 'ok'
         end,
         cl.nome, cl.telefone
  from calc c
  left join public.contratos ct on ct.moto_id = c.mid and ct.status in ('ativo', 'suspenso') and ct.excluido_em is null
  left join public.clientes cl on cl.id = ct.cliente_id
  order by 14 desc, coalesce(c.prox_km - c.mkm, 999999), coalesce(c.prox_data - public.hoje(), 999999);
end;
$$;

-- Versão chamada pelo painel (confere o perfil).
create or replace function public.manutencao_previsao(p_moto uuid default null)
returns table (
  moto_id uuid, placa text, modelo text, status public.moto_status, km_atual integer, plano_id uuid, item text,
  ultimo_km integer, ultima_data date, proximo_km integer, proxima_data date, km_restante integer, dias_restantes integer,
  situacao text, cliente_nome text, cliente_telefone text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.pode('manutencao', 'ver') or public.pode('frota', 'ver')) then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
  return query select * from public.manutencao_previsao_base(p_moto);
end;
$$;

-- ---------------------------------------------------------------------
--  Multas de trânsito (o sinistro é uma OS do tipo "sinistro")
-- ---------------------------------------------------------------------
create table public.multas (
  id uuid primary key default gen_random_uuid(),
  moto_id uuid not null references public.motos (id) on delete restrict,
  contrato_id uuid references public.contratos (id),
  cliente_id uuid references public.clientes (id),
  data_infracao date not null,
  auto_infracao text not null default '',
  descricao text not null check (length(trim(descricao)) >= 3),
  pontos integer check (pontos is null or pontos >= 0),
  valor numeric(12, 2) not null check (valor > 0),
  vencimento date,
  arquivo_path text,
  status text not null default 'pendente' check (status in ('pendente', 'repassada', 'paga', 'cancelada')),
  cobranca_id uuid references public.cobrancas (id),
  conta_pagar_id uuid references public.contas_pagar (id),
  cancelada_motivo text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index multas_moto on public.multas (moto_id, data_infracao desc);
create trigger multas_atualizado before update on public.multas for each row execute function public.tocar_atualizado_em();
create trigger multas_auditoria after insert or update on public.multas
  for each row execute function public.trg_auditoria('motos', 'moto_id');

-- Registra a multa e descobre quem estava com a moto no dia da infração.
create or replace function public.multa_registrar(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_moto uuid := (p ->> 'moto_id')::uuid;
  v_data date := (p ->> 'data_infracao')::date;
  ct public.contratos;
  v_id uuid;
begin
  if not (public.pode('frota', 'editar') or public.pode('contratos', 'editar')) then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
  if v_data is null or v_data > public.hoje() then
    raise exception 'Informe a data da infração.' using errcode = 'P0001';
  end if;
  select * into ct from public.contratos
  where moto_id = v_moto and excluido_em is null and liberado_em is not null
    and liberado_em::date <= v_data and (encerrado_em is null or encerrado_em::date >= v_data)
  order by liberado_em desc limit 1;
  insert into public.multas (moto_id, contrato_id, cliente_id, data_infracao, auto_infracao, descricao, pontos, valor, vencimento, arquivo_path)
  values (v_moto, ct.id, ct.cliente_id, v_data, coalesce(p ->> 'auto_infracao', ''), p ->> 'descricao',
          nullif(p ->> 'pontos', '')::int, (p ->> 'valor')::numeric, nullif(p ->> 'vencimento', '')::date, nullif(p ->> 'arquivo_path', ''))
  returning id into v_id;
  if ct.id is not null then
    insert into public.cliente_ocorrencias (cliente_id, contrato_id, tipo, data, descricao, valor)
    values (ct.cliente_id, ct.id, 'multa', v_data, 'Multa: ' || (p ->> 'descricao'), (p ->> 'valor')::numeric);
  end if;
  return v_id;
end;
$$;

-- Repassa ao cliente (cobrança no contrato) e/ou lança o pagamento ao órgão em contas a pagar.
create or replace function public.multa_acao(p_id uuid, p_acao text, p_motivo text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  mu public.multas;
  v_id uuid;
begin
  select * into mu from public.multas where id = p_id for update;
  if mu.id is null then
    raise exception 'Multa não encontrada.' using errcode = 'P0001';
  end if;
  if p_acao = 'repassar' then
    perform public.exigir('financeiro', 'criar');
    if mu.contrato_id is null then
      raise exception 'Não há contrato com esta moto na data da infração.' using errcode = 'P0001';
    end if;
    if mu.cobranca_id is not null then
      raise exception 'Esta multa já foi repassada.' using errcode = 'P0001';
    end if;
    insert into public.cobrancas (contrato_id, cliente_id, tipo, descricao, vencimento, valor, categoria_id, observacao)
    values (mu.contrato_id, mu.cliente_id, 'multa', 'Multa de trânsito ' || to_char(mu.data_infracao, 'DD/MM/YYYY'),
            greatest(coalesce(mu.vencimento, public.hoje() + 7), public.hoje()), mu.valor,
            (select id from public.categorias_financeiras where nome = 'Multa repassada'), mu.descricao)
    returning id into v_id;
    perform public.recalcular_cobranca(v_id);
    update public.multas set cobranca_id = v_id, status = case when status = 'pendente' then 'repassada' else status end where id = p_id;
  elsif p_acao = 'conta_pagar' then
    perform public.exigir('financeiro', 'criar');
    if mu.conta_pagar_id is not null then
      raise exception 'Esta multa já está em contas a pagar.' using errcode = 'P0001';
    end if;
    insert into public.contas_pagar (descricao, categoria_id, fornecedor, moto_id, valor, vencimento, observacao)
    values ('Multa ' || coalesce(nullif(mu.auto_infracao, ''), to_char(mu.data_infracao, 'DD/MM/YYYY')) || ' — ' || (select placa from public.motos where id = mu.moto_id),
            (select id from public.categorias_financeiras where nome = 'Outras despesas' and tipo = 'despesa'), 'Órgão de trânsito', mu.moto_id,
            mu.valor, coalesce(mu.vencimento, public.hoje()), mu.descricao)
    returning id into v_id;
    update public.multas set conta_pagar_id = v_id, status = 'paga' where id = p_id;
  elsif p_acao = 'cancelar' then
    if not public.eh_gerencia() then
      raise exception 'Só gerente ou administrador cancela multas.' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_motivo, ''))) < 5 then
      raise exception 'Informe o motivo.' using errcode = 'P0001';
    end if;
    update public.multas set status = 'cancelada', cancelada_motivo = p_motivo where id = p_id;
  else
    raise exception 'Ação inválida.' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  RLS
-- ---------------------------------------------------------------------
alter table public.moto_km enable row level security;
alter table public.planos_manutencao enable row level security;
alter table public.ordens_servico enable row level security;
alter table public.os_itens enable row level security;
alter table public.os_fotos enable row level security;
alter table public.multas enable row level security;

create policy "km ver" on public.moto_km for select using (public.pode('frota', 'ver') or public.pode('manutencao', 'ver'));

create policy "planos ver" on public.planos_manutencao for select using (public.eh_equipe());
create policy "planos criar" on public.planos_manutencao for insert with check (public.pode('configuracoes', 'editar') or public.eh_gerencia());
create policy "planos editar" on public.planos_manutencao for update using (public.pode('configuracoes', 'editar') or public.eh_gerencia())
  with check (public.pode('configuracoes', 'editar') or public.eh_gerencia());

create policy "os ver" on public.ordens_servico for select using (public.pode('manutencao', 'ver') or public.pode('frota', 'ver'));
-- Campos descritivos podem ser editados com a OS aberta; status e valores só pelas funções.
create policy "os editar" on public.ordens_servico for update using (public.pode('manutencao', 'editar') and status in ('agendada', 'aberta'))
  with check (public.pode('manutencao', 'editar') and status in ('agendada', 'aberta'));

create policy "os itens ver" on public.os_itens for select using (public.pode('manutencao', 'ver') or public.pode('frota', 'ver'));
create policy "os itens criar" on public.os_itens for insert with check (public.pode('manutencao', 'editar') and public.os_editavel(os_id));
create policy "os itens editar" on public.os_itens for update using (public.pode('manutencao', 'editar') and public.os_editavel(os_id))
  with check (public.pode('manutencao', 'editar') and public.os_editavel(os_id));
create policy "os itens excluir" on public.os_itens for delete using (public.pode('manutencao', 'editar') and public.os_editavel(os_id));

create policy "os fotos ver" on public.os_fotos for select using (public.pode('manutencao', 'ver') or public.pode('frota', 'ver'));
create policy "os fotos criar" on public.os_fotos for insert with check (public.pode('manutencao', 'editar') and public.os_editavel(os_id));
create policy "os fotos excluir" on public.os_fotos for delete using (public.pode('manutencao', 'editar') and public.os_editavel(os_id));

create policy "multas ver" on public.multas for select using (public.pode('frota', 'ver') or public.pode('contratos', 'ver'));
create policy "multas editar" on public.multas for update using ((public.pode('frota', 'editar') or public.pode('contratos', 'editar')) and status = 'pendente')
  with check ((public.pode('frota', 'editar') or public.pode('contratos', 'editar')) and status = 'pendente');

-- Bloqueia mudanças de status/valores direto na tabela (só pelas funções).
create or replace function public.os_proteger()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') and (
       new.status is distinct from old.status or new.total is distinct from old.total
       or new.conta_pagar_id is distinct from old.conta_pagar_id or new.cobranca_id is distinct from old.cobranca_id
       or new.moto_id is distinct from old.moto_id or new.numero is distinct from old.numero) then
    raise exception 'Use as ações da OS para mudar status ou valores.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger ordens_servico_proteger before update on public.ordens_servico for each row execute function public.os_proteger();

create or replace function public.multas_proteger()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') and (
       new.status is distinct from old.status or new.cobranca_id is distinct from old.cobranca_id
       or new.conta_pagar_id is distinct from old.conta_pagar_id or new.moto_id is distinct from old.moto_id
       or new.contrato_id is distinct from old.contrato_id or new.cliente_id is distinct from old.cliente_id) then
    raise exception 'Use as ações da multa para mudar status ou vínculos.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger multas_proteger before update on public.multas for each row execute function public.multas_proteger();
