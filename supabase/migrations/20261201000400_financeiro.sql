-- =====================================================================
--  04. Contas a pagar e caixa do dia
-- =====================================================================

create table public.contas_pagar (
  id uuid primary key default gen_random_uuid(),
  descricao text not null check (length(trim(descricao)) >= 3),
  categoria_id uuid references public.categorias_financeiras (id),
  fornecedor text not null default '',
  moto_id uuid references public.motos (id),
  valor numeric(12, 2) not null check (valor > 0),
  vencimento date not null,
  status text not null default 'aberta' check (status in ('aberta', 'paga', 'cancelada')),
  pago_em date,
  pago_valor numeric(12, 2),
  forma public.pagamento_forma,
  comprovante_path text,
  recorrente boolean not null default false,
  recorrencia_origem uuid references public.contas_pagar (id),
  observacao text not null default '',
  cancelada_motivo text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index contas_pagar_vencimento on public.contas_pagar (vencimento) where status = 'aberta';
create index contas_pagar_moto on public.contas_pagar (moto_id);
create trigger contas_pagar_atualizado before update on public.contas_pagar for each row execute function public.tocar_atualizado_em();
create trigger contas_pagar_auditoria after insert or update on public.contas_pagar
  for each row execute function public.trg_auditoria('financeiro', 'id');

create table public.caixa_sessoes (
  id uuid primary key default gen_random_uuid(),
  aberto_em timestamptz not null default now(),
  aberto_por uuid references public.profiles (id) default auth.uid(),
  saldo_inicial numeric(12, 2) not null default 0,
  fechado_em timestamptz,
  fechado_por uuid references public.profiles (id),
  dinheiro_contado numeric(12, 2),
  dinheiro_calculado numeric(12, 2),
  diferenca numeric(12, 2),
  observacao text not null default ''
);
-- Só um caixa aberto por vez.
create unique index caixa_um_aberto on public.caixa_sessoes ((true)) where fechado_em is null;

create table public.caixa_movimentos (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references public.caixa_sessoes (id),
  tipo text not null check (tipo in ('entrada', 'saida')),
  forma public.pagamento_forma not null,
  valor numeric(12, 2) not null check (valor > 0),
  descricao text not null,
  categoria_id uuid references public.categorias_financeiras (id),
  pagamento_id uuid references public.pagamentos (id),
  conta_pagar_id uuid references public.contas_pagar (id),
  estorno_de uuid references public.caixa_movimentos (id),
  criado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index on public.caixa_movimentos (sessao_id);
create trigger caixa_movimentos_auditoria after insert on public.caixa_movimentos
  for each row execute function public.trg_auditoria('financeiro', 'sessao_id');

create or replace function public.caixa_aberto()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.caixa_sessoes where fechado_em is null limit 1;
$$;

create or replace function public.caixa_abrir(p_saldo_inicial numeric)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  perform public.exigir('financeiro', 'criar');
  if public.caixa_aberto() is not null then
    raise exception 'Já existe um caixa aberto. Feche-o antes de abrir outro.' using errcode = 'P0001';
  end if;
  insert into public.caixa_sessoes (saldo_inicial) values (coalesce(p_saldo_inicial, 0)) returning id into v_id;
  perform public.auditar('caixa_sessoes', v_id::text, 'financeiro', v_id::text, 'abriu', 'Caixa aberto com ' || to_char(coalesce(p_saldo_inicial, 0), 'FM999G999G990D00'));
  return v_id;
end;
$$;

create or replace function public.caixa_movimentar(p_tipo text, p_forma public.pagamento_forma, p_valor numeric, p_descricao text, p_categoria uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sessao uuid := public.caixa_aberto();
  v_id uuid;
begin
  perform public.exigir('financeiro', 'criar');
  if v_sessao is null then
    raise exception 'Abra o caixa antes de lançar movimentos.' using errcode = 'P0001';
  end if;
  if coalesce(p_valor, 0) <= 0 or length(trim(coalesce(p_descricao, ''))) < 3 then
    raise exception 'Informe valor e descrição.' using errcode = 'P0001';
  end if;
  insert into public.caixa_movimentos (sessao_id, tipo, forma, valor, descricao, categoria_id)
  values (v_sessao, p_tipo, p_forma, p_valor, p_descricao, p_categoria) returning id into v_id;
  return v_id;
end;
$$;

-- Pagamento recebido entra no caixa aberto (se houver).
create or replace function public.caixa_lancar_pagamento(p_pagamento uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pg public.pagamentos;
  v_sessao uuid := public.caixa_aberto();
begin
  if v_sessao is null then
    return;
  end if;
  select * into pg from public.pagamentos where id = p_pagamento;
  insert into public.caixa_movimentos (sessao_id, tipo, forma, valor, descricao, categoria_id, pagamento_id)
  select v_sessao, 'entrada', pg.forma, pg.valor, 'Recibo ' || pg.recibo_numero || ' — ' || c.descricao, c.categoria_id, pg.id
  from public.cobrancas c where c.id = pg.cobranca_id;
end;
$$;

create or replace function public.caixa_estornar_pagamento(p_pagamento uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.caixa_movimentos;
  v_sessao uuid := public.caixa_aberto();
begin
  select * into m from public.caixa_movimentos where pagamento_id = p_pagamento and tipo = 'entrada' limit 1;
  if m.id is null or v_sessao is null then
    return;
  end if;
  insert into public.caixa_movimentos (sessao_id, tipo, forma, valor, descricao, pagamento_id, estorno_de)
  values (v_sessao, 'saida', m.forma, m.valor, 'Estorno: ' || m.descricao, p_pagamento, m.id);
end;
$$;

create or replace function public.caixa_resumo(p_sessao uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_id uuid := coalesce(p_sessao, public.caixa_aberto());
  s public.caixa_sessoes;
  v_por_forma jsonb;
  v_dinheiro numeric;
begin
  perform public.exigir('financeiro', 'ver');
  select * into s from public.caixa_sessoes where id = v_id;
  if s.id is null then
    return null;
  end if;
  select coalesce(jsonb_object_agg(forma, jsonb_build_object('entradas', ent, 'saidas', sai)), '{}'::jsonb) into v_por_forma
  from (
    select forma, sum(valor) filter (where tipo = 'entrada') as ent, sum(valor) filter (where tipo = 'saida') as sai
    from public.caixa_movimentos where sessao_id = v_id group by forma
  ) x;
  select s.saldo_inicial + coalesce(sum(case when tipo = 'entrada' then valor else -valor end), 0) into v_dinheiro
  from public.caixa_movimentos where sessao_id = v_id and forma = 'dinheiro';
  return jsonb_build_object(
    'sessao', to_jsonb(s), 'por_forma', v_por_forma, 'dinheiro_esperado', v_dinheiro,
    'entradas', (select coalesce(sum(valor), 0) from public.caixa_movimentos where sessao_id = v_id and tipo = 'entrada'),
    'saidas', (select coalesce(sum(valor), 0) from public.caixa_movimentos where sessao_id = v_id and tipo = 'saida')
  );
end;
$$;

create or replace function public.caixa_fechar(p_dinheiro_contado numeric, p_observacao text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := public.caixa_aberto();
  v_esperado numeric;
begin
  perform public.exigir('financeiro', 'criar');
  if v_id is null then
    raise exception 'Não há caixa aberto.' using errcode = 'P0001';
  end if;
  v_esperado := (public.caixa_resumo(v_id) ->> 'dinheiro_esperado')::numeric;
  update public.caixa_sessoes set fechado_em = now(), fechado_por = auth.uid(), dinheiro_contado = p_dinheiro_contado,
    dinheiro_calculado = v_esperado, diferenca = p_dinheiro_contado - v_esperado, observacao = coalesce(p_observacao, '')
  where id = v_id;
  perform public.auditar('caixa_sessoes', v_id::text, 'financeiro', v_id::text, 'fechou',
    'Caixa fechado. Diferença: ' || to_char(p_dinheiro_contado - v_esperado, 'FM999G999G990D00'));
  return jsonb_build_object('esperado', v_esperado, 'contado', p_dinheiro_contado, 'diferenca', p_dinheiro_contado - v_esperado);
end;
$$;

-- Baixa de conta a pagar. Recorrente gera a do próximo mês.
create or replace function public.pagar_conta(p_id uuid, p_data date, p_valor numeric, p_forma public.pagamento_forma, p_comprovante text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.contas_pagar;
  v_sessao uuid := public.caixa_aberto();
begin
  perform public.exigir('financeiro', 'editar');
  select * into c from public.contas_pagar where id = p_id for update;
  if c.id is null or c.status <> 'aberta' then
    raise exception 'Esta conta não está em aberto.' using errcode = 'P0001';
  end if;
  update public.contas_pagar set status = 'paga', pago_em = coalesce(p_data, public.hoje()), pago_valor = coalesce(p_valor, c.valor),
    forma = p_forma, comprovante_path = nullif(p_comprovante, '') where id = p_id;
  if v_sessao is not null then
    insert into public.caixa_movimentos (sessao_id, tipo, forma, valor, descricao, categoria_id, conta_pagar_id)
    values (v_sessao, 'saida', p_forma, coalesce(p_valor, c.valor), 'Conta: ' || c.descricao, c.categoria_id, c.id);
  end if;
  if c.recorrente and not exists (select 1 from public.contas_pagar where recorrencia_origem = c.id) then
    insert into public.contas_pagar (descricao, categoria_id, fornecedor, moto_id, valor, vencimento, recorrente, recorrencia_origem, observacao)
    values (c.descricao, c.categoria_id, c.fornecedor, c.moto_id, c.valor, (c.vencimento + interval '1 month')::date, true, c.id, c.observacao);
  end if;
end;
$$;

alter table public.contas_pagar enable row level security;
alter table public.caixa_sessoes enable row level security;
alter table public.caixa_movimentos enable row level security;

create policy "contas pagar ver" on public.contas_pagar for select using (public.pode('financeiro', 'ver'));
create policy "contas pagar criar" on public.contas_pagar for insert with check (public.pode('financeiro', 'criar'));
-- Edição só de contas em aberto; cancelar exige motivo (nada é apagado).
create policy "contas pagar editar" on public.contas_pagar for update using (public.pode('financeiro', 'editar') and status = 'aberta')
  with check (public.pode('financeiro', 'editar') and (status <> 'cancelada' or length(trim(cancelada_motivo)) >= 5));
create policy "caixa ver" on public.caixa_sessoes for select using (public.pode('financeiro', 'ver'));
create policy "caixa movimentos ver" on public.caixa_movimentos for select using (public.pode('financeiro', 'ver'));
