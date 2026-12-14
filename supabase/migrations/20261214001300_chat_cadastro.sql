-- =====================================================================
--  Chat do site: pré-cadastro automático do cliente + alerta no painel
-- =====================================================================
-- O atendente virtual do site pede nome, CPF e WhatsApp. Ao terminar o
-- pré-atendimento, o cliente entra no cadastro como "lead" com
-- cadastro_pendente = true, e a equipe recebe um alerta para ligar e
-- completar o cadastro (CNH, endereço, documentos).

alter table public.clientes
  add column if not exists cadastro_pendente boolean not null default false,
  add column if not exists origem text not null default 'painel';

create index if not exists clientes_cadastro_pendente on public.clientes (criado_em desc)
  where cadastro_pendente and excluido_em is null;

create or replace function public.chat_cadastrar(
  p_nome text, p_cpf text, p_telefone text, p_interesse text, p_resumo text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nome text := left(regexp_replace(trim(coalesce(p_nome, '')), '\s+', ' ', 'g'), 120);
  v_cpf text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_int text := lower(coalesce(p_interesse, ''));
  v_interesse public.lead_interesse;
  v_resumo text := left(coalesce(p_resumo, ''), 1800);
  v_ip text := encode(extensions.digest(public.ip_requisicao(), 'sha256'), 'hex');
  v_id uuid;
  v_novo boolean := false;
begin
  if length(v_tel) in (12, 13) and v_tel like '55%' then
    v_tel := substr(v_tel, 3);
  end if;
  -- Dados mínimos válidos; se faltar algo, não grava nada.
  if length(v_nome) < 3 or not public.cpf_valido(v_cpf) or v_tel !~ '^\d{10,11}$' then
    return;
  end if;

  -- Mesmo limite do registrar_lead (por IP e geral), contra abuso.
  delete from public.lead_envios where criado_em < now() - interval '1 day';
  if (select count(*) from public.lead_envios where ip_hash = v_ip and criado_em > now() - interval '1 hour') >= 6
     or (select count(*) from public.lead_envios where criado_em > now() - interval '10 minutes') >= 40 then
    return;
  end if;
  insert into public.lead_envios (ip_hash) values (v_ip);

  v_interesse := case
    when v_int like '%alug%' then 'alugar'
    when v_int like '%financ%' or v_int like '%compr%' then 'financiar'
    when v_int like '%vend%' then 'trocar'
    else 'outro'
  end::public.lead_interesse;

  -- CPF já cadastrado: não altera nada do cadastro existente (o visitante
  -- não é autenticado); só registra o contato e avisa a equipe.
  select id into v_id from public.clientes where cpf = v_cpf and excluido_em is null;
  if v_id is null then
    begin
      insert into public.clientes (nome, cpf, telefone, status, cadastro_pendente, origem, observacoes, consentimento_lgpd_em)
      values (v_nome, v_cpf, v_tel, 'lead', true, 'chat',
              'Pré-cadastro feito pelo chat do site em ' || to_char(now() at time zone 'America/Fortaleza', 'DD/MM/YYYY HH24:MI') || '.'
              || case when v_resumo <> '' then E'\n' || v_resumo else '' end,
              now())
      returning id into v_id;
      v_novo := true;
    exception when unique_violation then
      select id into v_id from public.clientes where cpf = v_cpf and excluido_em is null;
    end;
  end if;

  if exists (select 1 from public.leads where cliente_id = v_id and origem = 'chat' and criado_em > now() - interval '10 minutes') then
    return;
  end if;

  insert into public.leads (nome, telefone, interesse, origem, mensagem, cliente_id)
  values (v_nome, v_tel, v_interesse, 'chat', v_resumo, v_id);

  perform public.notificar('clientes', 'cadastro_chat',
    case when v_novo then 'Novo cliente pelo chat do site' else 'Cliente voltou pelo chat do site' end,
    v_nome || case when v_novo then ' — ligue e finalize o cadastro.' else ' — já tem cadastro; entre em contato.' end,
    '/admin/clientes/' || v_id, 'chat:' || gen_random_uuid());
end;
$$;

revoke execute on function public.chat_cadastrar(text, text, text, text, text) from public;
grant execute on function public.chat_cadastrar(text, text, text, text, text) to anon, authenticated;
