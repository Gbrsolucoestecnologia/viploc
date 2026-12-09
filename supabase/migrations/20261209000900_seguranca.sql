-- =====================================================================
--  Segurança (auditoria de 09/12/2026)
--  1. Bloqueio de login por e-mail + IP (antes, qualquer pessoa travava o
--     login de outra só errando a senha com o e-mail dela).
--  2. Formulário de contato com limite por IP e limite geral (anti-spam).
--  3. Contas a pagar: "paga" só pela ação de pagamento (com caixa).
--  4. Vistorias: "concluída" só pela ação de concluir (com fotos e assinatura).
--  5. Funções internas sem acesso direto; search_path fixo nas demais.
-- =====================================================================

-- IP de quem chamou a API (o Supabase repassa no x-forwarded-for).
create or replace function public.ip_requisicao()
returns text
language sql
stable
set search_path = public
as $$
  select coalesce(nullif(trim(split_part(coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1)), ''), 'desconhecido');
$$;
revoke execute on function public.ip_requisicao() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Login: o bloqueio vale para o e-mail NAQUELE IP.
--    Um atacante só bloqueia a si mesmo; o dono da conta entra de outro lugar.
--    (Contra ataques direto na API de login valem o limite por IP do Supabase,
--    a senha forte e a verificação em duas etapas.)
-- ---------------------------------------------------------------------
drop table if exists public.login_tentativas;
create table public.login_tentativas (
  email text not null,
  ip text not null,
  falhas integer not null default 0,
  bloqueado_ate timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (email, ip)
);
alter table public.login_tentativas enable row level security;

create or replace function public.login_status(p_email text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'bloqueado_ate', (select bloqueado_ate from public.login_tentativas
                      where email = lower(trim(p_email)) and ip = public.ip_requisicao() and bloqueado_ate > now())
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
  v_email text := left(lower(trim(coalesce(p_email, ''))), 160);
  v_ip text := public.ip_requisicao();
begin
  if v_email = '' then
    return jsonb_build_object('falhas', 0, 'bloqueado_ate', null);
  end if;
  -- Limpeza do que já expirou (mantém a tabela pequena).
  delete from public.login_tentativas where atualizado_em < now() - interval '1 day';
  insert into public.login_tentativas (email, ip, falhas) values (v_email, v_ip, 1)
  on conflict (email, ip) do update set
    falhas = case when public.login_tentativas.bloqueado_ate is not null and public.login_tentativas.bloqueado_ate <= now()
                  then 1 else public.login_tentativas.falhas + 1 end,
    bloqueado_ate = case when public.login_tentativas.bloqueado_ate is not null and public.login_tentativas.bloqueado_ate <= now()
                         then null else public.login_tentativas.bloqueado_ate end,
    atualizado_em = now()
  returning * into v;
  if v.falhas >= 5 and (v.bloqueado_ate is null or v.bloqueado_ate <= now()) then
    update public.login_tentativas set bloqueado_ate = now() + interval '15 minutes'
    where email = v.email and ip = v.ip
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

revoke execute on function public.login_status(text), public.login_falhou(text), public.login_ok() from public;
grant execute on function public.login_status(text), public.login_falhou(text) to anon, authenticated;
grant execute on function public.login_ok() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Formulário de contato: no máximo 6 envios por IP por hora e 40 no
--    total a cada 10 minutos (além do limite por telefone que já existia).
-- ---------------------------------------------------------------------
create table if not exists public.lead_envios (
  ip_hash text not null,
  criado_em timestamptz not null default now()
);
create index if not exists lead_envios_ip on public.lead_envios (ip_hash, criado_em);
alter table public.lead_envios enable row level security;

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
  -- Só o resumo do IP fica guardado (LGPD), e por no máximo 1 dia.
  v_ip text := encode(extensions.digest(public.ip_requisicao(), 'sha256'), 'hex');
begin
  if length(trim(coalesce(p_nome, ''))) < 2 and v_tel = '' then
    return;
  end if;
  delete from public.lead_envios where criado_em < now() - interval '1 day';
  if (select count(*) from public.lead_envios where ip_hash = v_ip and criado_em > now() - interval '1 hour') >= 6
     or (select count(*) from public.lead_envios where criado_em > now() - interval '10 minutes') >= 40 then
    return;
  end if;
  insert into public.lead_envios (ip_hash) values (v_ip);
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
  perform public.notificar('clientes', 'lead', 'Novo lead do site', left(coalesce(nullif(trim(p_nome), ''), 'Sem nome'), 120) || ' — ' || v_interesse::text,
    '/admin/clientes?aba=leads', 'lead:' || gen_random_uuid());
end;
$$;
revoke execute on function public.registrar_lead(text, text, text, text, text, text) from public;
grant execute on function public.registrar_lead(text, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Contas a pagar: pela API, a equipe só edita conta em aberto ou cancela
--    com motivo. Pagar (status, valor pago, data, forma, comprovante) só pela
--    função pagar_conta, que também lança a saída no caixa.
-- ---------------------------------------------------------------------
create or replace function public.contas_pagar_proteger()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') and (
       (new.status is distinct from old.status and new.status <> 'cancelada')
       or new.pago_em is distinct from old.pago_em or new.pago_valor is distinct from old.pago_valor
       or new.forma is distinct from old.forma or new.comprovante_path is distinct from old.comprovante_path) then
    raise exception 'Use o botão Pagar para registrar o pagamento da conta.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists contas_pagar_proteger on public.contas_pagar;
create trigger contas_pagar_proteger before update on public.contas_pagar
  for each row execute function public.contas_pagar_proteger();

-- ---------------------------------------------------------------------
-- 4. Vistorias: só a função vistoria_concluir marca como concluída
--    (ela confere fotos obrigatórias e assinatura).
-- ---------------------------------------------------------------------
create or replace function public.vistorias_proteger()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') and (
       new.concluida is distinct from old.concluida or new.contrato_id is distinct from old.contrato_id
       or new.tipo is distinct from old.tipo) then
    raise exception 'Use o botão Concluir vistoria.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists vistorias_proteger on public.vistorias;
