-- =====================================================================
--  03. Contratos, vistorias, cobranças e pagamentos
-- =====================================================================

create type public.contrato_modalidade as enum ('locacao_semanal', 'locacao_mensal', 'locacao_compra', 'venda_parcelada');
create type public.contrato_status as enum (
  'rascunho', 'aguardando_aprovacao', 'aprovado', 'aguardando_assinatura', 'ativo', 'encerrado', 'quitado', 'rescindido'
);
create type public.periodicidade as enum ('semanal', 'quinzenal', 'mensal');
create type public.cobranca_tipo as enum ('caucao', 'parcela', 'residual', 'quitacao', 'avulsa', 'avaria', 'multa');
create type public.cobranca_status as enum ('pendente', 'vencida', 'parcial', 'paga', 'cancelada');
create type public.pagamento_forma as enum ('pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'transferencia', 'boleto');
create type public.pagamento_status as enum ('confirmado', 'estornado');
create type public.vistoria_tipo as enum ('entrega', 'devolucao');

-- ---------------------------------------------------------------------
--  Contratos
-- ---------------------------------------------------------------------
create table public.contratos (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  cliente_id uuid not null references public.clientes (id) on delete restrict,
  moto_id uuid not null references public.motos (id) on delete restrict,
  modalidade public.contrato_modalidade not null,
  status public.contrato_status not null default 'rascunho',
  caucao numeric(12, 2) not null default 0 check (caucao >= 0),
  valor_periodo numeric(12, 2) not null check (valor_periodo > 0),
  periodicidade public.periodicidade not null default 'semanal',
  num_periodos integer not null check (num_periodos between 1 and 600),
  data_inicio date not null,
  primeiro_vencimento date not null,
  valor_residual numeric(12, 2) not null default 0 check (valor_residual >= 0),
  km_semana_limite integer check (km_semana_limite is null or km_semana_limite > 0),
  multa_percentual numeric(6, 3) not null default 0,
  juros_dia_percentual numeric(6, 4) not null default 0,
  observacoes text not null default '',
  -- Cliente inadimplente/bloqueado só entra com liberação da gerência
  cliente_liberado_por uuid references public.profiles (id),
  cliente_liberado_justificativa text not null default '',
  criado_por uuid references public.profiles (id) default auth.uid(),
  aprovado_por uuid references public.profiles (id),
  aprovado_em timestamptz,
  liberado_por uuid references public.profiles (id),
  liberado_em timestamptz,
  encerrado_em timestamptz,
  encerramento_motivo text not null default '',
  caucao_retida numeric(12, 2),
  caucao_a_devolver numeric(12, 2),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz,
  check (primeiro_vencimento >= data_inicio)
);
create index contratos_cliente on public.contratos (cliente_id);
create index contratos_moto on public.contratos (moto_id);
create index contratos_status on public.contratos (status) where excluido_em is null;
-- Uma moto não pode ter dois contratos em andamento ao mesmo tempo.
create unique index contratos_moto_em_andamento on public.contratos (moto_id)
  where excluido_em is null and status in ('aprovado', 'aguardando_assinatura', 'ativo');

create table public.contrato_versoes (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete restrict,
  codigo text not null,
  modelo_tipo text not null default 'contrato',
  arquivo_path text not null,
  gerado_por uuid references public.profiles (id) default auth.uid(),
  gerado_em timestamptz not null default now(),
  assinado boolean not null default false,
  arquivo_assinado_path text,
  assinado_marcado_por uuid references public.profiles (id),
  assinado_em timestamptz,
  excluido_em timestamptz
);
create index on public.contrato_versoes (contrato_id);

create table public.contrato_documentos (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete restrict,
  titulo text not null,
  arquivo_path text not null,
  validade date,
  criado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index on public.contrato_documentos (contrato_id);

-- ---------------------------------------------------------------------
--  Vistorias (check-out na entrega, check-in na devolução)
-- ---------------------------------------------------------------------
create table public.vistorias (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete restrict,
  moto_id uuid not null references public.motos (id) on delete restrict,
  tipo public.vistoria_tipo not null,
  km integer not null check (km >= 0),
  combustivel text not null default '' check (combustivel in ('', 'reserva', '1/4', '1/2', '3/4', 'cheio')),
  checklist jsonb not null default '{}'::jsonb,
  acessorios jsonb not null default '{}'::jsonb,
  avarias text not null default '',
  valor_avarias numeric(12, 2) not null default 0 check (valor_avarias >= 0),
  assinatura_path text,
  concluida boolean not null default false,
  realizado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  concluida_em timestamptz
);
create index on public.vistorias (contrato_id);
create unique index vistorias_uma_por_tipo on public.vistorias (contrato_id, tipo);

create table public.vistoria_fotos (
  id uuid primary key default gen_random_uuid(),
  vistoria_id uuid not null references public.vistorias (id) on delete cascade,
  posicao text not null check (posicao in ('frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel', 'extra')),
  arquivo_path text not null,
  criado_em timestamptz not null default now()
);
create index on public.vistoria_fotos (vistoria_id);

-- ---------------------------------------------------------------------
--  Financeiro: categorias, cobranças (contas a receber) e pagamentos
-- ---------------------------------------------------------------------
create table public.categorias_financeiras (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null check (tipo in ('receita', 'despesa')),
  ativo boolean not null default true,
  unique (nome, tipo)
);
insert into public.categorias_financeiras (nome, tipo) values
  ('Locação', 'receita'), ('Caução', 'receita'), ('Venda de moto', 'receita'), ('Entrada de troca', 'receita'),
  ('Multa repassada', 'receita'), ('Venda de acessórios', 'receita'), ('Avaria cobrada', 'receita'), ('Outras receitas', 'receita'),
  ('Peças', 'despesa'), ('Oficina', 'despesa'), ('IPVA', 'despesa'), ('Licenciamento', 'despesa'), ('Seguro', 'despesa'),
  ('Rastreadores', 'despesa'), ('Aluguel do ponto', 'despesa'), ('Energia', 'despesa'), ('Internet', 'despesa'),
  ('Marketing', 'despesa'), ('Salários', 'despesa'), ('Financiamento das motos', 'despesa'), ('Devolução de caução', 'despesa'),
  ('Outras despesas', 'despesa');

create table public.cobrancas (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid references public.contratos (id) on delete restrict,
  cliente_id uuid references public.clientes (id) on delete restrict,
  tipo public.cobranca_tipo not null,
  numero_parcela integer,
  total_parcelas integer,
  descricao text not null,
  vencimento date not null,
  valor numeric(12, 2) not null check (valor >= 0),
  valor_pago numeric(12, 2) not null default 0,
  encargos_pagos numeric(12, 2) not null default 0,
  status public.cobranca_status not null default 'pendente',
  categoria_id uuid references public.categorias_financeiras (id),
  observacao text not null default '',
  cancelada_motivo text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index cobrancas_vencimento on public.cobrancas (vencimento) where status in ('pendente', 'vencida', 'parcial');
create index cobrancas_contrato on public.cobrancas (contrato_id, vencimento);
create index cobrancas_cliente on public.cobrancas (cliente_id);

create table public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  recibo_numero text not null unique,
  cobranca_id uuid not null references public.cobrancas (id) on delete restrict,
  contrato_id uuid references public.contratos (id) on delete restrict,
  cliente_id uuid references public.clientes (id) on delete restrict,
  data_pagamento date not null default public.hoje(),
  valor numeric(12, 2) not null check (valor > 0),
  valor_principal numeric(12, 2) not null,
  valor_encargos numeric(12, 2) not null default 0,
  forma public.pagamento_forma not null,
  comprovante_path text,
  observacao text not null default '',
  status public.pagamento_status not null default 'confirmado',
  recebido_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  estornado_por uuid references public.profiles (id),
  estornado_em timestamptz,
  estorno_motivo text not null default ''
);
create index pagamentos_data on public.pagamentos (data_pagamento) where status = 'confirmado';
create index pagamentos_contrato on public.pagamentos (contrato_id);

-- ---------------------------------------------------------------------
--  Gatilhos e auditoria
-- ---------------------------------------------------------------------
create trigger contratos_atualizado before update on public.contratos for each row execute function public.tocar_atualizado_em();
create trigger cobrancas_atualizado before update on public.cobrancas for each row execute function public.tocar_atualizado_em();

create trigger contratos_auditoria after insert or update on public.contratos
  for each row execute function public.trg_auditoria('contratos', 'id');
create trigger contrato_versoes_auditoria after insert or update on public.contrato_versoes
  for each row execute function public.trg_auditoria('contratos', 'contrato_id');
create trigger contrato_documentos_auditoria after insert or update on public.contrato_documentos
  for each row execute function public.trg_auditoria('contratos', 'contrato_id');
create trigger vistorias_auditoria after insert or update on public.vistorias
  for each row execute function public.trg_auditoria('contratos', 'contrato_id');
create trigger cobrancas_auditoria after insert or update on public.cobrancas
  for each row execute function public.trg_auditoria('contratos', 'contrato_id');
create trigger pagamentos_auditoria after insert or update on public.pagamentos
  for each row execute function public.trg_auditoria('contratos', 'contrato_id');

-- ---------------------------------------------------------------------
--  Cronograma de cobranças
-- ---------------------------------------------------------------------
create or replace function public.cronograma_preview(
  p_modalidade public.contrato_modalidade,
  p_caucao numeric,
  p_valor_periodo numeric,
  p_periodicidade public.periodicidade,
  p_num_periodos integer,
  p_data_inicio date,
  p_primeiro_vencimento date
)
returns table (seq integer, tipo public.cobranca_tipo, numero_parcela integer, descricao text, vencimento date, valor numeric)
language plpgsql
immutable
as $$
declare
  i int;
  v_rotulo text := case when p_modalidade = 'venda_parcelada' then 'Entrada' else 'Caução' end;
begin
  if coalesce(p_caucao, 0) > 0 then
    seq := 0; tipo := 'caucao'; numero_parcela := null; descricao := v_rotulo;
    vencimento := p_data_inicio; valor := p_caucao;
    return next;
  end if;
  for i in 1..p_num_periodos loop
    seq := i; tipo := 'parcela'; numero_parcela := i;
    descricao := 'Parcela ' || i || '/' || p_num_periodos;
    vencimento := case p_periodicidade
      when 'semanal' then p_primeiro_vencimento + (i - 1) * 7
      when 'quinzenal' then p_primeiro_vencimento + (i - 1) * 14
      else (p_primeiro_vencimento + make_interval(months => i - 1))::date
    end;
    valor := p_valor_periodo;
    return next;
  end loop;
end;
$$;

-- Atualiza status e valor pago de uma cobrança a partir dos pagamentos.
create or replace function public.recalcular_cobranca(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.cobrancas;
  v_pago numeric;
  v_enc numeric;
  v_tol int := coalesce((select (financeiro ->> 'tolerancia_dias')::int from public.configuracoes where id = 1), 0);
  v_status public.cobranca_status;
begin
  select * into c from public.cobrancas where id = p_id for update;
  if c.status = 'cancelada' then
    return;
  end if;
  select coalesce(sum(valor_principal), 0), coalesce(sum(valor_encargos), 0) into v_pago, v_enc
  from public.pagamentos where cobranca_id = p_id and status = 'confirmado';
  v_status := case
    when v_pago >= c.valor then 'paga'
    when v_pago > 0 then 'parcial'
    when c.vencimento + v_tol < public.hoje() then 'vencida'
    else 'pendente'
  end;
  update public.cobrancas set valor_pago = v_pago, encargos_pagos = v_enc, status = v_status where id = p_id;
end;
$$;

-- Valor atualizado de uma cobrança em aberto (multa + juros por dia de atraso).
create or replace function public.cobranca_valor_atualizado(p_id uuid, p_data date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c public.cobrancas;
  ct public.contratos;
  v_data date := coalesce(p_data, public.hoje());
  v_tol int := coalesce((select (financeiro ->> 'tolerancia_dias')::int from public.configuracoes where id = 1), 0);
  v_aberto numeric;
  v_dias int;
  v_multa numeric := 0;
  v_juros numeric := 0;
  v_multa_pct numeric;
  v_juros_pct numeric;
begin
  select * into c from public.cobrancas where id = p_id;
  if c.id is null then
    raise exception 'Cobrança não encontrada.' using errcode = 'P0001';
  end if;
  select * into ct from public.contratos where id = c.contrato_id;
  v_multa_pct := coalesce(ct.multa_percentual, (select (financeiro ->> 'multa_percentual')::numeric from public.configuracoes where id = 1), 0);
  v_juros_pct := coalesce(ct.juros_dia_percentual, (select (financeiro ->> 'juros_dia_percentual')::numeric from public.configuracoes where id = 1), 0);
  v_aberto := greatest(c.valor - c.valor_pago, 0);
  v_dias := greatest(v_data - c.vencimento, 0);
  -- Encargos só depois da tolerância, e não incidem sobre caução.
  if v_aberto > 0 and v_dias > v_tol and c.tipo <> 'caucao' then
    v_multa := round(v_aberto * v_multa_pct / 100, 2);
    v_juros := round(v_aberto * v_juros_pct / 100 * v_dias, 2);
  end if;
  return jsonb_build_object(
    'principal', v_aberto, 'multa', v_multa, 'juros', v_juros, 'dias_atraso', v_dias,
    'total', v_aberto + v_multa + v_juros
  );
end;
$$;

-- Resumo financeiro do contrato (cards da tela de detalhe).
create or replace function public.contrato_resumo(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_pago numeric;
  v_aberto numeric;
  v_vencido numeric;
  v_credito numeric := 0;
  v_saldo numeric := 0;
  v_residual_cob public.cobrancas;
begin
  if not public.pode('contratos', 'ver') then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
  select * into ct from public.contratos where id = p_id;
  select coalesce(sum(valor), 0) into v_pago from public.pagamentos where contrato_id = p_id and status = 'confirmado';
  select coalesce(sum(valor - valor_pago), 0) into v_aberto from public.cobrancas
    where contrato_id = p_id and status in ('pendente', 'parcial', 'vencida');
  select coalesce(sum(valor - valor_pago), 0) into v_vencido from public.cobrancas
    where contrato_id = p_id and status in ('vencida', 'parcial') and vencimento < public.hoje();
  if ct.modalidade = 'locacao_compra' then
    select coalesce(sum(valor_pago), 0) into v_credito from public.cobrancas
      where contrato_id = p_id and tipo = 'parcela' and status <> 'cancelada';
    select * into v_residual_cob from public.cobrancas
      where contrato_id = p_id and tipo in ('residual', 'quitacao') and status <> 'cancelada' order by criado_em desc limit 1;
    v_saldo := (select coalesce(sum(valor - valor_pago), 0) from public.cobrancas
                  where contrato_id = p_id and tipo = 'parcela' and status in ('pendente', 'parcial', 'vencida'))
               + case when v_residual_cob.id is null then ct.valor_residual
                      when v_residual_cob.tipo = 'quitacao' then 0
                      else greatest(v_residual_cob.valor - v_residual_cob.valor_pago, 0) end;
    if v_residual_cob.tipo = 'quitacao' then
      v_saldo := greatest(v_residual_cob.valor - v_residual_cob.valor_pago, 0);
    end if;
  end if;
  return jsonb_build_object('pago', v_pago, 'em_aberto', v_aberto, 'vencido', v_vencido,
                            'credito_compra', v_credito, 'saldo_quitacao', v_saldo);
end;
$$;

-- ---------------------------------------------------------------------
--  Fluxo do contrato
-- ---------------------------------------------------------------------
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
    coalesce((p ->> 'valor_residual')::numeric, 0), nullif(p ->> 'km_semana_limite', '')::int,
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
    km_semana_limite = case when p ? 'km_semana_limite' then nullif(p ->> 'km_semana_limite', '')::int else km_semana_limite end,
    multa_percentual = coalesce(nullif(p ->> 'multa_percentual', '')::numeric, multa_percentual),
    juros_dia_percentual = coalesce(nullif(p ->> 'juros_dia_percentual', '')::numeric, juros_dia_percentual),
    observacoes = coalesce(p ->> 'observacoes', observacoes),
    status = 'rascunho'
  where id = p_id;
end;
$$;

create or replace function public.contrato_mudar_status(p_id uuid, p_acao text, p_motivo text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_moto public.motos;
begin
  select * into ct from public.contratos where id = p_id and excluido_em is null for update;
  if ct.id is null then
    raise exception 'Contrato não encontrado.' using errcode = 'P0001';
  end if;

  if p_acao = 'enviar_aprovacao' then
    perform public.exigir('contratos', 'editar');
    if ct.status <> 'rascunho' then
      raise exception 'Só rascunhos podem ser enviados para aprovação.' using errcode = 'P0001';
    end if;
    update public.contratos set status = 'aguardando_aprovacao' where id = p_id;
    perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'enviou', 'Enviado para aprovação');
    perform public.notificar('contratos', 'aprovacao', 'Contrato aguardando aprovação', ct.numero, '/admin/contratos/' || p_id, 'aprovar:' || p_id || ':' || now());

  elsif p_acao = 'aprovar' then
    if not public.eh_gerencia() then
      raise exception 'Só gerente ou administrador aprova contratos.' using errcode = '42501';
    end if;
    if ct.status <> 'aguardando_aprovacao' then
      raise exception 'O contrato precisa estar aguardando aprovação.' using errcode = 'P0001';
    end if;
    select * into v_moto from public.motos where id = ct.moto_id for update;
    if v_moto.status <> 'disponivel' then
      raise exception 'A moto % não está mais disponível.', v_moto.placa using errcode = 'P0001';
    end if;
    update public.contratos set status = 'aprovado', aprovado_por = auth.uid(), aprovado_em = now() where id = p_id;
    update public.motos set status = 'reservada' where id = ct.moto_id;
    perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'aprovou', 'Contrato aprovado');

  elsif p_acao = 'reprovar' then
    if not public.eh_gerencia() then
      raise exception 'Só gerente ou administrador reprova contratos.' using errcode = '42501';
    end if;
    if ct.status <> 'aguardando_aprovacao' then
      raise exception 'O contrato precisa estar aguardando aprovação.' using errcode = 'P0001';
    end if;
    if length(trim(coalesce(p_motivo, ''))) < 3 then
      raise exception 'Informe o motivo.' using errcode = 'P0001';
    end if;
    update public.contratos set status = 'rascunho' where id = p_id;
    perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'reprovou', 'Devolvido para rascunho: ' || p_motivo);

  elsif p_acao = 'excluir_rascunho' then
    perform public.exigir('contratos', 'excluir');
    if ct.status not in ('rascunho', 'aguardando_aprovacao') then
      raise exception 'Só rascunhos podem ser excluídos. Para contratos aprovados, use a rescisão.' using errcode = 'P0001';
    end if;
    update public.contratos set excluido_em = now() where id = p_id;
    perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'excluiu', 'Rascunho excluído: ' || coalesce(p_motivo, ''));
  else
    raise exception 'Ação inválida.' using errcode = 'P0001';
  end if;
end;
$$;

-- Registra uma versão do contrato em PDF (gerada no painel e salva no Storage).
create or replace function public.contrato_registrar_versao(p_id uuid, p_arquivo text, p_modelo text default 'contrato')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_id uuid;
  v_codigo text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 7));
