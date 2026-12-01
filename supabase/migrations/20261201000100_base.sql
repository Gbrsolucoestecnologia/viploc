-- =====================================================================
--  VIP LOC — Sistema de Gestão Integrada
--  01. Base: perfis, permissões, configurações, numerações, auditoria
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
--  Perfis de acesso
-- ---------------------------------------------------------------------
create type public.perfil_usuario as enum ('administrador', 'gerente', 'atendimento', 'mecanico');

-- Um registro por usuário do Supabase Auth. Criado pela função admin-usuarios.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text not null,
  perfil public.perfil_usuario not null default 'atendimento',
  ativo boolean not null default true,
  telefone text not null default '',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Permissões por módulo e perfil (editáveis pelo administrador).
create table public.permissoes (
  perfil public.perfil_usuario not null,
  modulo text not null check (modulo in (
    'dashboard', 'clientes', 'frota', 'contratos', 'financeiro', 'manutencao', 'garantias',
    'patrimonio', 'relatorios', 'site', 'configuracoes', 'usuarios'
  )),
  ver boolean not null default false,
  criar boolean not null default false,
  editar boolean not null default false,
  excluir boolean not null default false,
  primary key (perfil, modulo)
);

insert into public.permissoes (perfil, modulo, ver, criar, editar, excluir)
select 'administrador', m, true, true, true, true
from unnest(array['dashboard','clientes','frota','contratos','financeiro','manutencao','garantias','patrimonio','relatorios','site','configuracoes','usuarios']) m;

-- Gerente: tudo, exceto usuários e configurações críticas (só consulta).
insert into public.permissoes (perfil, modulo, ver, criar, editar, excluir)
select 'gerente', m, true, true, true, true
from unnest(array['dashboard','clientes','frota','contratos','financeiro','manutencao','garantias','patrimonio','relatorios','site']) m;
insert into public.permissoes values ('gerente', 'configuracoes', true, false, false, false);
insert into public.permissoes values ('gerente', 'usuarios', false, false, false, false);

-- Atendimento/Financeiro: clientes, contratos, cobranças e pagamentos.
insert into public.permissoes values
  ('atendimento', 'dashboard', true, false, false, false),
  ('atendimento', 'clientes', true, true, true, false),
  ('atendimento', 'frota', true, false, false, false),
  ('atendimento', 'contratos', true, true, true, false),
  ('atendimento', 'financeiro', true, true, true, false),
  ('atendimento', 'manutencao', false, false, false, false),
  ('atendimento', 'garantias', false, false, false, false),
  ('atendimento', 'patrimonio', false, false, false, false),
  ('atendimento', 'relatorios', true, false, false, false),
  ('atendimento', 'site', false, false, false, false),
  ('atendimento', 'configuracoes', false, false, false, false),
  ('atendimento', 'usuarios', false, false, false, false);

-- Mecânico/Oficina: frota (somente leitura), revisões, OS e garantias.
insert into public.permissoes values
  ('mecanico', 'dashboard', true, false, false, false),
  ('mecanico', 'clientes', false, false, false, false),
  ('mecanico', 'frota', true, false, false, false),
  ('mecanico', 'contratos', false, false, false, false),
  ('mecanico', 'financeiro', false, false, false, false),
  ('mecanico', 'manutencao', true, true, true, false),
  ('mecanico', 'garantias', true, true, true, false),
  ('mecanico', 'patrimonio', false, false, false, false),
  ('mecanico', 'relatorios', false, false, false, false),
  ('mecanico', 'site', false, false, false, false),
  ('mecanico', 'configuracoes', false, false, false, false),
  ('mecanico', 'usuarios', false, false, false, false);

-- Perfil do usuário logado. Retorna null se o usuário estiver inativo, ou
-- se tiver 2FA ativado e a sessão ainda não tiver passado pelo código (aal2).
create or replace function public.perfil_atual()
returns public.perfil_usuario
language sql
stable
security definer
set search_path = public
as $$
  select p.perfil
  from public.profiles p
  where p.id = auth.uid()
    and p.ativo
    and (
      not exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified')
      or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    );
$$;

create or replace function public.eh_equipe()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.perfil_atual() is not null;
$$;

create or replace function public.pode(p_modulo text, p_acao text default 'ver')
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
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

