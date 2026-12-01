-- =====================================================================
--  11. Relatórios, DRE, fluxo de caixa projetado, alertas da Fase 2,
--  e-mail diário de resumo, busca global e permissões.
-- =====================================================================

-- Regras de alerta (editáveis em Configurações → Alertas e e-mail)
alter table public.configuracoes add column alertas jsonb not null default jsonb_build_object(
  'moto_parada_dias', 7, 'garantia_dias', 30, 'cnh_dias', 30, 'documentos_dias', 30, 'contrato_terminando_dias', 30, 'resumo_email', true
);
alter table public.profiles add column receber_resumo boolean not null default true;

-- Cada usuário escolhe se recebe o e-mail diário.
create or replace function public.minhas_preferencias(p_receber_resumo boolean)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles set receber_resumo = coalesce(p_receber_resumo, receber_resumo) where id = auth.uid();
$$;

create or replace function public.cfg_alerta(p_chave text, p_padrao integer)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select nullif(alertas ->> p_chave, '')::int from public.configuracoes where id = 1), p_padrao);
$$;

create or replace function public.periodo_ok(p_ini date, p_fim date)
returns void
language plpgsql
immutable
as $$
begin
  if p_ini is null or p_fim is null or p_fim < p_ini then
    raise exception 'Período inválido.' using errcode = 'P0001';
  end if;
  if p_fim - p_ini > 1100 then
    raise exception 'Escolha um período de até 3 anos.' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  Cálculos internos (sem checagem de perfil; não expostos à API)
-- ---------------------------------------------------------------------

-- Ocupação por mês: dias de contrato ativo ÷ dias de moto na frota.
create or replace function public.calc_ocupacao(p_ini date, p_fim date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with meses as (
    select greatest(m::date, p_ini) as ini, least((m + interval '1 month - 1 day')::date, p_fim) as fim, to_char(m, 'YYYY-MM') as mes
    from generate_series(date_trunc('month', p_ini), date_trunc('month', p_fim), interval '1 month') m
  ), frota as (
    select id, coalesce(least(data_aquisicao, criado_em::date), criado_em::date) as desde,
           least(coalesce(excluido_em::date, public.hoje()), case when status = 'vendida' then status_desde::date else public.hoje() end) as ate
    from public.motos
  ), alugueis as (
    select liberado_em::date as desde, coalesce(encerrado_em::date, public.hoje()) as ate
    from public.contratos where liberado_em is not null and excluido_em is null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'mes', x.mes, 'dias_frota', x.df, 'dias_alugados', x.da,
    'ocupacao', case when x.df = 0 then 0 else round(least(x.da, x.df)::numeric * 100 / x.df, 1) end) order by x.mes), '[]'::jsonb)
  from (
    select me.mes,
      (select coalesce(sum(greatest(0, least(f.ate, me.fim) - greatest(f.desde, me.ini) + 1)), 0) from frota f) as df,
      (select coalesce(sum(greatest(0, least(a.ate, me.fim) - greatest(a.desde, me.ini) + 1)), 0) from alugueis a) as da
    from meses me
  ) x;
$$;

-- Rentabilidade por moto no período e acumulada.
create or replace function public.calc_rentabilidade(p_ini date, p_fim date)
returns table (moto_id uuid, placa text, modelo text, status public.moto_status, valor_aquisicao numeric,
               receita_periodo numeric, custos_periodo numeric, lucro_periodo numeric,
               receita_total numeric, custos_total numeric, lucro_total numeric, roi_total numeric, km_periodo integer)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.placa, m.marca || ' ' || m.modelo, m.status, m.valor_aquisicao,
         coalesce(r.periodo, 0), coalesce(c.periodo, 0), coalesce(r.periodo, 0) - coalesce(c.periodo, 0),
         coalesce(r.total, 0), coalesce(c.total, 0), coalesce(r.total, 0) - coalesce(c.total, 0),
         case when coalesce(m.valor_aquisicao, 0) > 0 then round((coalesce(r.total, 0) - coalesce(c.total, 0)) * 100 / m.valor_aquisicao, 1) end,
         coalesce(k.rodado, 0)
  from public.motos m
  left join lateral (
    select sum(pg.valor) filter (where pg.data_pagamento between p_ini and p_fim) as periodo, sum(pg.valor) as total
    from public.pagamentos pg join public.contratos ct on ct.id = pg.contrato_id
    join public.cobrancas cb on cb.id = pg.cobranca_id
    where ct.moto_id = m.id and pg.status = 'confirmado' and cb.tipo <> 'caucao'
  ) r on true
  left join lateral (
    select sum(coalesce(cp.pago_valor, cp.valor)) filter (where cp.pago_em between p_ini and p_fim) as periodo,
           sum(coalesce(cp.pago_valor, cp.valor)) as total
    from public.contas_pagar cp where cp.moto_id = m.id and cp.status = 'paga'
  ) c on true
  left join lateral (
    select max(km) - min(km) as rodado from public.moto_km mk where mk.moto_id = m.id and mk.data between p_ini and p_fim
  ) k on true
  where m.excluido_em is null or r.total is not null or c.total is not null;