begin
  perform public.exigir('contratos', 'editar');
  select * into ct from public.contratos where id = p_id for update;
  if ct.status in ('rascunho', 'aguardando_aprovacao', 'encerrado', 'quitado', 'rescindido') and p_modelo = 'contrato' then
    raise exception 'Gere o contrato depois da aprovação.' using errcode = 'P0001';
  end if;
  insert into public.contrato_versoes (contrato_id, codigo, modelo_tipo, arquivo_path)
  values (p_id, v_codigo, p_modelo, p_arquivo) returning id into v_id;
  if ct.status = 'aprovado' and p_modelo = 'contrato' then
    update public.contratos set status = 'aguardando_assinatura' where id = p_id;
  end if;
  perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'gerou', 'Gerou documento (versão ' || v_codigo || ')');
  return v_id;
end;
$$;

create or replace function public.contrato_marcar_assinado(p_versao uuid, p_arquivo_assinado text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.contrato_versoes;
begin
  perform public.exigir('contratos', 'editar');
  select * into v from public.contrato_versoes where id = p_versao and excluido_em is null for update;
  if v.id is null then
    raise exception 'Versão não encontrada.' using errcode = 'P0001';
  end if;
  if coalesce(p_arquivo_assinado, '') = '' then
    raise exception 'Anexe o contrato assinado.' using errcode = 'P0001';
  end if;
  update public.contrato_versoes set assinado = true, arquivo_assinado_path = p_arquivo_assinado,
    assinado_marcado_por = auth.uid(), assinado_em = now() where id = p_versao;
  perform public.auditar('contratos', v.contrato_id::text, 'contratos', v.contrato_id::text, 'assinou',
    'Versão ' || v.codigo || ' marcada como assinada');
end;
$$;

-- Entrega da moto: exige versão assinada e vistoria de entrega concluída.
-- Gera todo o cronograma de cobranças e muda a moto para Alugada.
create or replace function public.contrato_ativar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_cat_loc uuid := (select id from public.categorias_financeiras where nome = 'Locação' and tipo = 'receita');
  v_cat_cau uuid := (select id from public.categorias_financeiras where nome = 'Caução' and tipo = 'receita');
  v_cat_venda uuid := (select id from public.categorias_financeiras where nome = 'Venda de moto' and tipo = 'receita');
begin
  perform public.exigir('contratos', 'editar');
  select * into ct from public.contratos where id = p_id for update;
  if ct.status <> 'aguardando_assinatura' then
    raise exception 'O contrato precisa estar aguardando assinatura.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.contrato_versoes where contrato_id = p_id and assinado and excluido_em is null) then
    raise exception 'Marque uma versão do contrato como assinada antes de liberar a moto.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.vistorias where contrato_id = p_id and tipo = 'entrega' and concluida) then
    raise exception 'Conclua a vistoria de entrega antes de liberar a moto.' using errcode = 'P0001';
  end if;

  insert into public.cobrancas (contrato_id, cliente_id, tipo, numero_parcela, total_parcelas, descricao, vencimento, valor, categoria_id)
  select ct.id, ct.cliente_id, c.tipo, c.numero_parcela, case when c.tipo = 'parcela' then ct.num_periodos end,
         c.descricao, c.vencimento, c.valor,
         case when c.tipo = 'caucao' then (case when ct.modalidade = 'venda_parcelada' then v_cat_venda else v_cat_cau end)
              when ct.modalidade = 'venda_parcelada' then v_cat_venda else v_cat_loc end
  from public.cronograma_preview(ct.modalidade, ct.caucao, ct.valor_periodo, ct.periodicidade, ct.num_periodos,
                                 ct.data_inicio, ct.primeiro_vencimento) c;

  update public.contratos set status = 'ativo', liberado_por = auth.uid(), liberado_em = now() where id = p_id;
  update public.motos set status = 'alugada' where id = ct.moto_id;
  update public.clientes set status = 'ativo' where id = ct.cliente_id and status = 'lead';
  perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'liberou', 'Moto liberada e contrato ativado');
  perform public.rotina_cobrancas_contrato(p_id);
