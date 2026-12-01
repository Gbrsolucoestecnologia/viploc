-- =====================================================================
--  09. Garantias (recebidas e concedidas) e Patrimônio
-- =====================================================================

-- ---------------------------------------------------------------------
--  Garantias
-- ---------------------------------------------------------------------
create table public.garantias (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('recebida', 'concedida')),
  descricao text not null check (length(trim(descricao)) >= 3),
  cobertura text[] not null default '{}',
  fornecedor text not null default '',
  nota_fiscal text not null default '',
  nf_arquivo_path text,
  data_inicio date not null default public.hoje(),
  prazo_dias integer check (prazo_dias is null or prazo_dias > 0),
  prazo_km integer check (prazo_km is null or prazo_km > 0),
  km_inicial integer check (km_inicial is null or km_inicial >= 0),
  vence_em date generated always as (case when prazo_dias is null then null else data_inicio + prazo_dias end) stored,
  moto_id uuid references public.motos (id) on delete restrict,
  cliente_id uuid references public.clientes (id) on delete restrict,
  contrato_id uuid references public.contratos (id) on delete restrict,
  os_id uuid references public.ordens_servico (id),
  valor numeric(12, 2) check (valor is null or valor >= 0),
  status text not null default 'ativa' check (status in ('ativa', 'acionada', 'encerrada', 'cancelada')),
  observacoes text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (prazo_dias is not null or prazo_km is not null),
  check (tipo = 'recebida' or cliente_id is not null)
);
create index garantias_vence on public.garantias (vence_em) where status in ('ativa', 'acionada');
create index garantias_moto on public.garantias (moto_id);