$$;

-- ---------------------------------------------------------------------
--  Relatórios (todos com período; exigem o módulo Relatórios)
-- ---------------------------------------------------------------------
create or replace function public.rel_faturamento(p_ini date, p_fim date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.exigir('relatorios', 'ver');
  perform public.periodo_ok(p_ini, p_fim);
  return jsonb_build_object(
    'meses', (
      select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
        'previsto', (select coalesce(sum(valor), 0) from public.cobrancas where status <> 'cancelada' and tipo <> 'caucao'
                       and vencimento between greatest(m::date, p_ini) and least((m + interval '1 month - 1 day')::date, p_fim)),
        'recebido', (select coalesce(sum(pg.valor), 0) from public.pagamentos pg join public.cobrancas cb on cb.id = pg.cobranca_id
                       where pg.status = 'confirmado' and cb.tipo <> 'caucao'
                         and pg.data_pagamento between greatest(m::date, p_ini) and least((m + interval '1 month - 1 day')::date, p_fim))
      ) order by m), '[]'::jsonb)
      from generate_series(date_trunc('month', p_ini), date_trunc('month', p_fim), interval '1 month') m
    ),
    'categorias', (
      select coalesce(jsonb_agg(jsonb_build_object('categoria', categoria, 'valor', valor) order by valor desc), '[]'::jsonb)
      from (select coalesce(cf.nome, 'Sem categoria') as categoria, sum(pg.valor) as valor
            from public.pagamentos pg join public.cobrancas cb on cb.id = pg.cobranca_id
            left join public.categorias_financeiras cf on cf.id = cb.categoria_id
            where pg.status = 'confirmado' and pg.data_pagamento between p_ini and p_fim group by 1) x
    ),
    'formas', (
      select coalesce(jsonb_agg(jsonb_build_object('forma', forma, 'valor', valor) order by valor desc), '[]'::jsonb)
      from (select forma::text, sum(valor) as valor from public.pagamentos
            where status = 'confirmado' and data_pagamento between p_ini and p_fim group by 1) x
    ),
    'caucoes_recebidas', (select coalesce(sum(pg.valor), 0) from public.pagamentos pg join public.cobrancas cb on cb.id = pg.cobranca_id
                          where pg.status = 'confirmado' and cb.tipo = 'caucao' and pg.data_pagamento between p_ini and p_fim)
  );
end;
$$;

create or replace function public.rel_inadimplencia(p_data date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_data date := coalesce(p_data, public.hoje());
begin
  perform public.exigir('relatorios', 'ver');
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.total_vencido desc, x.nome)
    from (
      select cl.id as cliente_id, cl.nome, cl.cpf_mascarado, cl.telefone, cl.status::text as status,
             string_agg(distinct ct.numero, ', ') as contratos,
             sum(c.valor - c.valor_pago) filter (where c.vencimento >= v_data) as a_vencer,
             sum(c.valor - c.valor_pago) filter (where v_data - c.vencimento between 1 and 7) as d1_7,
             sum(c.valor - c.valor_pago) filter (where v_data - c.vencimento between 8 and 15) as d8_15,
             sum(c.valor - c.valor_pago) filter (where v_data - c.vencimento between 16 and 30) as d16_30,
             sum(c.valor - c.valor_pago) filter (where v_data - c.vencimento > 30) as d30,
             coalesce(sum(c.valor - c.valor_pago) filter (where c.vencimento < v_data), 0) as total_vencido,
             min(c.vencimento) filter (where c.vencimento < v_data) as mais_antigo
      from public.cobrancas c
      join public.clientes cl on cl.id = c.cliente_id
      left join public.contratos ct on ct.id = c.contrato_id
      where c.status in ('pendente', 'parcial', 'vencida')
      group by cl.id, cl.nome, cl.cpf_mascarado, cl.telefone, cl.status
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.rel_ocupacao(p_ini date, p_fim date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.exigir('relatorios', 'ver');
  perform public.periodo_ok(p_ini, p_fim);
  return jsonb_build_object(
    'meses', public.calc_ocupacao(p_ini, p_fim),
    'agora', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
              from (select status, count(*) n from public.motos where excluido_em is null group by status) x)
  );
end;
$$;

create or replace function public.rel_rentabilidade(p_ini date, p_fim date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.exigir('relatorios', 'ver');
  if not public.pode('financeiro', 'ver') then
    raise exception 'A rentabilidade usa dados financeiros: seu perfil não tem acesso ao Financeiro.' using errcode = '42501';
  end if;
  perform public.periodo_ok(p_ini, p_fim);
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.lucro_periodo desc) from public.calc_rentabilidade(p_ini, p_fim) r), '[]'::jsonb);
end;
$$;