end;
$$;

-- Encerramento (devolução com vistoria) ou rescisão.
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

  if ct.status = 'ativo' then
    select * into v_vist from public.vistorias where contrato_id = p_id and tipo = 'devolucao' and concluida;
    if v_vist.id is null then
      raise exception 'Faça a vistoria de devolução antes de encerrar.' using errcode = 'P0001';
    end if;
    select coalesce(sum(valor_pago), 0) into v_caucao_paga from public.cobrancas
      where contrato_id = p_id and tipo = 'caucao';
    v_retida := least(v_caucao_paga, v_vist.valor_avarias);
    -- Avaria acima da caução vira cobrança no contrato.
    if v_vist.valor_avarias > v_caucao_paga then
      insert into public.cobrancas (contrato_id, cliente_id, tipo, descricao, vencimento, valor, categoria_id)
      values (p_id, ct.cliente_id, 'avaria', 'Avarias na devolução', public.hoje(), v_vist.valor_avarias - v_caucao_paga,
              (select id from public.categorias_financeiras where nome = 'Avaria cobrada'));
    end if;
    update public.contratos set caucao_retida = v_retida, caucao_a_devolver = v_caucao_paga - v_retida where id = p_id;
    update public.motos set status = 'disponivel', km_atual = greatest(km_atual, v_vist.km) where id = ct.moto_id;
  elsif ct.status in ('aprovado', 'aguardando_assinatura') then
    update public.motos set status = 'disponivel' where id = ct.moto_id and status = 'reservada';
  end if;

  -- Parcelas futuras deixam de existir (nada financeiro é apagado).
  update public.cobrancas set status = 'cancelada', cancelada_motivo = 'Contrato ' || p_tipo || ': ' || p_motivo
  where contrato_id = p_id and status = 'pendente' and tipo in ('parcela', 'residual');

  update public.contratos set status = p_tipo::public.contrato_status, encerrado_em = now(), encerramento_motivo = p_motivo
  where id = p_id;
  perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, p_tipo,
    case p_tipo when 'encerrado' then 'Contrato encerrado: ' else 'Contrato rescindido: ' end || p_motivo);
  return jsonb_build_object('caucao_retida', v_retida, 'caucao_a_devolver', coalesce(v_caucao_paga, 0) - v_retida);