create table public.garantia_acionamentos (
  id uuid primary key default gen_random_uuid(),
  garantia_id uuid not null references public.garantias (id) on delete restrict,
  data date not null default public.hoje(),
  km integer,
  descricao text not null check (length(trim(descricao)) >= 3),
  status text not null default 'em_analise' check (status in ('em_analise', 'aprovado', 'negado', 'resolvido')),
  resultado text not null default '',
  custo numeric(12, 2) check (custo is null or custo >= 0),
  os_id uuid references public.ordens_servico (id),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on public.garantia_acionamentos (garantia_id);

create trigger garantias_atualizado before update on public.garantias for each row execute function public.tocar_atualizado_em();
create trigger garantia_acionamentos_atualizado before update on public.garantia_acionamentos for each row execute function public.tocar_atualizado_em();
create trigger garantias_auditoria after insert or update on public.garantias
  for each row execute function public.trg_auditoria('garantias', 'id');
create trigger garantia_acionamentos_auditoria after insert or update on public.garantia_acionamentos
  for each row execute function public.trg_auditoria('garantias', 'garantia_id');

-- Situação calculada (vencida por data ou por km).
create or replace view public.v_garantias with (security_invoker = true) as
select g.*,
       m.placa, m.marca || ' ' || m.modelo as moto_modelo, m.km_atual,
       cl.nome as cliente_nome, cl.telefone as cliente_telefone, ct.numero as contrato_numero, o.numero as os_numero,
       case when g.prazo_km is null or g.km_inicial is null then null else g.km_inicial + g.prazo_km end as km_limite,
       case when g.vence_em is null then null else g.vence_em - public.hoje() end as dias_restantes,
       case when g.prazo_km is null or g.km_inicial is null or m.id is null then null else g.km_inicial + g.prazo_km - m.km_atual end as km_restantes,
       case
         when g.status in ('encerrada', 'cancelada') then g.status
         when (g.vence_em is not null and g.vence_em < public.hoje())
           or (g.prazo_km is not null and g.km_inicial is not null and m.km_atual > g.km_inicial + g.prazo_km) then 'vencida'
         when g.status = 'acionada' then 'acionada'
         when g.vence_em is not null and g.vence_em <= public.hoje() + 30 then 'vencendo'
         else 'ativa'
       end as situacao
from public.garantias g
left join public.motos m on m.id = g.moto_id
left join public.clientes cl on cl.id = g.cliente_id
left join public.contratos ct on ct.id = g.contrato_id
left join public.ordens_servico o on o.id = g.os_id;

-- "Acionar garantia": registra o acionamento e marca a garantia como acionada.
create or replace function public.garantia_acionar(p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.garantias;
  v_id uuid;
begin
  perform public.exigir('garantias', 'editar');
  select * into g from public.garantias where id = p_id for update;
  if g.status in ('encerrada', 'cancelada') then
    raise exception 'Esta garantia está encerrada.' using errcode = 'P0001';
  end if;
  insert into public.garantia_acionamentos (garantia_id, data, km, descricao, os_id)
  values (p_id, coalesce(nullif(p ->> 'data', '')::date, public.hoje()), nullif(p ->> 'km', '')::int, p ->> 'descricao',
          nullif(p ->> 'os_id', '')::uuid)
  returning id into v_id;
  update public.garantias set status = 'acionada' where id = p_id;
  return v_id;
end;
$$;

create or replace function public.garantia_resultado(p_acionamento uuid, p_status text, p_resultado text, p_custo numeric default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.garantia_acionamentos;
begin
  perform public.exigir('garantias', 'editar');
  if p_status not in ('em_analise', 'aprovado', 'negado', 'resolvido') then
    raise exception 'Resultado inválido.' using errcode = 'P0001';
  end if;
  if p_status in ('negado', 'resolvido') and length(trim(coalesce(p_resultado, ''))) < 3 then
    raise exception 'Descreva o resultado.' using errcode = 'P0001';
  end if;
  update public.garantia_acionamentos set status = p_status, resultado = coalesce(p_resultado, ''), custo = p_custo
  where id = p_acionamento returning * into a;
  if a.id is null then
    raise exception 'Acionamento não encontrado.' using errcode = 'P0001';
  end if;
  -- Sem acionamentos pendentes, a garantia volta a ficar ativa.
  if not exists (select 1 from public.garantia_acionamentos where garantia_id = a.garantia_id and status in ('em_analise', 'aprovado')) then
    update public.garantias set status = 'ativa' where id = a.garantia_id and status = 'acionada';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  Patrimônio
-- ---------------------------------------------------------------------
create type public.patrimonio_estado as enum ('novo', 'bom', 'regular', 'danificado', 'baixado');

create table public.categorias_patrimonio (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  vida_util_meses integer not null default 60 check (vida_util_meses > 0),
  ativo boolean not null default true
);
insert into public.categorias_patrimonio (nome, vida_util_meses) values
  ('Capacetes', 36), ('Baús', 60), ('Suportes de celular', 24), ('Rastreadores', 36), ('Chaves reserva', 120),
  ('Ferramentas', 60), ('Computadores e eletrônicos', 60), ('Móveis', 120), ('Comunicação visual', 60), ('Outros', 60);
create trigger categorias_patrimonio_auditoria after insert or update on public.categorias_patrimonio
  for each row execute function public.trg_auditoria('configuracoes', 'id');

create table public.patrimonio (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  categoria_id uuid not null references public.categorias_patrimonio (id),
  descricao text not null check (length(trim(descricao)) >= 3),
  marca_modelo text not null default '',
  numero_serie text not null default '',
  foto_path text,
  nota_fiscal text not null default '',
  nf_arquivo_path text,
  valor_compra numeric(12, 2) check (valor_compra is null or valor_compra >= 0),
  data_compra date,
  localizacao text not null default 'Loja',
  responsavel text not null default '',
  estado public.patrimonio_estado not null default 'novo',
  contrato_id uuid references public.contratos (id),
  baixado_em timestamptz,
  baixa_motivo text not null default '',
  observacoes text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index patrimonio_contrato on public.patrimonio (contrato_id) where contrato_id is not null;
create index patrimonio_categoria on public.patrimonio (categoria_id);

create table public.patrimonio_movimentos (
  id uuid primary key default gen_random_uuid(),
  patrimonio_id uuid not null references public.patrimonio (id) on delete restrict,
  tipo text not null check (tipo in ('cadastro', 'emprestimo', 'devolucao', 'transferencia', 'estado', 'baixa', 'nao_devolvido')),
  contrato_id uuid references public.contratos (id),
  de text not null default '',
  para text not null default '',
  estado public.patrimonio_estado,
  observacao text not null default '',
  criado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index on public.patrimonio_movimentos (patrimonio_id, criado_em desc);

create or replace function public.patrimonio_numerar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(new.numero, '') = '' then
    new.numero := public.proximo_numero('PT');
  end if;
  return new;
end;
$$;
create trigger patrimonio_numero before insert on public.patrimonio for each row execute function public.patrimonio_numerar();

create or replace function public.patrimonio_cadastro_mov()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.patrimonio_movimentos (patrimonio_id, tipo, para, estado)
  values (new.id, 'cadastro', concat_ws(' · ', nullif(new.localizacao, ''), nullif(new.responsavel, '')), new.estado);
  return null;
end;
$$;
create trigger patrimonio_cadastro after insert on public.patrimonio for each row execute function public.patrimonio_cadastro_mov();

-- Estado, localização, vínculo com contrato e baixa só mudam pelas ações (geram movimentação).
create or replace function public.patrimonio_proteger()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') and (
       new.contrato_id is distinct from old.contrato_id or new.baixado_em is distinct from old.baixado_em
       or new.numero is distinct from old.numero
       or (old.estado = 'baixado' and new.estado is distinct from old.estado)
       or new.estado = 'baixado' and old.estado <> 'baixado') then
    raise exception 'Use as ações do patrimônio (emprestar, devolver, baixar).' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger patrimonio_proteger before update on public.patrimonio for each row execute function public.patrimonio_proteger();

create trigger patrimonio_atualizado before update on public.patrimonio for each row execute function public.tocar_atualizado_em();
create trigger patrimonio_auditoria after insert or update on public.patrimonio
  for each row execute function public.trg_auditoria('patrimonio', 'id');

-- Depreciação linear simples pela vida útil da categoria.
create or replace function public.patrimonio_valor_atual(p_valor numeric, p_data date, p_vida_meses integer)
returns numeric
language sql
stable
as $$
  select case
    when p_valor is null then null
    when p_data is null then p_valor
    else round(p_valor * greatest(0, 1 - (
      (extract(year from age(public.hoje(), p_data)) * 12 + extract(month from age(public.hoje(), p_data)))::numeric / p_vida_meses
    )), 2)
  end;
$$;

create or replace view public.v_patrimonio with (security_invoker = true) as
select p.*, c.nome as categoria, c.vida_util_meses,
       public.patrimonio_valor_atual(case when p.estado = 'baixado' then 0 else p.valor_compra end, p.data_compra, c.vida_util_meses) as valor_atual,
       ct.numero as contrato_numero, ct.status::text as contrato_status, cl.nome as cliente_nome, cl.id as cliente_id
from public.patrimonio p
join public.categorias_patrimonio c on c.id = p.categoria_id
left join public.contratos ct on ct.id = p.contrato_id
left join public.clientes cl on cl.id = ct.cliente_id;

-- Ações: emprestar (vincular ao contrato), devolver, transferir, mudar estado, baixar.
create or replace function public.patrimonio_acao(p_id uuid, p_acao text, p jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.patrimonio;
  ct public.contratos;
  v_estado public.patrimonio_estado;
  v_obs text := coalesce(p ->> 'observacao', '');
begin
  select * into b from public.patrimonio where id = p_id for update;
  if b.id is null then
    raise exception 'Item não encontrado.' using errcode = 'P0001';
  end if;
  if b.estado = 'baixado' then
    raise exception 'Este item já foi baixado.' using errcode = 'P0001';
  end if;

  if p_acao = 'emprestar' then
    if not (public.pode('patrimonio', 'editar') or public.pode('contratos', 'editar')) then
      raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
    end if;
    if b.contrato_id is not null then
      raise exception 'O item % já está com outro contrato.', b.numero using errcode = 'P0001';
    end if;
    if b.estado = 'danificado' then
      raise exception 'Item danificado não pode ser entregue ao cliente.' using errcode = 'P0001';
    end if;
    select * into ct from public.contratos where id = (p ->> 'contrato_id')::uuid and excluido_em is null;
    if ct.id is null or ct.status not in ('aprovado', 'aguardando_assinatura', 'ativo', 'suspenso') then
      raise exception 'Escolha um contrato aprovado ou ativo.' using errcode = 'P0001';
    end if;
    update public.patrimonio set contrato_id = ct.id where id = p_id;
    insert into public.patrimonio_movimentos (patrimonio_id, tipo, contrato_id, de, para, estado, observacao)
    values (p_id, 'emprestimo', ct.id, b.localizacao, 'Cliente — ' || ct.numero, b.estado, v_obs);
    perform public.auditar('patrimonio', p_id::text, 'contratos', ct.id::text, 'patrimonio', b.numero || ' (' || b.descricao || ') entregue ao cliente');

  elsif p_acao in ('devolver', 'nao_devolvido') then
    if not (public.pode('patrimonio', 'editar') or public.pode('contratos', 'editar')) then
      raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
    end if;
    if b.contrato_id is null then
      raise exception 'Este item não está com cliente.' using errcode = 'P0001';
    end if;
    if p_acao = 'devolver' then
      v_estado := coalesce(nullif(p ->> 'estado', '')::public.patrimonio_estado, b.estado);
      if v_estado = 'baixado' then
        raise exception 'Use a baixa para itens perdidos.' using errcode = 'P0001';
      end if;
      update public.patrimonio set contrato_id = null, estado = v_estado,
        localizacao = coalesce(nullif(p ->> 'localizacao', ''), 'Loja') where id = p_id;
      insert into public.patrimonio_movimentos (patrimonio_id, tipo, contrato_id, de, para, estado, observacao)
      values (p_id, 'devolucao', b.contrato_id, 'Cliente', coalesce(nullif(p ->> 'localizacao', ''), 'Loja'), v_estado, v_obs);
      perform public.auditar('patrimonio', p_id::text, 'contratos', b.contrato_id::text, 'patrimonio',
        b.numero || ' devolvido (' || v_estado || ')');
    else
      if length(trim(v_obs)) < 3 then
        raise exception 'Descreva o que aconteceu.' using errcode = 'P0001';
      end if;
      update public.patrimonio set contrato_id = null, estado = 'baixado', baixado_em = now(), baixa_motivo = 'Não devolvido: ' || v_obs where id = p_id;
      insert into public.patrimonio_movimentos (patrimonio_id, tipo, contrato_id, de, estado, observacao)
      values (p_id, 'nao_devolvido', b.contrato_id, 'Cliente', 'baixado', v_obs);
      perform public.auditar('patrimonio', p_id::text, 'contratos', b.contrato_id::text, 'patrimonio', b.numero || ' não devolvido: ' || v_obs);
    end if;

  elsif p_acao = 'transferir' then
    perform public.exigir('patrimonio', 'editar');
    if b.contrato_id is not null then
      raise exception 'Item com cliente: registre a devolução primeiro.' using errcode = 'P0001';
    end if;
    update public.patrimonio set localizacao = coalesce(nullif(p ->> 'localizacao', ''), localizacao),
      responsavel = coalesce(p ->> 'responsavel', responsavel) where id = p_id;
    insert into public.patrimonio_movimentos (patrimonio_id, tipo, de, para, estado, observacao)
    values (p_id, 'transferencia', concat_ws(' · ', nullif(b.localizacao, ''), nullif(b.responsavel, '')),
            concat_ws(' · ', nullif(coalesce(nullif(p ->> 'localizacao', ''), b.localizacao), ''), nullif(coalesce(p ->> 'responsavel', b.responsavel), '')),
            b.estado, v_obs);

  elsif p_acao = 'estado' then
    perform public.exigir('patrimonio', 'editar');
    v_estado := (p ->> 'estado')::public.patrimonio_estado;
    if v_estado = 'baixado' then
      raise exception 'Use a baixa.' using errcode = 'P0001';
    end if;
    update public.patrimonio set estado = v_estado where id = p_id;
    insert into public.patrimonio_movimentos (patrimonio_id, tipo, estado, observacao) values (p_id, 'estado', v_estado, v_obs);

  elsif p_acao = 'baixar' then
    if not public.eh_gerencia() then
      raise exception 'Só gerente ou administrador dá baixa no patrimônio.' using errcode = '42501';
    end if;
    if b.contrato_id is not null then
      raise exception 'Item com cliente: registre a devolução ou "não devolvido".' using errcode = 'P0001';
    end if;
    if length(trim(v_obs)) < 5 then
      raise exception 'Informe o motivo da baixa.' using errcode = 'P0001';
    end if;
    update public.patrimonio set estado = 'baixado', baixado_em = now(), baixa_motivo = v_obs where id = p_id;
    insert into public.patrimonio_movimentos (patrimonio_id, tipo, de, estado, observacao) values (p_id, 'baixa', b.localizacao, 'baixado', v_obs);
  else
    raise exception 'Ação inválida.' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  Termo de garantia (modelo de documento)
-- ---------------------------------------------------------------------
alter table public.modelos_documento drop constraint modelos_documento_tipo_check;
alter table public.modelos_documento add constraint modelos_documento_tipo_check check (tipo in (
  'contrato_locacao', 'contrato_locacao_compra', 'contrato_venda', 'aditivo', 'termo_entrega', 'termo_devolucao', 'recibo',
  'termo_quitacao', 'termo_garantia'
));
drop policy "modelos ver" on public.modelos_documento;
create policy "modelos ver" on public.modelos_documento for select using (
  public.pode('contratos', 'ver') or public.pode('configuracoes', 'ver') or public.pode('garantias', 'ver') or public.pode('manutencao', 'ver'));

insert into public.modelos_documento (tipo, titulo, conteudo) values
('termo_garantia', 'Termo de garantia', $t$## TERMO DE GARANTIA

A {{empresa.razao_social}}, CNPJ {{empresa.cnpj}}, concede a {{cliente.nome}}, CPF {{cliente.cpf}}, garantia sobre a motocicleta {{moto.marca}} {{moto.modelo}}, placa {{moto.placa}}, chassi {{moto.chassi}}, vendida em {{garantia.data_inicio}}.

## COBERTURA
{{garantia.cobertura}}
{{garantia.descricao}}

## PRAZO
{{garantia.prazo}}, contados a partir de {{garantia.data_inicio}}.

## CONDIÇÕES
[Condições, exclusões e procedimento para acionar a garantia a definir pela VIP LOC e assessoria jurídica.]

Fortaleza, {{data.hoje}}.


______________________________________
{{empresa.razao_social}}


______________________________________
{{cliente.nome}}
$t$);

-- O aditivo passa a trazer as alterações preenchidas automaticamente.
update public.modelos_documento set conteudo = $t$## TERMO ADITIVO Nº {{aditivo.numero}} AO CONTRATO Nº {{contrato.numero}}

Partes: {{empresa.razao_social}}, CNPJ {{empresa.cnpj}}, e {{cliente.nome}}, CPF {{cliente.cpf}}.

## ALTERAÇÃO
{{aditivo.descricao}}

## CONDIÇÕES A PARTIR DESTE ADITIVO
Motocicleta: {{moto.marca}} {{moto.modelo}}, placa {{moto.placa}}.
Valor por período ({{contrato.periodicidade}}): {{contrato.valor_periodo}}.
Próximo vencimento: {{aditivo.proximo_vencimento}}.

As demais cláusulas do contrato original permanecem inalteradas.
[Cláusulas adicionais a definir pela VIP LOC e assessoria jurídica.]

Fortaleza, {{data.hoje}}.


______________________________________
{{empresa.razao_social}}


______________________________________
{{cliente.nome}}
$t$
where tipo = 'aditivo' and conteudo like '%[Descrever as alterações acordadas.]%';

-- ---------------------------------------------------------------------
--  RLS
-- ---------------------------------------------------------------------
alter table public.garantias enable row level security;
alter table public.garantia_acionamentos enable row level security;
alter table public.categorias_patrimonio enable row level security;
alter table public.patrimonio enable row level security;
alter table public.patrimonio_movimentos enable row level security;

create policy "garantias ver" on public.garantias for select using (public.pode('garantias', 'ver'));
create policy "garantias criar" on public.garantias for insert with check (public.pode('garantias', 'criar'));
create policy "garantias editar" on public.garantias for update using (public.pode('garantias', 'editar'))
  with check (public.pode('garantias', 'editar') and (status <> 'cancelada' or public.eh_gerencia()));
create policy "acionamentos ver" on public.garantia_acionamentos for select using (public.pode('garantias', 'ver'));

create policy "categorias patrimonio ver" on public.categorias_patrimonio for select using (public.eh_equipe());
create policy "categorias patrimonio criar" on public.categorias_patrimonio for insert with check (public.pode('configuracoes', 'editar'));
create policy "categorias patrimonio editar" on public.categorias_patrimonio for update using (public.pode('configuracoes', 'editar'))
  with check (public.pode('configuracoes', 'editar'));

-- Atendimento vê os itens emprestados no contrato (para conferir na devolução).
create policy "patrimonio ver" on public.patrimonio for select using (
  public.pode('patrimonio', 'ver') or (contrato_id is not null and public.pode('contratos', 'ver'))
  or (estado <> 'baixado' and public.pode('contratos', 'editar')));
create policy "patrimonio criar" on public.patrimonio for insert with check (public.pode('patrimonio', 'criar'));
create policy "patrimonio editar" on public.patrimonio for update using (public.pode('patrimonio', 'editar')) with check (public.pode('patrimonio', 'editar'));
create policy "patrimonio movimentos ver" on public.patrimonio_movimentos for select using (public.pode('patrimonio', 'ver'));