create or replace function public.rel_manutencao(p_ini date, p_fim date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.pode('relatorios', 'ver') or public.pode('manutencao', 'ver')) then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
  perform public.periodo_ok(p_ini, p_fim);
  return (
    with os as (
      select o.*, m.placa, m.marca || ' ' || m.modelo as modelo,
             round(extract(epoch from (o.saida - o.entrada)) / 86400.0, 1) as dias_parada
      from public.ordens_servico o join public.motos m on m.id = o.moto_id
      where o.status = 'concluida' and o.saida::date between p_ini and p_fim
    ), km as (
      select moto_id, max(km) - min(km) as rodado from public.moto_km where data between p_ini and p_fim group by moto_id
    )
    select jsonb_build_object(
      'total', coalesce((select sum(total) from os), 0),
      'quantidade', (select count(*) from os),
      'tempo_medio_parada', (select round(avg(dias_parada), 1) from os),
      'cobrado_clientes', coalesce((select sum(total) from os where responsavel_custo = 'cliente'), 0),
      'lista', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'numero', numero, 'placa', placa, 'modelo', modelo, 'tipo', tipo,
                'oficina', oficina, 'entrada', entrada, 'saida', saida, 'dias_parada', dias_parada, 'total', total,
                'responsavel_custo', responsavel_custo) order by saida desc) from os), '[]'::jsonb),
      'por_moto', coalesce((select jsonb_agg(to_jsonb(x) order by x.custo desc) from (
          select os.moto_id, os.placa, os.modelo, count(*) as quantidade, sum(os.total) as custo, coalesce(max(km.rodado), 0) as km_rodado,
                 case when coalesce(max(km.rodado), 0) > 0 then round(sum(os.total) / max(km.rodado), 3) end as custo_km,
                 round(sum(os.dias_parada), 1) as dias_parada
          from os left join km on km.moto_id = os.moto_id group by os.moto_id, os.placa, os.modelo) x), '[]'::jsonb),
      'por_tipo', coalesce((select jsonb_agg(jsonb_build_object('tipo', tipo, 'quantidade', n, 'custo', custo) order by custo desc)
          from (select tipo::text, count(*) n, sum(total) custo from os group by 1) x), '[]'::jsonb),
      'por_fornecedor', coalesce((select jsonb_agg(jsonb_build_object('oficina', oficina, 'quantidade', n, 'custo', custo) order by custo desc)
          from (select coalesce(nullif(oficina, ''), 'Não informada') as oficina, count(*) n, sum(total) custo from os group by 1) x), '[]'::jsonb),
      'mais_ocorrencias', coalesce((select jsonb_agg(to_jsonb(x) order by x.quantidade desc) from (
          select m.placa, m.marca || ' ' || m.modelo as modelo, count(*) as quantidade
          from public.ordens_servico o join public.motos m on m.id = o.moto_id
          where o.status <> 'cancelada' and o.tipo in ('corretiva', 'sinistro') and o.criado_em::date between p_ini and p_fim
          group by m.placa, m.marca, m.modelo order by count(*) desc limit 10) x), '[]'::jsonb)
    )
  );
end;
$$;

