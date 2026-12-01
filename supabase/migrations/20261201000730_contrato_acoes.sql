-- =====================================================================
--  10. Ações do contrato: renegociar (aditivo), trocar a moto, suspender
--  e reativar. Cada ação gera um registro de aditivo.
-- =====================================================================

-- Contrato suspenso continua "em andamento" para a moto.
drop index public.contratos_moto_em_andamento;
create unique index contratos_moto_em_andamento on public.contratos (moto_id)
  where excluido_em is null and status in ('aprovado', 'aguardando_assinatura', 'ativo', 'suspenso');

create table public.contrato_aditivos (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete restrict,
  numero integer not null,
  tipo text not null check (tipo in ('renegociacao', 'troca_moto', 'suspensao', 'reativacao')),
  descricao text not null,
  motivo text not null default '',
  dados jsonb not null default '{}'::jsonb,
  versao_id uuid references public.contrato_versoes (id),
  criado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  unique (contrato_id, numero)
);
create trigger contrato_aditivos_auditoria after insert or update on public.contrato_aditivos
  for each row execute function public.trg_auditoria('contratos', 'contrato_id');

create or replace function public.contrato_novo_aditivo(p_contrato uuid, p_tipo text, p_descricao text, p_motivo text, p_dados jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.contrato_aditivos (contrato_id, numero, tipo, descricao, motivo, dados)
  values (p_contrato, coalesce((select max(numero) from public.contrato_aditivos where contrato_id = p_contrato), 0) + 1,
          p_tipo, p_descricao, coalesce(p_motivo, ''), coalesce(p_dados, '{}'::jsonb))
  returning id into v_id;
  perform public.auditar('contrato_aditivos', v_id::text, 'contratos', p_contrato::text, p_tipo, p_descricao);
  return v_id;
end;
$$;

-- Gera N parcelas a partir de uma data, continuando a numeração do contrato.
create or replace function public.contrato_gerar_parcelas(p_contrato uuid, p_qtd integer, p_valor numeric, p_periodicidade public.periodicidade,
                                                          p_primeiro date, p_extra numeric default 0)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_base int;
  v_total int;
  v_extra_cada numeric;
  v_resto numeric;
  i int;
  v_cat uuid;
begin
  select * into ct from public.contratos where id = p_contrato;
  select count(*) into v_base from public.cobrancas where contrato_id = p_contrato and tipo = 'parcela' and status <> 'cancelada';
  v_total := v_base + p_qtd;
  v_extra_cada := round(coalesce(p_extra, 0) / p_qtd, 2);
  v_resto := coalesce(p_extra, 0) - v_extra_cada * p_qtd;
  v_cat := (select id from public.categorias_financeiras where tipo = 'receita' and nome =
             case when ct.modalidade = 'venda_parcelada' then 'Venda de moto' else 'Locação' end);
  for i in 1..p_qtd loop
    insert into public.cobrancas (contrato_id, cliente_id, tipo, numero_parcela, total_parcelas, descricao, vencimento, valor, categoria_id)
    values (p_contrato, ct.cliente_id, 'parcela', v_base + i, v_total, 'Parcela ' || (v_base + i) || '/' || v_total,
            case p_periodicidade
              when 'semanal' then p_primeiro + (i - 1) * 7
              when 'quinzenal' then p_primeiro + (i - 1) * 14
              else (p_primeiro + make_interval(months => i - 1))::date
            end,
            p_valor + v_extra_cada + case when i = p_qtd then v_resto else 0 end, v_cat);
  end loop;
  update public.cobrancas set total_parcelas = v_total
  where contrato_id = p_contrato and tipo = 'parcela' and status <> 'cancelada';
end;
$$;

-- Renegociação: cancela as parcelas em aberto (sem pagamento) e gera o novo
-- cronograma. Opcionalmente inclui o saldo vencido nas novas parcelas.
create or replace function public.contrato_renegociar(p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_qtd int := nullif(p ->> 'num_parcelas', '')::int;
  v_valor numeric := nullif(p ->> 'valor_periodo', '')::numeric;
  v_per public.periodicidade;
  v_primeiro date := nullif(p ->> 'proximo_vencimento', '')::date;
  v_incluir boolean := coalesce((p ->> 'incluir_vencidas')::boolean, false);
  v_motivo text := coalesce(p ->> 'motivo', '');
  v_canceladas int;
  v_vencido numeric := 0;
  v_residual numeric;
  v_antes jsonb;
begin
  if not public.eh_gerencia() then
    raise exception 'Só gerente ou administrador renegocia contratos.' using errcode = '42501';
  end if;
  select * into ct from public.contratos where id = p_id and excluido_em is null for update;
  if ct.status <> 'ativo' then
    raise exception 'Só contratos ativos podem ser renegociados.' using errcode = 'P0001';
  end if;
  if v_qtd is null or v_qtd < 1 or v_qtd > 600 or v_valor is null or v_valor <= 0 then
    raise exception 'Informe o número de parcelas e o novo valor.' using errcode = 'P0001';
  end if;
  if v_primeiro is null or v_primeiro < public.hoje() then
    raise exception 'O próximo vencimento não pode ser no passado.' using errcode = 'P0001';
  end if;
  if length(trim(v_motivo)) < 5 then
    raise exception 'Informe o motivo da renegociação.' using errcode = 'P0001';
  end if;
  v_per := coalesce(nullif(p ->> 'periodicidade', '')::public.periodicidade, ct.periodicidade);
  v_residual := coalesce(nullif(p ->> 'valor_residual', '')::numeric, ct.valor_residual);
  v_antes := jsonb_build_object('valor_periodo', ct.valor_periodo, 'periodicidade', ct.periodicidade, 'num_periodos', ct.num_periodos,
                                'valor_residual', ct.valor_residual);

  if v_incluir then
    select coalesce(sum(valor), 0) into v_vencido from public.cobrancas
    where contrato_id = p_id and tipo = 'parcela' and status = 'vencida' and valor_pago = 0;
  end if;
  update public.cobrancas set status = 'cancelada', cancelada_motivo = 'Renegociação: ' || v_motivo
  where contrato_id = p_id and tipo = 'parcela' and valor_pago = 0
    and (status = 'pendente' or (v_incluir and status = 'vencida'));
  get diagnostics v_canceladas = row_count;
  if v_canceladas = 0 and not v_incluir then
    raise exception 'Não há parcelas futuras em aberto para renegociar.' using errcode = 'P0001';
  end if;

  perform public.contrato_gerar_parcelas(p_id, v_qtd, v_valor, v_per, v_primeiro, v_vencido);
  update public.contratos set valor_periodo = v_valor, periodicidade = v_per, valor_residual = v_residual,
    num_periodos = (select count(*) from public.cobrancas where contrato_id = p_id and tipo = 'parcela' and status <> 'cancelada')
  where id = p_id;
  perform public.atualizar_status_cliente(ct.cliente_id);

  return public.contrato_novo_aditivo(p_id, 'renegociacao',
    'Renegociação: ' || v_canceladas || ' parcela(s) em aberto substituída(s) por ' || v_qtd || ' parcela(s) ' || v_per || '(is) de '
      || to_char(v_valor, 'FM999G999G990D00') || ' a partir de ' || to_char(v_primeiro, 'DD/MM/YYYY')
      || case when v_vencido > 0 then ', incluindo ' || to_char(v_vencido, 'FM999G999G990D00') || ' de parcelas vencidas' else '' end
      || case when v_residual is distinct from ct.valor_residual then '. Valor residual: ' || to_char(v_residual, 'FM999G999G990D00') else '' end || '.',
    v_motivo,
    jsonb_build_object('antes', v_antes, 'depois', jsonb_build_object('valor_periodo', v_valor, 'periodicidade', v_per, 'num_parcelas', v_qtd,
      'valor_residual', v_residual, 'proximo_vencimento', v_primeiro, 'vencido_incluido', v_vencido, 'canceladas', v_canceladas)));
end;
$$;

-- Troca da moto (substituição definitiva ou moto reserva).
create or replace function public.contrato_trocar_moto(p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_antiga public.motos;
  v_nova public.motos;
  v_motivo text := coalesce(p ->> 'motivo', '');
  v_status_antiga public.moto_status := coalesce(nullif(p ->> 'status_antiga', ''), 'disponivel')::public.moto_status;
  v_km_dev int := nullif(p ->> 'km_devolvida', '')::int;
begin
  perform public.exigir('contratos', 'editar');
  if length(trim(v_motivo)) < 5 then
    raise exception 'Informe o motivo da troca.' using errcode = 'P0001';
  end if;
  if v_status_antiga not in ('disponivel', 'parada') then
    raise exception 'A moto devolvida fica Disponível ou Parada (para manutenção, abra uma OS).' using errcode = 'P0001';
  end if;
  select * into ct from public.contratos where id = p_id and excluido_em is null for update;
  if ct.status not in ('aprovado', 'aguardando_assinatura', 'ativo', 'suspenso') then
    raise exception 'A moto só pode ser trocada em contratos aprovados ou ativos.' using errcode = 'P0001';
  end if;
  select * into v_nova from public.motos where id = (p ->> 'nova_moto_id')::uuid and excluido_em is null for update;
  if v_nova.id is null or v_nova.status <> 'disponivel' then
    raise exception 'Escolha uma moto com status Disponível.' using errcode = 'P0001';
  end if;
  select * into v_antiga from public.motos where id = ct.moto_id for update;
  if v_km_dev is not null and v_km_dev < v_antiga.km_atual then
    raise exception 'O km da moto devolvida não pode ser menor que o atual (% km).', v_antiga.km_atual using errcode = 'P0001';
  end if;

  perform set_config('viploc.km_origem', 'troca', true);
  update public.motos set status = v_status_antiga, status_anterior = null, km_atual = greatest(km_atual, coalesce(v_km_dev, 0))
  where id = v_antiga.id and status <> 'manutencao';
  update public.motos set status_anterior = v_status_antiga, km_atual = greatest(km_atual, coalesce(v_km_dev, 0))
  where id = v_antiga.id and status = 'manutencao';
  update public.motos set status = case when ct.status in ('ativo', 'suspenso') then 'alugada' else 'reservada' end::public.moto_status,
    km_atual = greatest(km_atual, coalesce(nullif(p ->> 'km_entregue', '')::int, 0))
  where id = v_nova.id;
  perform set_config('viploc.km_origem', '', true);
  update public.contratos set moto_id = v_nova.id where id = p_id;

  return public.contrato_novo_aditivo(p_id, 'troca_moto',
    case when coalesce((p ->> 'reserva')::boolean, false) then 'Moto reserva: ' else 'Troca de moto: ' end
      || v_antiga.placa || ' (' || v_antiga.marca || ' ' || v_antiga.modelo || ') substituída por '
      || v_nova.placa || ' (' || v_nova.marca || ' ' || v_nova.modelo || ').',
    v_motivo,
    jsonb_build_object('de', jsonb_build_object('id', v_antiga.id, 'placa', v_antiga.placa, 'km', coalesce(v_km_dev, v_antiga.km_atual)),
                       'para', jsonb_build_object('id', v_nova.id, 'placa', v_nova.placa, 'km', greatest(v_nova.km_atual, coalesce(nullif(p ->> 'km_entregue', '')::int, 0))),
                       'reserva', coalesce((p ->> 'reserva')::boolean, false)));
end;
$$;

-- Suspensão: pausa as cobranças futuras (sem pagamento). Na reativação,
-- as mesmas parcelas voltam a partir da nova data.
create or replace function public.contrato_suspender(p_id uuid, p_motivo text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_n int;
begin
  if not public.eh_gerencia() then
    raise exception 'Só gerente ou administrador suspende contratos.' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Informe o motivo da suspensão.' using errcode = 'P0001';
  end if;
  select * into ct from public.contratos where id = p_id and excluido_em is null for update;
  if ct.status <> 'ativo' then
    raise exception 'Só contratos ativos podem ser suspensos.' using errcode = 'P0001';
  end if;
  update public.cobrancas set status = 'cancelada', cancelada_motivo = 'Suspensão: ' || p_motivo
  where contrato_id = p_id and tipo = 'parcela' and status = 'pendente' and valor_pago = 0 and vencimento >= public.hoje();
  get diagnostics v_n = row_count;
  update public.contratos set status = 'suspenso' where id = p_id;
  return public.contrato_novo_aditivo(p_id, 'suspensao',
    'Contrato suspenso: ' || v_n || ' parcela(s) futura(s) pausada(s).', p_motivo,
    jsonb_build_object('parcelas_suspensas', v_n, 'valor_periodo', ct.valor_periodo, 'periodicidade', ct.periodicidade, 'desde', public.hoje()));
end;
$$;

create or replace function public.contrato_reativar(p_id uuid, p_proximo_vencimento date, p_observacao text default '')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_susp public.contrato_aditivos;
  v_n int;
begin
  perform public.exigir('contratos', 'editar');
  select * into ct from public.contratos where id = p_id and excluido_em is null for update;
  if ct.status <> 'suspenso' then
    raise exception 'O contrato não está suspenso.' using errcode = 'P0001';
  end if;
  if p_proximo_vencimento is null or p_proximo_vencimento < public.hoje() then
    raise exception 'Informe o próximo vencimento (hoje ou depois).' using errcode = 'P0001';
  end if;
  select * into v_susp from public.contrato_aditivos where contrato_id = p_id and tipo = 'suspensao' order by numero desc limit 1;
  v_n := coalesce((v_susp.dados ->> 'parcelas_suspensas')::int, 0);
  if v_n > 0 then
    perform public.contrato_gerar_parcelas(p_id, v_n, ct.valor_periodo, ct.periodicidade, p_proximo_vencimento);
  end if;
  update public.contratos set status = 'ativo' where id = p_id;
  perform public.rotina_cobrancas_contrato(p_id);
  return public.contrato_novo_aditivo(p_id, 'reativacao',
    'Contrato reativado: ' || v_n || ' parcela(s) retomada(s) a partir de ' || to_char(p_proximo_vencimento, 'DD/MM/YYYY') || '.',
    coalesce(p_observacao, ''), jsonb_build_object('parcelas', v_n, 'proximo_vencimento', p_proximo_vencimento,
      'dias_suspenso', public.hoje() - coalesce((v_susp.dados ->> 'desde')::date, public.hoje())));
end;
$$;

-- Encerramento: agora aceita contrato suspenso e exige conferir o patrimônio emprestado.
create or replace function public.contrato_encerrar(p_id uuid, p_tipo text, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_vist public.vistorias;
  v_caucao_paga numeric;
  v_retida numeric := 0;
  v_itens text;
begin
  perform public.exigir('contratos', 'editar');
  if p_tipo not in ('encerrado', 'rescindido') then
    raise exception 'Tipo inválido.' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Informe o motivo.' using errcode = 'P0001';
  end if;
  select * into ct from public.contratos where id = p_id for update;
  if ct.status in ('encerrado', 'quitado', 'rescindido') then
    raise exception 'Este contrato já foi encerrado.' using errcode = 'P0001';
  end if;
  if p_tipo = 'rescindido' and not public.eh_gerencia() then
    raise exception 'Só gerente ou administrador pode rescindir.' using errcode = '42501';
  end if;
  select string_agg(numero, ', ') into v_itens from public.patrimonio where contrato_id = p_id;
  if v_itens is not null then
    raise exception 'Confira os itens de patrimônio com o cliente (%): marque como devolvido ou não devolvido.', v_itens using errcode = 'P0001';
  end if;

  if ct.status in ('ativo', 'suspenso') then
    select * into v_vist from public.vistorias where contrato_id = p_id and tipo = 'devolucao' and concluida;
    if v_vist.id is null then
      raise exception 'Faça a vistoria de devolução antes de encerrar.' using errcode = 'P0001';
    end if;
    select coalesce(sum(valor_pago), 0) into v_caucao_paga from public.cobrancas
      where contrato_id = p_id and tipo = 'caucao';
    v_retida := least(v_caucao_paga, v_vist.valor_avarias);
    if v_vist.valor_avarias > v_caucao_paga then
      insert into public.cobrancas (contrato_id, cliente_id, tipo, descricao, vencimento, valor, categoria_id)
      values (p_id, ct.cliente_id, 'avaria', 'Avarias na devolução', public.hoje(), v_vist.valor_avarias - v_caucao_paga,
              (select id from public.categorias_financeiras where nome = 'Avaria cobrada'));
    end if;
    update public.contratos set caucao_retida = v_retida, caucao_a_devolver = v_caucao_paga - v_retida where id = p_id;
    perform set_config('viploc.km_origem', 'vistoria', true);
    update public.motos set status = 'disponivel', km_atual = greatest(km_atual, v_vist.km) where id = ct.moto_id and status <> 'manutencao';
    update public.motos set status_anterior = 'disponivel', km_atual = greatest(km_atual, v_vist.km) where id = ct.moto_id and status = 'manutencao';
    perform set_config('viploc.km_origem', '', true);
  elsif ct.status in ('aprovado', 'aguardando_assinatura') then
    update public.motos set status = 'disponivel' where id = ct.moto_id and status = 'reservada';
  end if;

  update public.cobrancas set status = 'cancelada', cancelada_motivo = 'Contrato ' || p_tipo || ': ' || p_motivo
  where contrato_id = p_id and status = 'pendente' and tipo in ('parcela', 'residual');

  update public.contratos set status = p_tipo::public.contrato_status, encerrado_em = now(), encerramento_motivo = p_motivo
  where id = p_id;
  perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, p_tipo,
    case p_tipo when 'encerrado' then 'Contrato encerrado: ' else 'Contrato rescindido: ' end || p_motivo);
  return jsonb_build_object('caucao_retida', v_retida, 'caucao_a_devolver', coalesce(v_caucao_paga, 0) - v_retida);
end;
$$;

-- Liga o PDF gerado ao aditivo.
create or replace function public.aditivo_vincular_versao(p_aditivo uuid, p_versao uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir('contratos', 'editar');
  update public.contrato_aditivos a set versao_id = p_versao
  where a.id = p_aditivo and exists (select 1 from public.contrato_versoes v where v.id = p_versao and v.contrato_id = a.contrato_id);
end;
$$;

alter table public.contrato_aditivos enable row level security;
create policy "aditivos ver" on public.contrato_aditivos for select using (public.pode('contratos', 'ver'));