create or replace function public.eh_gerencia()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.perfil_atual() in ('administrador', 'gerente'), false);
$$;

create or replace function public.exigir(p_modulo text, p_acao text default 'ver')
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.pode(p_modulo, p_acao) then
    raise exception 'Seu perfil não tem permissão para esta ação.' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
--  Utilitários
-- ---------------------------------------------------------------------
create or replace function public.hoje()
returns date
language sql
stable
as $$
  select (now() at time zone 'America/Fortaleza')::date;
$$;

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger profiles_atualizado before update on public.profiles
  for each row execute function public.tocar_atualizado_em();

create or replace function public.cpf_valido(p_cpf text)
returns boolean
language plpgsql
immutable
as $$
declare
  d int[];
  s int;
  dv1 int;
  dv2 int;
begin
  if p_cpf !~ '^\d{11}$' or p_cpf ~ '^(\d)\1{10}$' then
    return false;
  end if;
  d := array(select substr(p_cpf, i, 1)::int from generate_series(1, 11) i);
  s := 0;
  for i in 1..9 loop s := s + d[i] * (11 - i); end loop;
  dv1 := case when s % 11 < 2 then 0 else 11 - s % 11 end;
  s := 0;
  for i in 1..10 loop s := s + d[i] * (12 - i); end loop;
  dv2 := case when s % 11 < 2 then 0 else 11 - s % 11 end;
  return dv1 = d[10] and dv2 = d[11];
end;
$$;

-- Placa nos padrões antigo (ABC1234) e Mercosul (ABC1D23).
create or replace function public.placa_valida(p_placa text)
returns boolean
language sql
immutable
as $$
  select p_placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$';
$$;

-- ---------------------------------------------------------------------
--  Configurações (uma linha, editável em Configurações)
-- ---------------------------------------------------------------------
create table public.configuracoes (
  id smallint primary key default 1 check (id = 1),
  empresa jsonb not null default '{}'::jsonb,
  financeiro jsonb not null default '{}'::jsonb,
  mensagens jsonb not null default '{}'::jsonb,
  integracoes jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
create trigger configuracoes_atualizado before update on public.configuracoes
  for each row execute function public.tocar_atualizado_em();

insert into public.configuracoes (id, empresa, financeiro, mensagens) values (
  1,
  jsonb_build_object(
    'razao_social', 'VIPLOC LOCAÇÃO E VENDAS DE MOTOS LTDA',
    'nome_fantasia', 'VIP LOC',
    'cnpj', '',
    'endereco', 'Rua Oscar França, 3877 — Fortaleza, CE',
    'telefones', '(85) 99271-8458',
    'email', '',
    'whatsapp', '5585992718458'
  ),
  -- Regras financeiras: ficam zeradas até a VIP LOC definir os valores.
  jsonb_build_object(
    'multa_percentual', 0,
    'juros_dia_percentual', 0,
    'tolerancia_dias', 0,
    'dias_para_inadimplencia', 3,
    'caucao_padrao', 0,
    'chave_pix', ''
  ),
  jsonb_build_object(
    'cobranca', 'Olá, {{cliente.primeiro_nome}}! Aqui é da VIP LOC. A {{cobranca.descricao}} do contrato {{contrato.numero}}, no valor de {{cobranca.valor}}, venceu em {{cobranca.vencimento}}. Chave Pix: {{empresa.chave_pix}}. Qualquer dúvida, estamos à disposição.',
    'lembrete', 'Olá, {{cliente.primeiro_nome}}! Lembrete da VIP LOC: a {{cobranca.descricao}} do contrato {{contrato.numero}}, no valor de {{cobranca.valor}}, vence em {{cobranca.vencimento}}. Chave Pix: {{empresa.chave_pix}}.',
    'recibo', 'Olá, {{cliente.primeiro_nome}}! Recebemos {{pagamento.valor}} referente à {{cobranca.descricao}} do contrato {{contrato.numero}}. Obrigado!',
    'boas_vindas', 'Olá, {{cliente.primeiro_nome}}! Seja bem-vindo à VIP LOC. Seu contrato {{contrato.numero}} está ativo. Boas corridas!',
    'revisao', 'Olá, {{cliente.primeiro_nome}}! A moto {{moto.placa}} está perto da revisão. Vamos agendar?'
  )
);

-- ---------------------------------------------------------------------
--  Numerações automáticas (CT-AAAA-NNNN, OS-AAAA-NNNN, PT-NNNN, RC-AAAA-NNNN)
-- ---------------------------------------------------------------------
create table public.numeracoes (
  tipo text not null,
  ano integer not null,
  ultimo integer not null default 0,
  primary key (tipo, ano)
);

create or replace function public.proximo_numero(p_tipo text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ano int := case when p_tipo = 'PT' then 0 else extract(year from public.hoje())::int end;
  v_n int;
begin
  insert into public.numeracoes (tipo, ano, ultimo) values (p_tipo, v_ano, 1)
  on conflict (tipo, ano) do update set ultimo = public.numeracoes.ultimo + 1
  returning ultimo into v_n;
  if p_tipo = 'PT' then
    return p_tipo || '-' || lpad(v_n::text, 4, '0');
  end if;
  return p_tipo || '-' || v_ano || '-' || lpad(v_n::text, 4, '0');
end;
$$;

-- ---------------------------------------------------------------------
--  Log de auditoria (quem fez o quê e quando)
--  `entidade` agrupa o histórico: ex. cobranças e pagamentos ficam no
--  histórico do contrato.
-- ---------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro_id text not null,
  entidade text not null default '',
  entidade_id text not null default '',
  acao text not null,
  descricao text not null default '',
  usuario_id uuid default auth.uid(),
  usuario_nome text not null default '',
  dados_antes jsonb,
  dados_depois jsonb,
  criado_em timestamptz not null default now()
);
create index audit_log_entidade on public.audit_log (entidade, entidade_id, criado_em desc);
create index audit_log_criado on public.audit_log (criado_em desc);

create or replace function public.nome_usuario_atual()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select nome from public.profiles where id = auth.uid()), 'Sistema');
$$;