create or replace function public.rel_contratos(p_ini date, p_fim date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.exigir('relatorios', 'ver');
  perform public.periodo_ok(p_ini, p_fim);
  return jsonb_build_object(
    'ativos', (select count(*) from public.contratos where status = 'ativo' and excluido_em is null),
    'suspensos', (select count(*) from public.contratos where status = 'suspenso' and excluido_em is null),
    'novos', (select count(*) from public.contratos where liberado_em::date between p_ini and p_fim and excluido_em is null),
    'encerrados', (select count(*) from public.contratos where status = 'encerrado' and encerrado_em::date between p_ini and p_fim),
    'rescindidos', (select count(*) from public.contratos where status = 'rescindido' and encerrado_em::date between p_ini and p_fim),
    'quitados', (select count(*) from public.contratos where status = 'quitado' and encerrado_em::date between p_ini and p_fim),
    'lista', coalesce((
      select jsonb_agg(jsonb_build_object('id', ct.id, 'numero', ct.numero, 'cliente', cl.nome, 'placa', m.placa, 'modalidade', ct.modalidade,
        'status', ct.status, 'valor_periodo', ct.valor_periodo, 'liberado_em', ct.liberado_em, 'encerrado_em', ct.encerrado_em,
        'pago', (select coalesce(sum(valor), 0) from public.pagamentos where contrato_id = ct.id and status = 'confirmado'))
        order by ct.liberado_em desc nulls last)
      from public.contratos ct join public.clientes cl on cl.id = ct.cliente_id join public.motos m on m.id = ct.moto_id
      where ct.excluido_em is null and ct.liberado_em is not null
        and (ct.liberado_em::date between p_ini and p_fim or ct.encerrado_em::date between p_ini and p_fim
             or (ct.liberado_em::date <= p_fim and (ct.encerrado_em is null or ct.encerrado_em::date >= p_ini)))
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.rel_clientes(p_ini date, p_fim date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.exigir('relatorios', 'ver');
  perform public.periodo_ok(p_ini, p_fim);
  return jsonb_build_object(
    'novos', (select count(*) from public.clientes where excluido_em is null and criado_em::date between p_ini and p_fim),
    'por_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                   from (select status, count(*) n from public.clientes where excluido_em is null group by status) x),
    'leads_novos', (select count(*) from public.leads where excluido_em is null and criado_em::date between p_ini and p_fim),
    'leads_fechados', (select count(*) from public.leads where excluido_em is null and status = 'fechado' and atualizado_em::date between p_ini and p_fim),
    'lista', coalesce((
      select jsonb_agg(jsonb_build_object('id', cl.id, 'nome', cl.nome, 'cpf', cl.cpf_mascarado, 'telefone', cl.telefone, 'status', cl.status,
        'criado_em', cl.criado_em, 'aplicativos', cl.aplicativos,
        'contratos_ativos', (select count(*) from public.contratos where cliente_id = cl.id and status in ('ativo', 'suspenso') and excluido_em is null),
        'vencido', (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas where cliente_id = cl.id and status in ('vencida', 'parcial') and vencimento < public.hoje()))
        order by cl.nome)
      from public.clientes cl where cl.excluido_em is null
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.rel_patrimonio()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.pode('relatorios', 'ver') or public.pode('patrimonio', 'ver')) then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'por_categoria', coalesce((select jsonb_agg(to_jsonb(x) order by x.categoria) from (
        select categoria, count(*) as quantidade, coalesce(sum(valor_compra), 0) as valor_compra, coalesce(sum(valor_atual), 0) as valor_atual
        from public.v_patrimonio where estado <> 'baixado' group by categoria) x), '[]'::jsonb),
    'lista', coalesce((select jsonb_agg(jsonb_build_object('numero', numero, 'descricao', descricao, 'categoria', categoria, 'estado', estado,
        'localizacao', localizacao, 'responsavel', responsavel, 'data_compra', data_compra, 'valor_compra', valor_compra, 'valor_atual', valor_atual,
        'contrato_numero', contrato_numero, 'cliente_nome', cliente_nome) order by numero) from public.v_patrimonio), '[]'::jsonb)
  );
end;
$$;

-- DRE simplificada (regime de caixa). Caução fica fora do resultado.
create or replace function public.rel_dre(p_ini date, p_fim date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.pode('relatorios', 'ver') and public.pode('financeiro', 'ver')) then
    raise exception 'A DRE exige acesso a Relatórios e Financeiro.' using errcode = '42501';
  end if;
  perform public.periodo_ok(p_ini, p_fim);
  return jsonb_build_object(
    'meses', (select jsonb_agg(to_char(m, 'YYYY-MM') order by m) from generate_series(date_trunc('month', p_ini), date_trunc('month', p_fim), interval '1 month') m),
    'linhas', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', grupo, 'categoria', categoria, 'mes', mes, 'valor', valor))
      from (
        -- Receitas: principal pago por categoria
        select case when cb.tipo = 'caucao' then 'fora' else 'receita' end as grupo,
               coalesce(cf.nome, 'Outras receitas') as categoria, to_char(pg.data_pagamento, 'YYYY-MM') as mes, sum(pg.valor_principal) as valor
        from public.pagamentos pg join public.cobrancas cb on cb.id = pg.cobranca_id
        left join public.categorias_financeiras cf on cf.id = cb.categoria_id
        where pg.status = 'confirmado' and pg.data_pagamento between p_ini and p_fim
        group by 1, 2, 3
        union all
        -- Encargos (multa e juros por atraso)
        select 'receita', 'Multa e juros por atraso', to_char(pg.data_pagamento, 'YYYY-MM'), sum(pg.valor_encargos)
        from public.pagamentos pg
        where pg.status = 'confirmado' and pg.valor_encargos > 0 and pg.data_pagamento between p_ini and p_fim
        group by 1, 2, 3
        union all
        -- Custos: contas pagas por categoria
        select case when cf.nome = 'Devolução de caução' then 'fora' else 'despesa' end,
               coalesce(cf.nome, 'Outras despesas'), to_char(cp.pago_em, 'YYYY-MM'), sum(coalesce(cp.pago_valor, cp.valor))
        from public.contas_pagar cp left join public.categorias_financeiras cf on cf.id = cp.categoria_id
        where cp.status = 'paga' and cp.pago_em between p_ini and p_fim
        group by 1, 2, 3
        union all
        -- Lançamentos manuais do caixa com categoria
        select case when cm.tipo = 'entrada' then 'receita' else 'despesa' end, cf.nome, to_char((cm.criado_em at time zone 'America/Fortaleza')::date, 'YYYY-MM'),
               sum(cm.valor)
        from public.caixa_movimentos cm join public.categorias_financeiras cf on cf.id = cm.categoria_id
        where cm.pagamento_id is null and cm.conta_pagar_id is null and cm.estorno_de is null
          and (cm.criado_em at time zone 'America/Fortaleza')::date between p_ini and p_fim
        group by 1, 2, 3
      ) x where valor <> 0
    ), '[]'::jsonb)
  );
end;
$$;

-- Fluxo de caixa: realizado (últimas 4 semanas) + projetado (próximos N dias).
create or replace function public.fluxo_caixa(p_dias integer default 90)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoje date := public.hoje();
  v_dias int := least(greatest(coalesce(p_dias, 90), 7), 365);
begin
  perform public.exigir('financeiro', 'ver');
  return jsonb_build_object(
    'hoje', v_hoje,
    'atrasado_receber', (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas where status in ('pendente', 'parcial', 'vencida') and vencimento < v_hoje),
    'atrasado_pagar', (select coalesce(sum(valor), 0) from public.contas_pagar where status = 'aberta' and vencimento < v_hoje),
    'semanas', (
      select jsonb_agg(jsonb_build_object('inicio', ini, 'fim', fim, 'tipo', tipo, 'entradas', ent, 'saidas', sai) order by ini)
      from (
        select s.ini, s.fim, s.tipo,
          case when s.tipo = 'realizado' then
            (select coalesce(sum(valor), 0) from public.pagamentos where status = 'confirmado' and data_pagamento between s.ini and s.fim)
            + (select coalesce(sum(cm.valor), 0) from public.caixa_movimentos cm where cm.tipo = 'entrada' and cm.categoria_id is not null
                 and cm.pagamento_id is null and cm.estorno_de is null and (cm.criado_em at time zone 'America/Fortaleza')::date between s.ini and s.fim)
          else
            (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas where status in ('pendente', 'parcial', 'vencida') and vencimento between s.ini and s.fim)
          end as ent,
          case when s.tipo = 'realizado' then
            (select coalesce(sum(coalesce(pago_valor, valor)), 0) from public.contas_pagar where status = 'paga' and pago_em between s.ini and s.fim)
            + (select coalesce(sum(cm.valor), 0) from public.caixa_movimentos cm where cm.tipo = 'saida' and cm.categoria_id is not null
                 and cm.conta_pagar_id is null and cm.estorno_de is null and (cm.criado_em at time zone 'America/Fortaleza')::date between s.ini and s.fim)
          else
            (select coalesce(sum(valor), 0) from public.contas_pagar where status = 'aberta' and vencimento between s.ini and s.fim)
          end as sai
        from (
          select v_hoje - 28 + i * 7 as ini, v_hoje - 22 + i * 7 as fim, 'realizado' as tipo from generate_series(0, 3) i
          union all
          select v_hoje + i * 7, least(v_hoje + i * 7 + 6, v_hoje + v_dias - 1), 'projetado' from generate_series(0, (v_dias - 1) / 7) i
        ) s
      ) w
    ),
    'janelas', (
      select jsonb_agg(jsonb_build_object('dias', d,
        'entradas', (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas where status in ('pendente', 'parcial', 'vencida') and vencimento between v_hoje and v_hoje + d - 1),
        'saidas', (select coalesce(sum(valor), 0) from public.contas_pagar where status = 'aberta' and vencimento between v_hoje and v_hoje + d - 1)) order by d)
      from unnest(array[30, 60, 90]) d
    )
  );
end;
$$;

-- ---------------------------------------------------------------------
--  Rotina diária (substitui a da Fase 1, com os alertas novos)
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
  v_parada int := public.cfg_alerta('moto_parada_dias', 7);
  v_gar int := public.cfg_alerta('garantia_dias', 30);
  v_cnh int := public.cfg_alerta('cnh_dias', 30);
  v_doc int := public.cfg_alerta('documentos_dias', 30);
  v_term int := public.cfg_alerta('contrato_terminando_dias', 30);
  v_vencidas int;
  r record;
begin
  update public.cobrancas set status = 'vencida'
  where status = 'pendente' and vencimento + v_tol < v_hoje;
  get diagnostics v_vencidas = row_count;

  for r in select distinct cliente_id from public.cobrancas where cliente_id is not null
           union select id from public.clientes where status = 'inadimplente' loop
    perform public.atualizar_status_cliente(r.cliente_id);
  end loop;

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
           where excluido_em is null and status in ('ativo', 'inadimplente') and cnh_validade between v_hoje and v_hoje + v_cnh loop
    perform public.notificar('clientes', 'cnh', 'CNH vencendo', r.nome || ' — vence em ' || to_char(r.cnh_validade, 'DD/MM/YYYY'),
      '/admin/clientes/' || r.id, 'cnh:' || r.id || ':' || r.cnh_validade);
  end loop;

  for r in select d.id, d.tipo, d.validade, m.placa, m.id as moto_id from public.moto_documentos d join public.motos m on m.id = d.moto_id
           where d.excluido_em is null and m.excluido_em is null and m.status <> 'vendida' and d.validade between v_hoje and v_hoje + v_doc loop
    perform public.notificar('frota', 'documento', 'Documento da moto vencendo',
      r.placa || ' — ' || upper(r.tipo) || ' vence em ' || to_char(r.validade, 'DD/MM/YYYY'),
      '/admin/frota/' || r.moto_id, 'motodoc:' || r.id || ':' || r.validade);
  end loop;

  for r in select ct.id, ct.numero, cl.nome, max(c.vencimento) as fim
           from public.contratos ct join public.clientes cl on cl.id = ct.cliente_id
           join public.cobrancas c on c.contrato_id = ct.id and c.tipo = 'parcela' and c.status <> 'cancelada'
           where ct.status = 'ativo' group by ct.id, ct.numero, cl.nome
           having max(c.vencimento) between v_hoje and v_hoje + v_term loop
    perform public.notificar('contratos', 'terminando', 'Contrato terminando',
      r.numero || ' — ' || r.nome || ', última parcela em ' || to_char(r.fim, 'DD/MM/YYYY'),
      '/admin/contratos/' || r.id, 'terminando:' || r.id || ':' || r.fim);
  end loop;

  -- Fase 2: revisões, garantias, motos paradas e OS agendadas
  for r in select * from public.manutencao_previsao_base(null) p where p.situacao in ('vencida', 'proxima') loop
    perform public.notificar('manutencao', 'revisao',
      case when r.situacao = 'vencida' then 'Revisão vencida' else 'Revisão próxima' end,
      r.placa || ' — ' || r.item || coalesce(' · faltam ' || r.km_restante || ' km', '') || coalesce(' · ' || r.dias_restantes || ' dia(s)', ''),
      '/admin/manutencao', 'revisao:' || r.moto_id || ':' || r.plano_id || ':' || coalesce(r.ultima_data::text, 'inicio') || ':' || r.situacao);
  end loop;

  for r in select g.id, g.descricao, g.vence_em, m.placa from public.garantias g left join public.motos m on m.id = g.moto_id
           where g.status in ('ativa', 'acionada') and g.vence_em between v_hoje and v_hoje + v_gar loop
    perform public.notificar('garantias', 'garantia', 'Garantia vencendo',
      r.descricao || coalesce(' — ' || r.placa, '') || ', vence em ' || to_char(r.vence_em, 'DD/MM/YYYY'),
      '/admin/garantias', 'garantia:' || r.id || ':' || r.vence_em);
  end loop;

  for r in select id, placa, status, status_desde from public.motos
           where excluido_em is null and status in ('disponivel', 'parada', 'manutencao') and status_desde < now() - make_interval(days => v_parada) loop
    perform public.notificar('frota', 'parada', 'Moto parada',
      r.placa || ' — ' || case r.status when 'disponivel' then 'disponível' when 'parada' then 'parada' else 'em manutenção' end
        || ' há ' || (v_hoje - (r.status_desde at time zone 'America/Fortaleza')::date) || ' dias',
      '/admin/frota/' || r.id, 'parada:' || r.id || ':' || (r.status_desde at time zone 'America/Fortaleza')::date || ':' || (v_hoje - (r.status_desde at time zone 'America/Fortaleza')::date) / 7);
  end loop;

  for r in select o.id, o.numero, o.agendada_para, m.placa from public.ordens_servico o join public.motos m on m.id = o.moto_id
           where o.status = 'agendada' and (o.agendada_para at time zone 'America/Fortaleza')::date = v_hoje loop
    perform public.notificar('manutencao', 'os_hoje', 'Revisão agendada para hoje',
      r.placa || ' — ' || r.numero || ' às ' || to_char(r.agendada_para at time zone 'America/Fortaleza', 'HH24:MI'),
      '/admin/manutencao/os/' || r.id, 'os_hoje:' || r.id || ':' || v_hoje);
  end loop;

  delete from public.notificacoes where criado_em < now() - interval '90 days';
  return jsonb_build_object('cobrancas_vencidas', v_vencidas, 'executada_em', now());
end;
$$;

-- ---------------------------------------------------------------------
--  Resumo diário (conteúdo do e-mail)
-- ---------------------------------------------------------------------
create or replace function public.resumo_diario()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoje date := public.hoje();
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not public.eh_gerencia() then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'data', v_hoje,
    'empresa', (select empresa ->> 'nome_fantasia' from public.configuracoes where id = 1),
    'ativo', coalesce((select (alertas ->> 'resumo_email')::boolean from public.configuracoes where id = 1), true),
    'vencendo', coalesce((select jsonb_agg(jsonb_build_object('cliente', cl.nome, 'contrato', ct.numero, 'descricao', c.descricao,
        'valor', c.valor - c.valor_pago, 'vencimento', c.vencimento) order by c.vencimento, cl.nome)
      from public.cobrancas c join public.contratos ct on ct.id = c.contrato_id join public.clientes cl on cl.id = c.cliente_id
      where c.status in ('pendente', 'parcial') and c.vencimento in (v_hoje, v_hoje + 1)), '[]'::jsonb),
    'vencidas_qtd', (select count(*) from public.cobrancas where status in ('vencida', 'parcial') and vencimento < v_hoje),
    'vencidas_total', (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas where status in ('vencida', 'parcial') and vencimento < v_hoje),
    'vencidas', coalesce((select jsonb_agg(x) from (select jsonb_build_object('cliente', cl.nome, 'contrato', ct.numero, 'descricao', c.descricao,
        'valor', c.valor - c.valor_pago, 'vencimento', c.vencimento) x
      from public.cobrancas c join public.contratos ct on ct.id = c.contrato_id join public.clientes cl on cl.id = c.cliente_id
      where c.status in ('vencida', 'parcial') and c.vencimento < v_hoje order by c.vencimento limit 15) y), '[]'::jsonb),
    'recebido_ontem', (select coalesce(sum(valor), 0) from public.pagamentos where status = 'confirmado' and data_pagamento = v_hoje - 1),
    'cnh', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'validade', cnh_validade) order by cnh_validade)
      from public.clientes where excluido_em is null and status in ('ativo', 'inadimplente')
        and cnh_validade between v_hoje and v_hoje + public.cfg_alerta('cnh_dias', 30)), '[]'::jsonb),
    'documentos', coalesce((select jsonb_agg(jsonb_build_object('placa', m.placa, 'tipo', d.tipo, 'validade', d.validade) order by d.validade)
      from public.moto_documentos d join public.motos m on m.id = d.moto_id
      where d.excluido_em is null and m.excluido_em is null and m.status <> 'vendida'
        and d.validade between v_hoje and v_hoje + public.cfg_alerta('documentos_dias', 30)), '[]'::jsonb),
    'revisoes', coalesce((select jsonb_agg(jsonb_build_object('placa', p.placa, 'item', p.item, 'situacao', p.situacao,
        'km_restante', p.km_restante, 'dias_restantes', p.dias_restantes))
      from public.manutencao_previsao_base(null) p where p.situacao in ('vencida', 'proxima')), '[]'::jsonb),
    'garantias', coalesce((select jsonb_agg(jsonb_build_object('descricao', g.descricao, 'placa', m.placa, 'vence_em', g.vence_em) order by g.vence_em)
      from public.garantias g left join public.motos m on m.id = g.moto_id
      where g.status in ('ativa', 'acionada') and g.vence_em between v_hoje and v_hoje + public.cfg_alerta('garantia_dias', 30)), '[]'::jsonb),
    'contratos_terminando', coalesce((select jsonb_agg(jsonb_build_object('numero', numero, 'cliente', nome, 'fim', fim) order by fim) from (
        select ct.numero, cl.nome, max(c.vencimento) as fim from public.contratos ct join public.clientes cl on cl.id = ct.cliente_id
        join public.cobrancas c on c.contrato_id = ct.id and c.tipo = 'parcela' and c.status <> 'cancelada'
        where ct.status = 'ativo' group by ct.numero, cl.nome
        having max(c.vencimento) between v_hoje and v_hoje + public.cfg_alerta('contrato_terminando_dias', 30)) x), '[]'::jsonb),
    'motos_paradas', coalesce((select jsonb_agg(jsonb_build_object('placa', placa, 'status', status,
        'dias', v_hoje - (status_desde at time zone 'America/Fortaleza')::date) order by status_desde)
      from public.motos where excluido_em is null and status in ('disponivel', 'parada', 'manutencao')
        and status_desde < now() - make_interval(days => public.cfg_alerta('moto_parada_dias', 7))), '[]'::jsonb),
    'os_abertas', (select count(*) from public.ordens_servico where status = 'aberta'),
    'aguardando_aprovacao', (select count(*) from public.contratos where status = 'aguardando_aprovacao' and excluido_em is null)
  );