end;
$$;

-- Quitação antecipada (locação com opção de compra): substitui as parcelas
-- em aberto por uma única cobrança com o saldo para comprar a moto.
create or replace function public.contrato_quitacao_antecipada(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_saldo numeric;
  v_cob uuid;
begin
  perform public.exigir('contratos', 'editar');
  select * into ct from public.contratos where id = p_id for update;
  if ct.modalidade <> 'locacao_compra' or ct.status <> 'ativo' then
    raise exception 'Quitação só para locação com opção de compra ativa.' using errcode = 'P0001';
  end if;
  v_saldo := (public.contrato_resumo(p_id) ->> 'saldo_quitacao')::numeric;
  update public.cobrancas set status = 'cancelada', cancelada_motivo = 'Substituída pela quitação antecipada'
  where contrato_id = p_id and tipo in ('parcela', 'residual') and status in ('pendente', 'vencida')
    and valor_pago = 0;
  -- Parciais ficam com o que já foi pago; o restante entra na quitação.
  update public.cobrancas set valor = valor_pago, status = 'paga', observacao = 'Restante incluído na quitação antecipada'
  where contrato_id = p_id and tipo in ('parcela', 'residual') and status = 'parcial';
  insert into public.cobrancas (contrato_id, cliente_id, tipo, descricao, vencimento, valor, categoria_id)
  values (p_id, ct.cliente_id, 'quitacao', 'Quitação antecipada (compra da moto)', public.hoje(), v_saldo,
          (select id from public.categorias_financeiras where nome = 'Venda de moto'))
  returning id into v_cob;
  perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'quitacao', 'Quitação antecipada gerada');
  return v_cob;