-- Registro manual de uma ação de negócio (aprovação, pagamento, estorno…).
create or replace function public.auditar(
  p_tabela text, p_registro text, p_entidade text, p_entidade_id text, p_acao text, p_descricao text
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_log (tabela, registro_id, entidade, entidade_id, acao, descricao, usuario_nome)
  values (p_tabela, p_registro, p_entidade, p_entidade_id, p_acao, p_descricao, public.nome_usuario_atual());
$$;

-- Gatilho genérico. TG_ARGV[0] = entidade do histórico; TG_ARGV[1] = coluna com o id dela.
create or replace function public.trg_auditoria()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  antes jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  depois jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_reg jsonb := coalesce(depois, antes);
  v_entidade text := coalesce(tg_argv[0], tg_table_name);
  v_col text := coalesce(tg_argv[1], 'id');
begin
  if tg_op = 'UPDATE' and antes - 'atualizado_em' = depois - 'atualizado_em' then
    return new;
  end if;
  insert into public.audit_log (tabela, registro_id, entidade, entidade_id, acao, usuario_nome, dados_antes, dados_depois)
  values (
    tg_table_name, coalesce(v_reg ->> 'id', ''), v_entidade, coalesce(v_reg ->> v_col, ''),
    case tg_op when 'INSERT' then 'criou' when 'UPDATE' then 'editou' else 'excluiu' end,
    public.nome_usuario_atual(), antes, depois
  );
  return coalesce(new, old);
end;
$$;

create trigger configuracoes_auditoria after update on public.configuracoes
  for each row execute function public.trg_auditoria('configuracoes', 'id');
create trigger permissoes_auditoria after insert or update or delete on public.permissoes
  for each row execute function public.trg_auditoria('configuracoes', 'perfil');
create trigger profiles_auditoria after insert or update on public.profiles
  for each row execute function public.trg_auditoria('usuarios', 'id');

-- ---------------------------------------------------------------------
--  Notificações (central do sino)
-- ---------------------------------------------------------------------
create table public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  modulo text not null,
  tipo text not null,
  titulo text not null,
  mensagem text not null default '',
  link text not null default '',
  -- Evita repetir o mesmo alerta: ex. 'cobranca_vencida:<id>'
  chave text not null unique,
  criado_em timestamptz not null default now()
);
create index notificacoes_criado on public.notificacoes (criado_em desc);