end;
$$;

-- Dispara a Edge Function "resumo-diario" (precisa de pg_net e dos segredos
-- viploc_url e viploc_cron_secret no Vault; sem eles, não faz nada).
do $$
begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net indisponível: o e-mail diário fica desligado até a extensão ser ativada.';
end;
$$;

create or replace function public.disparar_resumo_email()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
  v_segredo text;
begin
  if not coalesce((select (alertas ->> 'resumo_email')::boolean from public.configuracoes where id = 1), true) then
    return 'desligado nas configurações';
  end if;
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
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
  using rtrim(v_url, '/') || '/functions/v1/resumo-diario',
        jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_segredo), '{}'::jsonb;
  return 'disparado';
end;
$$;

-- 06h30 de Fortaleza (09h30 UTC), depois da rotina diária.
select cron.schedule('viploc-resumo-email', '30 9 * * *', 'select public.disparar_resumo_email()');

-- ---------------------------------------------------------------------
--  Dashboard (com revisões, garantias, ocupação e ranking)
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
    'ocupacao_serie', public.calc_ocupacao((date_trunc('month', v_hoje) - interval '5 months')::date, v_hoje),
    'contratos_ativos', (select count(*) from public.contratos where status = 'ativo' and excluido_em is null),
    'contratos_novos_mes', (select count(*) from public.contratos where liberado_em::date between v_ini and v_fim),
    'aguardando_aprovacao', (select count(*) from public.contratos where status = 'aguardando_aprovacao' and excluido_em is null)
  );
  if public.pode('manutencao', 'ver') or public.pode('frota', 'ver') then
    v_res := v_res || jsonb_build_object(
      'revisoes', coalesce((select jsonb_agg(jsonb_build_object('moto_id', p.moto_id, 'placa', p.placa, 'item', p.item, 'situacao', p.situacao,
          'km_restante', p.km_restante, 'dias_restantes', p.dias_restantes)) from (
            select * from public.manutencao_previsao_base(null) b where b.situacao in ('vencida', 'proxima') limit 6) p), '[]'::jsonb),
      'revisoes_qtd', (select count(*) from public.manutencao_previsao_base(null) b where b.situacao in ('vencida', 'proxima')),
      'os_abertas', (select count(*) from public.ordens_servico where status = 'aberta')
    );
  end if;
  if public.pode('garantias', 'ver') then
    v_res := v_res || jsonb_build_object(
      'garantias_vencendo', (select count(*) from public.garantias where status in ('ativa', 'acionada')
                              and vence_em between v_hoje and v_hoje + public.cfg_alerta('garantia_dias', 30)));
  end if;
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
      ),
      'ranking', coalesce((select jsonb_agg(jsonb_build_object('moto_id', r.moto_id, 'placa', r.placa, 'modelo', r.modelo, 'lucro', r.lucro_total, 'roi', r.roi_total))
          from (select * from public.calc_rentabilidade(v_hoje - 365, v_hoje) x where x.receita_total > 0 or x.custos_total > 0
                order by x.lucro_total desc limit 5) r), '[]'::jsonb)
    );
  end if;
  return v_res;