create trigger vistorias_proteger before update on public.vistorias
  for each row execute function public.vistorias_proteger();

-- ---------------------------------------------------------------------
-- 5. Funções: menos acesso direto e search_path fixo.
-- ---------------------------------------------------------------------
-- Valor atualizado de uma cobrança: só quem vê financeiro ou contratos
-- (as rotinas automáticas, sem usuário, continuam podendo).
create or replace function public.cobranca_valor_atualizado_seguro_ok()
returns boolean
language sql
stable
set search_path = public
as $$
  select auth.uid() is null or public.pode('financeiro', 'ver') or public.pode('contratos', 'ver');
$$;
revoke execute on function public.cobranca_valor_atualizado_seguro_ok() from public, anon;
grant execute on function public.cobranca_valor_atualizado_seguro_ok() to authenticated;

do $$
declare
  v_src text;
begin
  select prosrc into v_src from pg_proc where oid = 'public.cobranca_valor_atualizado(uuid, date)'::regprocedure;
  if position('cobranca_valor_atualizado_seguro_ok' in v_src) = 0 then
    v_src := regexp_replace(v_src, '\mbegin\M', 'begin
  if not public.cobranca_valor_atualizado_seguro_ok() then
    raise exception ''Seu perfil não tem permissão para esta ação.'' using errcode = ''42501'';
  end if;', '');
    execute format($f$create or replace function public.cobranca_valor_atualizado(p_id uuid, p_data date default null)
      returns jsonb language plpgsql security definer set search_path = public as %L$f$, v_src);
  end if;
end;
$$;
revoke execute on function public.cobranca_valor_atualizado(uuid, date) from public, anon;
grant execute on function public.cobranca_valor_atualizado(uuid, date) to authenticated;

-- Uso interno apenas (as funções do caixa chamam por dentro).
revoke execute on function public.caixa_aberto() from public, anon, authenticated;
-- Usada nas regras das OS (só faz sentido para a equipe logada).
revoke execute on function public.os_editavel(uuid) from public, anon;

-- search_path fixo em todas as funções do schema public que ainda não têm.
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as assinatura
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
    where n.nspname = 'public' and d.objid is null and p.prokind = 'f'
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f.assinatura);
  end loop;
end;
$$;
