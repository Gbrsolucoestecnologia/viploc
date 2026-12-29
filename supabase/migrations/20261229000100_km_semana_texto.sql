-- Km por semana passa a aceitar letras e números (ex.: "300", "ilimitado").
alter table public.contratos drop constraint if exists contratos_km_semana_limite_check;
alter table public.contratos alter column km_semana_limite type text using km_semana_limite::text;
alter table public.contratos add constraint contratos_km_semana_limite_check
  check (km_semana_limite is null or length(trim(km_semana_limite)) > 0);

create or replace function public.contrato_criar(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cli public.clientes;
  v_moto public.motos;
  v_fin jsonb := (select financeiro from public.configuracoes where id = 1);
  v_id uuid;
  v_liberado uuid;
begin
  perform public.exigir('contratos', 'criar');
  select * into v_cli from public.clientes where id = (p ->> 'cliente_id')::uuid and excluido_em is null;
  if v_cli.id is null then
    raise exception 'Cliente não encontrado.' using errcode = 'P0001';
  end if;
  if v_cli.status in ('bloqueado', 'inadimplente') then
    if not public.eh_gerencia() then
      raise exception 'Cliente % não pode receber novo contrato sem liberação de um gerente.',
        case v_cli.status when 'bloqueado' then 'bloqueado' else 'inadimplente' end using errcode = 'P0001';
    end if;
    if length(trim(coalesce(p ->> 'cliente_liberado_justificativa', ''))) < 5 then
      raise exception 'Informe a justificativa para liberar este cliente.' using errcode = 'P0001';
    end if;
    v_liberado := auth.uid();
  end if;
  if v_cli.cnh_categoria !~ 'A' then
    raise exception 'O cliente precisa de CNH categoria A cadastrada.' using errcode = 'P0001';
  end if;
  if v_cli.cnh_validade is not null and v_cli.cnh_validade < public.hoje() then
    raise exception 'A CNH do cliente está vencida.' using errcode = 'P0001';
  end if;
  select * into v_moto from public.motos where id = (p ->> 'moto_id')::uuid and excluido_em is null;
  if v_moto.id is null or v_moto.status <> 'disponivel' then
    raise exception 'Escolha uma moto com status Disponível.' using errcode = 'P0001';
  end if;

  insert into public.contratos (
    numero, cliente_id, moto_id, modalidade, caucao, valor_periodo, periodicidade, num_periodos,
    data_inicio, primeiro_vencimento, valor_residual, km_semana_limite, multa_percentual, juros_dia_percentual,
    observacoes, cliente_liberado_por, cliente_liberado_justificativa
  ) values (
    public.proximo_numero('CT'), v_cli.id, v_moto.id, (p ->> 'modalidade')::public.contrato_modalidade,
    coalesce((p ->> 'caucao')::numeric, 0), (p ->> 'valor_periodo')::numeric,
    coalesce((p ->> 'periodicidade')::public.periodicidade, 'semanal'), (p ->> 'num_periodos')::int,
    (p ->> 'data_inicio')::date, (p ->> 'primeiro_vencimento')::date,
    coalesce((p ->> 'valor_residual')::numeric, 0), nullif(trim(p ->> 'km_semana_limite'), ''),
    coalesce(nullif(p ->> 'multa_percentual', '')::numeric, (v_fin ->> 'multa_percentual')::numeric, 0),
    coalesce(nullif(p ->> 'juros_dia_percentual', '')::numeric, (v_fin ->> 'juros_dia_percentual')::numeric, 0),
    coalesce(p ->> 'observacoes', ''), v_liberado, coalesce(p ->> 'cliente_liberado_justificativa', '')
  ) returning id into v_id;

  perform public.auditar('contratos', v_id::text, 'contratos', v_id::text, 'criou', 'Contrato criado como rascunho');
  if v_liberado is not null then
    perform public.auditar('contratos', v_id::text, 'clientes', v_cli.id::text, 'liberou',
      'Cliente ' || v_cli.status || ' liberado para novo contrato: ' || (p ->> 'cliente_liberado_justificativa'));
  end if;
  return v_id;
end;
$$;

-- Edição das condições: só em rascunho ou aguardando aprovação.
create or replace function public.contrato_atualizar(p_id uuid, p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
begin
  perform public.exigir('contratos', 'editar');
  select * into ct from public.contratos where id = p_id for update;
  if ct.status not in ('rascunho', 'aguardando_aprovacao') then
    raise exception 'As condições só podem mudar enquanto o contrato não foi aprovado.' using errcode = 'P0001';
  end if;
  update public.contratos set
    modalidade = coalesce((p ->> 'modalidade')::public.contrato_modalidade, modalidade),
    caucao = coalesce((p ->> 'caucao')::numeric, caucao),
    valor_periodo = coalesce((p ->> 'valor_periodo')::numeric, valor_periodo),
    periodicidade = coalesce((p ->> 'periodicidade')::public.periodicidade, periodicidade),
    num_periodos = coalesce((p ->> 'num_periodos')::int, num_periodos),
    data_inicio = coalesce((p ->> 'data_inicio')::date, data_inicio),
    primeiro_vencimento = coalesce((p ->> 'primeiro_vencimento')::date, primeiro_vencimento),
    valor_residual = coalesce((p ->> 'valor_residual')::numeric, valor_residual),
    km_semana_limite = case when p ? 'km_semana_limite' then nullif(trim(p ->> 'km_semana_limite'), '') else km_semana_limite end,
    multa_percentual = coalesce(nullif(p ->> 'multa_percentual', '')::numeric, multa_percentual),
    juros_dia_percentual = coalesce(nullif(p ->> 'juros_dia_percentual', '')::numeric, juros_dia_percentual),
    observacoes = coalesce(p ->> 'observacoes', observacoes),
    status = 'rascunho'
  where id = p_id;
end;
$$;