end;
$$;

-- Depois de cada pagamento: cria o residual ao fim das parcelas e quita o contrato.
create or replace function public.rotina_cobrancas_contrato(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ct public.contratos;
  v_ult date;
begin
  select * into ct from public.contratos where id = p_id;
  if ct.status <> 'ativo' then
    return;
  end if;
  if ct.modalidade = 'locacao_compra'
     and not exists (select 1 from public.cobrancas where contrato_id = p_id and tipo = 'parcela' and status in ('pendente', 'parcial', 'vencida'))
     and not exists (select 1 from public.cobrancas where contrato_id = p_id and tipo in ('residual', 'quitacao') and status <> 'cancelada')
     and ct.valor_residual > 0 then
    select max(vencimento) into v_ult from public.cobrancas where contrato_id = p_id and tipo = 'parcela';
    insert into public.cobrancas (contrato_id, cliente_id, tipo, descricao, vencimento, valor, categoria_id)
    values (p_id, ct.cliente_id, 'residual', 'Valor residual para compra', greatest(coalesce(v_ult, public.hoje()), public.hoje()),
            ct.valor_residual, (select id from public.categorias_financeiras where nome = 'Venda de moto'));
  end if;
  -- Quitado: modalidade de compra com tudo pago (inclusive residual/quitação).
  if ct.modalidade in ('locacao_compra', 'venda_parcelada')
     and not exists (select 1 from public.cobrancas where contrato_id = p_id and status in ('pendente', 'parcial', 'vencida'))
     and (ct.modalidade = 'venda_parcelada' or ct.valor_residual = 0
          or exists (select 1 from public.cobrancas where contrato_id = p_id and tipo in ('residual', 'quitacao') and status = 'paga')) then
    update public.contratos set status = 'quitado', encerrado_em = now(), encerramento_motivo = 'Quitado: moto transferida ao cliente'
    where id = p_id;
    update public.motos set status = 'vendida' where id = ct.moto_id;
    perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'quitou', 'Contrato quitado — moto do cliente');
    perform public.notificar('contratos', 'quitacao', 'Contrato quitado', ct.numero || ': gerar termo de quitação/transferência',
      '/admin/contratos/' || p_id, 'quitado:' || p_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  Vistorias
-- ---------------------------------------------------------------------
create or replace function public.vistoria_concluir(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.vistorias;
  v_faltando text;
begin
  perform public.exigir('contratos', 'editar');
  select * into v from public.vistorias where id = p_id for update;
  if v.id is null then
    raise exception 'Vistoria não encontrada.' using errcode = 'P0001';
  end if;
  select string_agg(p, ', ') into v_faltando
  from unnest(array['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel']) p
  where not exists (select 1 from public.vistoria_fotos f where f.vistoria_id = p_id and f.posicao = p);
  if v_faltando is not null then
    raise exception 'Faltam fotos obrigatórias: %.', replace(v_faltando, '_', ' ') using errcode = 'P0001';
  end if;
  if coalesce(v.assinatura_path, '') = '' then
    raise exception 'Colete a assinatura do cliente.' using errcode = 'P0001';
  end if;
  update public.vistorias set concluida = true, concluida_em = now() where id = p_id;
  update public.motos set km_atual = greatest(km_atual, v.km) where id = v.moto_id;
  perform public.auditar('vistorias', p_id::text, 'contratos', v.contrato_id::text, 'vistoria',
    'Vistoria de ' || v.tipo || ' concluída (' || v.km || ' km)');
end;
$$;

-- ---------------------------------------------------------------------
--  Pagamentos
-- ---------------------------------------------------------------------
create or replace function public.registrar_pagamento(
  p_cobranca uuid, p_valor numeric, p_forma public.pagamento_forma, p_data date default null,
  p_comprovante text default null, p_observacao text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.cobrancas;
  v_calc jsonb;
  v_enc numeric;
  v_principal numeric;
  v_pag uuid;
  v_data date := coalesce(p_data, public.hoje());
begin
  perform public.exigir('financeiro', 'criar');
  select * into c from public.cobrancas where id = p_cobranca for update;
  if c.id is null or c.status in ('paga', 'cancelada') then
    raise exception 'Esta cobrança não está em aberto.' using errcode = 'P0001';
  end if;
  if coalesce(p_valor, 0) <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = 'P0001';
  end if;
  if v_data > public.hoje() then
    raise exception 'A data do pagamento não pode ser futura.' using errcode = 'P0001';
  end if;
  v_calc := public.cobranca_valor_atualizado(p_cobranca, v_data);
  if p_valor > (v_calc ->> 'total')::numeric + 0.005 then
    raise exception 'O valor passa do total devido (%).', to_char((v_calc ->> 'total')::numeric, 'FM999G999G990D00') using errcode = 'P0001';
  end if;
  -- Encargos (multa + juros) são quitados primeiro.
  v_enc := least(p_valor, (v_calc ->> 'multa')::numeric + (v_calc ->> 'juros')::numeric);
  v_principal := p_valor - v_enc;

  insert into public.pagamentos (recibo_numero, cobranca_id, contrato_id, cliente_id, data_pagamento, valor, valor_principal,
                                 valor_encargos, forma, comprovante_path, observacao)
  values (public.proximo_numero('RC'), c.id, c.contrato_id, c.cliente_id, v_data, p_valor, v_principal, v_enc, p_forma,
          nullif(p_comprovante, ''), coalesce(p_observacao, ''))
  returning id into v_pag;

  perform public.recalcular_cobranca(c.id);
  perform public.caixa_lancar_pagamento(v_pag);
  if c.contrato_id is not null then
    perform public.rotina_cobrancas_contrato(c.contrato_id);
  end if;
  if c.cliente_id is not null then
    perform public.atualizar_status_cliente(c.cliente_id);
  end if;
  perform public.auditar('pagamentos', v_pag::text, case when c.contrato_id is null then 'financeiro' else 'contratos' end,
    coalesce(c.contrato_id::text, ''), 'pagamento', 'Pagamento de ' || to_char(p_valor, 'FM999G999G990D00') || ' (' || p_forma || ') — ' || c.descricao);
  return v_pag;
end;
$$;

create or replace function public.estornar_pagamento(p_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pg public.pagamentos;
  ct public.contratos;
begin
  perform public.exigir('financeiro', 'editar');
  if length(trim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Informe o motivo do estorno.' using errcode = 'P0001';
  end if;
  select * into pg from public.pagamentos where id = p_id for update;
  if pg.id is null or pg.status = 'estornado' then
    raise exception 'Pagamento não encontrado ou já estornado.' using errcode = 'P0001';
  end if;
  select * into ct from public.contratos where id = pg.contrato_id;
  if ct.status = 'quitado' and not public.eh_gerencia() then
    raise exception 'Contrato quitado: só a gerência pode estornar.' using errcode = '42501';
  end if;
  update public.pagamentos set status = 'estornado', estornado_por = auth.uid(), estornado_em = now(), estorno_motivo = p_motivo
  where id = p_id;
  perform public.caixa_estornar_pagamento(p_id);
  perform public.recalcular_cobranca(pg.cobranca_id);
  if pg.cliente_id is not null then
    perform public.atualizar_status_cliente(pg.cliente_id);
  end if;
  perform public.auditar('pagamentos', p_id::text, case when pg.contrato_id is null then 'financeiro' else 'contratos' end,
    coalesce(pg.contrato_id::text, ''), 'estorno', 'Estorno de ' || to_char(pg.valor, 'FM999G999G990D00') || ': ' || p_motivo);
end;
$$;

-- Inadimplente se tiver cobrança vencida há mais de X dias; volta a Ativo ao regularizar.
create or replace function public.atualizar_status_cliente(p_cliente uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dias int := coalesce((select (financeiro ->> 'dias_para_inadimplencia')::int from public.configuracoes where id = 1), 3);
  v_tol int := coalesce((select (financeiro ->> 'tolerancia_dias')::int from public.configuracoes where id = 1), 0);
  v_status public.cliente_status := (select status from public.clientes where id = p_cliente);
  v_atrasado boolean;
begin
  if v_status in ('bloqueado', 'lead') then
    return;
  end if;
  v_atrasado := exists (
    select 1 from public.cobrancas
    where cliente_id = p_cliente and status in ('pendente', 'vencida', 'parcial')
      and vencimento + greatest(v_tol, v_dias) < public.hoje()
  );
  if v_atrasado and v_status <> 'inadimplente' then
    update public.clientes set status = 'inadimplente' where id = p_cliente;
    perform public.auditar('clientes', p_cliente::text, 'clientes', p_cliente::text, 'status', 'Cliente ficou inadimplente (rotina automática)');
  elsif not v_atrasado and v_status = 'inadimplente' then
    update public.clientes set status = case when exists (select 1 from public.contratos where cliente_id = p_cliente and status = 'ativo')
                                              then 'ativo'::public.cliente_status else 'encerrado'::public.cliente_status end
    where id = p_cliente;
    perform public.auditar('clientes', p_cliente::text, 'clientes', p_cliente::text, 'status', 'Cliente regularizado (rotina automática)');
  end if;
end;
$$;

-- Lançamento avulso de contas a receber (venda de moto, troca, multa repassada, acessórios).
create or replace function public.cobranca_avulsa(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  perform public.exigir('financeiro', 'criar');
  if coalesce((p ->> 'valor')::numeric, 0) <= 0 or length(trim(coalesce(p ->> 'descricao', ''))) < 3 then
    raise exception 'Informe descrição e valor.' using errcode = 'P0001';
  end if;
  insert into public.cobrancas (contrato_id, cliente_id, tipo, descricao, vencimento, valor, categoria_id, observacao)
  values (nullif(p ->> 'contrato_id', '')::uuid, nullif(p ->> 'cliente_id', '')::uuid,
          coalesce(nullif(p ->> 'tipo', ''), 'avulsa')::public.cobranca_tipo, p ->> 'descricao',
          coalesce(nullif(p ->> 'vencimento', '')::date, public.hoje()), (p ->> 'valor')::numeric,
          nullif(p ->> 'categoria_id', '')::uuid, coalesce(p ->> 'observacao', ''))
  returning id into v_id;
  perform public.recalcular_cobranca(v_id);
  return v_id;
end;
$$;

create or replace function public.cancelar_cobranca(p_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.eh_gerencia() then
    raise exception 'Só gerente ou administrador cancela cobranças.' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Informe o motivo.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.pagamentos where cobranca_id = p_id and status = 'confirmado') then
    raise exception 'Estorne os pagamentos desta cobrança antes de cancelar.' using errcode = 'P0001';
  end if;
  update public.cobrancas set status = 'cancelada', cancelada_motivo = p_motivo where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------
--  RLS
-- ---------------------------------------------------------------------
alter table public.contratos enable row level security;
alter table public.contrato_versoes enable row level security;
alter table public.contrato_documentos enable row level security;
alter table public.vistorias enable row level security;
alter table public.vistoria_fotos enable row level security;
alter table public.categorias_financeiras enable row level security;
alter table public.cobrancas enable row level security;
alter table public.pagamentos enable row level security;

-- Escritas de contrato, cobrança e pagamento passam pelas funções acima.
create policy "contratos ver" on public.contratos for select using (public.pode('contratos', 'ver'));
create policy "contrato versoes ver" on public.contrato_versoes for select using (public.pode('contratos', 'ver'));
create policy "contrato versoes excluir" on public.contrato_versoes for update using (public.pode('contratos', 'editar'))
  with check (public.pode('contratos', 'editar') and not assinado);
create policy "contrato docs ver" on public.contrato_documentos for select using (public.pode('contratos', 'ver'));
create policy "contrato docs criar" on public.contrato_documentos for insert with check (public.pode('contratos', 'editar'));
create policy "contrato docs editar" on public.contrato_documentos for update using (public.pode('contratos', 'editar')) with check (public.pode('contratos', 'editar'));

create policy "vistorias ver" on public.vistorias for select using (public.pode('contratos', 'ver') or public.pode('frota', 'ver'));
create policy "vistorias criar" on public.vistorias for insert with check (public.pode('contratos', 'editar'));
create policy "vistorias editar" on public.vistorias for update using (public.pode('contratos', 'editar') and not concluida)
  with check (public.pode('contratos', 'editar'));
create policy "vistoria fotos ver" on public.vistoria_fotos for select using (public.pode('contratos', 'ver') or public.pode('frota', 'ver'));
create policy "vistoria fotos criar" on public.vistoria_fotos for insert with check (
  public.pode('contratos', 'editar') and exists (select 1 from public.vistorias v where v.id = vistoria_id and not v.concluida));
create policy "vistoria fotos excluir" on public.vistoria_fotos for delete using (
  public.pode('contratos', 'editar') and exists (select 1 from public.vistorias v where v.id = vistoria_id and not v.concluida));

create policy "categorias ver" on public.categorias_financeiras for select using (public.eh_equipe());
create policy "categorias criar" on public.categorias_financeiras for insert with check (public.pode('configuracoes', 'editar'));
create policy "categorias editar" on public.categorias_financeiras for update using (public.pode('configuracoes', 'editar')) with check (public.pode('configuracoes', 'editar'));

create policy "cobrancas ver" on public.cobrancas for select using (public.pode('financeiro', 'ver') or public.pode('contratos', 'ver'));
create policy "pagamentos ver" on public.pagamentos for select using (public.pode('financeiro', 'ver') or public.pode('contratos', 'ver'));