create table public.notificacoes_lidas (
  notificacao_id uuid not null references public.notificacoes (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  lida_em timestamptz not null default now(),
  primary key (notificacao_id, usuario_id)
);

create or replace function public.notificar(p_modulo text, p_tipo text, p_titulo text, p_mensagem text, p_link text, p_chave text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notificacoes (modulo, tipo, titulo, mensagem, link, chave)
  values (p_modulo, p_tipo, p_titulo, p_mensagem, p_link, p_chave)
  on conflict (chave) do nothing;
$$;

-- ---------------------------------------------------------------------
--  Bloqueio de login após 5 tentativas erradas (15 minutos)
-- ---------------------------------------------------------------------
create table public.login_tentativas (
  email text primary key,
  falhas integer not null default 0,
  bloqueado_ate timestamptz,
  atualizado_em timestamptz not null default now()
);

create or replace function public.login_status(p_email text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'bloqueado_ate', (select bloqueado_ate from public.login_tentativas where email = lower(trim(p_email)) and bloqueado_ate > now())
  );
$$;

create or replace function public.login_falhou(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.login_tentativas;
begin
  insert into public.login_tentativas (email, falhas) values (lower(trim(p_email)), 1)
  on conflict (email) do update set
    falhas = case when public.login_tentativas.bloqueado_ate is not null and public.login_tentativas.bloqueado_ate <= now()
                  then 1 else public.login_tentativas.falhas + 1 end,
    bloqueado_ate = case when public.login_tentativas.bloqueado_ate is not null and public.login_tentativas.bloqueado_ate <= now()
                         then null else public.login_tentativas.bloqueado_ate end,
    atualizado_em = now()
  returning * into v;
  if v.falhas >= 5 and (v.bloqueado_ate is null or v.bloqueado_ate <= now()) then
    update public.login_tentativas set bloqueado_ate = now() + interval '15 minutes' where email = v.email
    returning * into v;
  end if;
  return jsonb_build_object('falhas', v.falhas, 'bloqueado_ate', v.bloqueado_ate);
end;
$$;

create or replace function public.login_ok()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.login_tentativas where email = lower((select email from auth.users where id = auth.uid()));
$$;

-- ---------------------------------------------------------------------
--  RLS
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.permissoes enable row level security;
alter table public.configuracoes enable row level security;
alter table public.numeracoes enable row level security;
alter table public.audit_log enable row level security;
alter table public.notificacoes enable row level security;
alter table public.notificacoes_lidas enable row level security;
alter table public.login_tentativas enable row level security;

create policy "usuario ve o proprio perfil" on public.profiles for select using (id = auth.uid() or public.pode('usuarios', 'ver'));
create policy "admin altera perfis" on public.profiles for update using (public.pode('usuarios', 'editar')) with check (public.pode('usuarios', 'editar'));
create policy "equipe le permissoes" on public.permissoes for select using (public.eh_equipe());
create policy "admin altera permissoes" on public.permissoes for update using (public.pode('usuarios', 'editar')) with check (public.pode('usuarios', 'editar'));
create policy "equipe le configuracoes" on public.configuracoes for select using (public.eh_equipe());
create policy "admin altera configuracoes" on public.configuracoes for update using (public.pode('configuracoes', 'editar')) with check (public.pode('configuracoes', 'editar'));
create policy "admin le auditoria" on public.audit_log for select using (public.pode('configuracoes', 'ver') or public.eh_gerencia()
  or (entidade in ('clientes') and public.pode('clientes', 'ver'))
  or (entidade in ('motos') and public.pode('frota', 'ver'))
  or (entidade in ('contratos') and public.pode('contratos', 'ver')));
create policy "equipe le notificacoes" on public.notificacoes for select using (public.pode(modulo, 'ver'));
create policy "usuario marca lidas" on public.notificacoes_lidas for all using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- ---------------------------------------------------------------------
--  Permissões das funções
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
grant execute on function public.login_status(text) to anon, authenticated;
grant execute on function public.login_falhou(text) to anon, authenticated;
grant execute on function public.login_ok() to authenticated;
grant execute on function public.perfil_atual() to authenticated;
grant execute on function public.pode(text, text) to authenticated;
grant execute on function public.eh_equipe() to authenticated;
grant execute on function public.eh_gerencia() to authenticated;
grant execute on function public.hoje() to anon, authenticated;
grant execute on function public.cpf_valido(text) to anon, authenticated;
grant execute on function public.placa_valida(text) to authenticated;