end;
$$;

-- ---------------------------------------------------------------------
--  Busca global: + OS e patrimônio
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
  if public.pode('manutencao', 'ver') then
    return query
      select 'os'::text, o.id, o.numero, m.placa || ' · ' || o.tipo::text || ' · ' || o.status::text
      from public.ordens_servico o join public.motos m on m.id = o.moto_id
      where o.numero ilike '%' || q || '%' or (length(qp) >= 3 and m.placa like '%' || qp || '%')
      order by o.criado_em desc limit 6;
  end if;
  if public.pode('patrimonio', 'ver') then
    return query
      select 'patrimonio'::text, p.id, p.numero || ' — ' || p.descricao, p.localizacao || ' · ' || p.estado::text
      from public.patrimonio p
      where p.numero ilike '%' || q || '%' or p.descricao ilike '%' || q || '%' or p.numero_serie ilike '%' || q || '%'
      order by p.numero limit 6;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  Storage: pastas dos módulos novos
-- ---------------------------------------------------------------------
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
    else 'configuracoes'
  end;
$$;

-- Histórico (auditoria) visível para quem vê o módulo.
drop policy "admin le auditoria" on public.audit_log;
create policy "admin le auditoria" on public.audit_log for select using (public.pode('configuracoes', 'ver') or public.eh_gerencia()
  or (entidade = 'clientes' and public.pode('clientes', 'ver'))
  or (entidade = 'motos' and public.pode('frota', 'ver'))
  or (entidade = 'contratos' and public.pode('contratos', 'ver'))
  or (entidade = 'manutencao' and public.pode('manutencao', 'ver'))
  or (entidade = 'garantias' and public.pode('garantias', 'ver'))
  or (entidade = 'patrimonio' and public.pode('patrimonio', 'ver'))
  or (entidade = 'financeiro' and public.pode('financeiro', 'ver')));

