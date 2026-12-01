-- =====================================================================
--  02. Clientes, leads e frota
-- =====================================================================

create type public.cliente_status as enum ('lead', 'ativo', 'inadimplente', 'encerrado', 'bloqueado');
create type public.lead_status as enum ('novo', 'em_contato', 'proposta', 'fechado', 'perdido');
create type public.lead_interesse as enum ('alugar', 'comprar', 'trocar', 'financiar', 'outro');
create type public.moto_status as enum ('disponivel', 'reservada', 'alugada', 'manutencao', 'parada', 'a_venda', 'vendida');
create type public.moto_finalidade as enum ('locacao', 'venda', 'locacao_compra');

-- ---------------------------------------------------------------------
--  Clientes
-- ---------------------------------------------------------------------
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) >= 3),
  cpf text not null check (public.cpf_valido(cpf)),
  -- LGPD: listagens usam só a versão mascarada (***.569.713-**)
  cpf_mascarado text generated always as ('***.' || substr(cpf, 4, 3) || '.' || substr(cpf, 7, 3) || '-**') stored,
  rg text not null default '',
  data_nascimento date,
  telefone text not null check (telefone ~ '^\d{10,11}$'),
  email text not null default '',
  cep text not null default '',
  endereco text not null default '',
  numero text not null default '',
  complemento text not null default '',
  bairro text not null default '',
  cidade text not null default 'Fortaleza',
  uf text not null default 'CE',
  profissao text not null default '',
  aplicativos text[] not null default '{}',
  cnh_numero text not null default '',
  cnh_categoria text not null default '' check (cnh_categoria = '' or cnh_categoria ~ 'A'),
  cnh_validade date,
  referencia_nome text not null default '',
  referencia_telefone text not null default '',
  status public.cliente_status not null default 'lead',
  motivo_bloqueio text not null default '',
  consentimento_lgpd_em timestamptz,
  observacoes text not null default '',
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create unique index clientes_cpf on public.clientes (cpf) where excluido_em is null;
create index clientes_nome on public.clientes (lower(nome));
create index clientes_telefone on public.clientes (telefone);
create index clientes_status on public.clientes (status) where excluido_em is null;
create index clientes_cnh_validade on public.clientes (cnh_validade) where excluido_em is null;

create table public.cliente_documentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete restrict,
  tipo text not null check (tipo in ('cnh', 'comprovante_residencia', 'selfie_documento', 'outro')),
  titulo text not null default '',
  arquivo_path text not null,
  validade date,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index on public.cliente_documentos (cliente_id);

create table public.cliente_ocorrencias (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id) on delete restrict,
  contrato_id uuid,
  tipo text not null check (tipo in ('multa', 'avaria', 'atraso', 'outro')),
  data date not null default public.hoje(),
  descricao text not null,
  valor numeric(12, 2),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index on public.cliente_ocorrencias (cliente_id);

-- ---------------------------------------------------------------------
--  Leads (formulários e cliques no WhatsApp do site)
-- ---------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null default '',
  telefone text not null default '',
  email text not null default '',
  interesse public.lead_interesse not null default 'alugar',
  origem text not null default 'site',
  mensagem text not null default '',
  status public.lead_status not null default 'novo',
  cliente_id uuid references public.clientes (id),
  responsavel uuid references public.profiles (id),
  observacoes text not null default '',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index leads_status on public.leads (status, criado_em desc) where excluido_em is null;

