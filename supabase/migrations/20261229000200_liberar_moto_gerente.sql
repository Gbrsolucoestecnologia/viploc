-- Gerente pode liberar a moto sem contrato assinado, com justificativa registrada no histórico.
-- A vistoria de entrega continua obrigatória para todos.
drop function if exists public.contrato_ativar(uuid);

create or replace function public.contrato_ativar(p_id uuid, p_justificativa text default null)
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
  v_assinado boolean;
begin
  perform public.exigir('contratos', 'editar');
  select * into ct from public.contratos where id = p_id for update;
  if ct.status <> 'aguardando_assinatura' then
    raise exception 'O contrato precisa estar aguardando assinatura.' using errcode = 'P0001';
  end if;
  v_assinado := exists (select 1 from public.contrato_versoes where contrato_id = p_id and assinado and excluido_em is null);
  if not v_assinado then
    if not public.eh_gerencia() then
      raise exception 'Marque uma versão do contrato como assinada antes de liberar a moto.' using errcode = 'P0001';
    end if;
    if length(trim(coalesce(p_justificativa, ''))) < 5 then
      raise exception 'Informe a justificativa para liberar a moto sem o contrato assinado.' using errcode = 'P0001';
    end if;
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
  if not v_assinado then
    perform public.auditar('contratos', p_id::text, 'contratos', p_id::text, 'liberou',
      'Moto liberada sem contrato assinado pelo gerente: ' || p_justificativa);
  end if;
  perform public.rotina_cobrancas_contrato(p_id);
end;
$$;

revoke execute on function public.contrato_ativar(uuid, text) from public, anon;
grant execute on function public.contrato_ativar(uuid, text) to authenticated;