-- ---------------------------------------------------------------------
--  Permissões de execução (lista completa: Fase 1 + Fase 2)
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.perfil_atual(), public.eh_equipe(), public.eh_gerencia(), public.pode(text, text),
  public.hoje(), public.cpf_valido(text), public.placa_valida(text), public.modulo_do_arquivo(text),
  public.os_editavel(uuid), public.patrimonio_valor_atual(numeric, date, integer) to anon, authenticated;

grant execute on function public.site_publico(boolean), public.registrar_lead(text, text, text, text, text, text),
  public.login_status(text), public.login_falhou(text) to anon, authenticated;
grant execute on function public.login_ok() to authenticated;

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
  public.site_publicar(), public.dashboard_resumo(), public.busca_global(text),
  -- Fase 2
  public.registrar_km(uuid, integer, text), public.os_criar(jsonb), public.os_iniciar(uuid, integer), public.os_concluir(uuid, jsonb),
  public.os_cancelar(uuid, text), public.manutencao_previsao(uuid), public.multa_registrar(jsonb), public.multa_acao(uuid, text, text),
  public.garantia_acionar(uuid, jsonb), public.garantia_resultado(uuid, text, text, numeric), public.patrimonio_acao(uuid, text, jsonb),
  public.contrato_renegociar(uuid, jsonb), public.contrato_trocar_moto(uuid, jsonb), public.contrato_suspender(uuid, text),
  public.contrato_reativar(uuid, date, text), public.aditivo_vincular_versao(uuid, uuid),
  public.rel_faturamento(date, date), public.rel_inadimplencia(date), public.rel_ocupacao(date, date), public.rel_rentabilidade(date, date),
  public.rel_manutencao(date, date), public.rel_contratos(date, date), public.rel_clientes(date, date), public.rel_patrimonio(),
  public.rel_dre(date, date), public.fluxo_caixa(integer), public.resumo_diario(), public.minhas_preferencias(boolean)
to authenticated;

grant execute on function public.resumo_diario() to service_role;