-- ---------------------------------------------------------------------
--  Frota
-- ---------------------------------------------------------------------
create table public.motos (
  id uuid primary key default gen_random_uuid(),
  placa text not null check (public.placa_valida(placa)),
  marca text not null,
  modelo text not null,
  ano_fabricacao integer check (ano_fabricacao between 1990 and 2100),
  ano_modelo integer check (ano_modelo between 1990 and 2100),
  cor text not null default '',
  cilindrada integer check (cilindrada is null or cilindrada > 0),
  renavam text not null default '',
  chassi text not null default '',
  numero_motor text not null default '',
  km_atual integer not null default 0 check (km_atual >= 0),
  fotos text[] not null default '{}',
  valor_aquisicao numeric(12, 2),
  data_aquisicao date,
  fornecedor text not null default '',
  valor_referencia numeric(12, 2),
  finalidade public.moto_finalidade not null default 'locacao_compra',
  rastreador_id text not null default '',
  status public.moto_status not null default 'disponivel',
  -- Status guardado ao entrar em manutenção, para voltar ao fechar a OS (Fase 2)
  status_anterior public.moto_status,
  -- Vitrine do site
  exibir_no_site boolean not null default false,
  titulo_site text not null default '',
  descricao_site text not null default '',
  caracteristicas_site text[] not null default '{}',
  valor_semanal_site numeric(12, 2),
  preco_venda numeric(12, 2),
  observacoes text not null default '',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create unique index motos_placa on public.motos (placa) where excluido_em is null;
create index motos_status on public.motos (status) where excluido_em is null;

create table public.moto_documentos (
  id uuid primary key default gen_random_uuid(),
  moto_id uuid not null references public.motos (id) on delete restrict,
  tipo text not null check (tipo in ('crlv', 'licenciamento', 'ipva', 'seguro', 'nota_fiscal', 'outro')),
  titulo text not null default '',
  arquivo_path text not null default '',
  validade date,
  valor numeric(12, 2),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index on public.moto_documentos (moto_id);
create index moto_documentos_validade on public.moto_documentos (validade) where excluido_em is null;

-- ---------------------------------------------------------------------
--  Gatilhos
-- ---------------------------------------------------------------------
create trigger clientes_atualizado before update on public.clientes for each row execute function public.tocar_atualizado_em();
create trigger leads_atualizado before update on public.leads for each row execute function public.tocar_atualizado_em();
create trigger motos_atualizado before update on public.motos for each row execute function public.tocar_atualizado_em();

create trigger clientes_auditoria after insert or update on public.clientes
  for each row execute function public.trg_auditoria('clientes', 'id');
create trigger cliente_documentos_auditoria after insert or update on public.cliente_documentos
  for each row execute function public.trg_auditoria('clientes', 'cliente_id');
create trigger cliente_ocorrencias_auditoria after insert or update on public.cliente_ocorrencias
  for each row execute function public.trg_auditoria('clientes', 'cliente_id');
create trigger leads_auditoria after insert or update on public.leads
  for each row execute function public.trg_auditoria('leads', 'id');
create trigger motos_auditoria after insert or update on public.motos
  for each row execute function public.trg_auditoria('motos', 'id');
create trigger moto_documentos_auditoria after insert or update on public.moto_documentos
  for each row execute function public.trg_auditoria('motos', 'moto_id');

-- Placa sempre em maiúsculas e sem traço; CPF e telefone só com dígitos.
create or replace function public.normalizar_moto()
returns trigger
language plpgsql
as $$
begin
  new.placa := upper(regexp_replace(new.placa, '[^A-Za-z0-9]', '', 'g'));
  return new;
end;
$$;
create trigger motos_normalizar before insert or update of placa on public.motos
  for each row execute function public.normalizar_moto();

create or replace function public.normalizar_cliente()
returns trigger
language plpgsql
as $$
begin
  new.cpf := regexp_replace(new.cpf, '\D', '', 'g');
  new.telefone := regexp_replace(new.telefone, '\D', '', 'g');
  new.referencia_telefone := regexp_replace(new.referencia_telefone, '\D', '', 'g');
  new.cnh_categoria := upper(trim(new.cnh_categoria));
  new.email := lower(trim(new.email));
  -- Bloqueio exige motivo; status bloqueado só pela gerência.
  if new.status = 'bloqueado' and length(trim(new.motivo_bloqueio)) = 0 then
    raise exception 'Informe o motivo do bloqueio.' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status
     and (new.status = 'bloqueado' or old.status = 'bloqueado') and not public.eh_gerencia()
     and auth.uid() is not null then
    raise exception 'Só gerente ou administrador pode bloquear ou desbloquear clientes.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger clientes_normalizar before insert or update on public.clientes
  for each row execute function public.normalizar_cliente();

-- ---------------------------------------------------------------------
--  RLS
-- ---------------------------------------------------------------------
alter table public.clientes enable row level security;
alter table public.cliente_documentos enable row level security;
alter table public.cliente_ocorrencias enable row level security;
alter table public.leads enable row level security;
alter table public.motos enable row level security;
alter table public.moto_documentos enable row level security;

create policy "clientes ver" on public.clientes for select using (public.pode('clientes', 'ver'));
create policy "clientes criar" on public.clientes for insert with check (public.pode('clientes', 'criar'));
create policy "clientes editar" on public.clientes for update using (public.pode('clientes', 'editar')) with check (public.pode('clientes', 'editar'));

create policy "cliente docs ver" on public.cliente_documentos for select using (public.pode('clientes', 'ver'));
create policy "cliente docs criar" on public.cliente_documentos for insert with check (public.pode('clientes', 'editar'));
create policy "cliente docs editar" on public.cliente_documentos for update using (public.pode('clientes', 'editar')) with check (public.pode('clientes', 'editar'));

create policy "ocorrencias ver" on public.cliente_ocorrencias for select using (public.pode('clientes', 'ver'));
create policy "ocorrencias criar" on public.cliente_ocorrencias for insert with check (public.pode('clientes', 'editar'));

create policy "leads ver" on public.leads for select using (public.pode('clientes', 'ver'));
create policy "leads criar" on public.leads for insert with check (public.pode('clientes', 'criar'));
create policy "leads editar" on public.leads for update using (public.pode('clientes', 'editar')) with check (public.pode('clientes', 'editar'));

create policy "motos ver" on public.motos for select using (public.pode('frota', 'ver'));
create policy "motos criar" on public.motos for insert with check (public.pode('frota', 'criar'));
create policy "motos editar" on public.motos for update using (public.pode('frota', 'editar')) with check (public.pode('frota', 'editar'));

create policy "moto docs ver" on public.moto_documentos for select using (public.pode('frota', 'ver'));
create policy "moto docs criar" on public.moto_documentos for insert with check (public.pode('frota', 'editar'));
create policy "moto docs editar" on public.moto_documentos for update using (public.pode('frota', 'editar')) with check (public.pode('frota', 'editar'));

-- Lead vindo do site (anônimo). Limite simples contra envios repetidos.
create or replace function public.registrar_lead(
  p_nome text, p_telefone text, p_email text, p_interesse text, p_origem text, p_mensagem text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_interesse public.lead_interesse;
begin
  if length(trim(coalesce(p_nome, ''))) < 2 and v_tel = '' then
    return;
  end if;
  begin
    v_interesse := coalesce(nullif(p_interesse, ''), 'alugar')::public.lead_interesse;
  exception when invalid_text_representation then
    v_interesse := 'outro';
  end;
  if (select count(*) from public.leads where criado_em > now() - interval '10 minutes'
        and ((v_tel <> '' and telefone = v_tel) or (v_tel = '' and nome = trim(p_nome)))) >= 3 then
    return;
  end if;
  insert into public.leads (nome, telefone, email, interesse, origem, mensagem)
  values (left(trim(coalesce(p_nome, '')), 120), left(v_tel, 11), left(lower(trim(coalesce(p_email, ''))), 160),
          v_interesse, left(coalesce(nullif(p_origem, ''), 'site'), 40), left(coalesce(p_mensagem, ''), 2000));
  perform public.notificar('clientes', 'lead', 'Novo lead do site', coalesce(nullif(trim(p_nome), ''), 'Sem nome') || ' — ' || v_interesse::text,
    '/admin/clientes?aba=leads', 'lead:' || gen_random_uuid());
end;
$$;
