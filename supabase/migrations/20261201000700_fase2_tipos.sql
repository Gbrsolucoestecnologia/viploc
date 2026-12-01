-- =====================================================================
--  07. Fase 2 — novos valores de enum (arquivo separado: um valor novo de
--  enum só pode ser usado depois que a transação que o criou terminar).
-- =====================================================================
alter type public.contrato_status add value if not exists 'suspenso' after 'ativo';
