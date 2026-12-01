-- =====================================================================
--  06. Modelos de documento (contratos, termos, recibos) com variáveis
--  Os textos iniciais são uma ESTRUTURA BASE: as cláusulas devem ser
--  revisadas pela VIP LOC e pela assessoria jurídica antes do uso.
-- =====================================================================

create table public.modelos_documento (
  tipo text primary key check (tipo in (
    'contrato_locacao', 'contrato_locacao_compra', 'contrato_venda', 'aditivo', 'termo_entrega', 'termo_devolucao', 'recibo', 'termo_quitacao'
  )),
  titulo text not null,
  conteudo text not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.profiles (id) default auth.uid()
);
create trigger modelos_documento_atualizado before update on public.modelos_documento for each row execute function public.tocar_atualizado_em();
create trigger modelos_documento_auditoria after insert or update on public.modelos_documento
  for each row execute function public.trg_auditoria('configuracoes', 'tipo');

alter table public.modelos_documento enable row level security;
create policy "modelos ver" on public.modelos_documento for select using (public.pode('contratos', 'ver') or public.pode('configuracoes', 'ver'));
create policy "modelos editar" on public.modelos_documento for update using (public.pode('configuracoes', 'editar')) with check (public.pode('configuracoes', 'editar'));

insert into public.modelos_documento (tipo, titulo, conteudo) values
('contrato_locacao', 'Contrato de locação de motocicleta', $t$## CONTRATO DE LOCAÇÃO DE MOTOCICLETA Nº {{contrato.numero}}

## 1. PARTES
LOCADORA: {{empresa.razao_social}}, CNPJ {{empresa.cnpj}}, com sede em {{empresa.endereco}}.
LOCATÁRIO(A): {{cliente.nome}}, CPF {{cliente.cpf}}, RG {{cliente.rg}}, CNH nº {{cliente.cnh_numero}} (categoria {{cliente.cnh_categoria}}, validade {{cliente.cnh_validade}}), residente em {{cliente.endereco}}, telefone {{cliente.telefone}}.

## 2. OBJETO
Locação da motocicleta {{moto.marca}} {{moto.modelo}}, ano {{moto.ano}}, cor {{moto.cor}}, placa {{moto.placa}}, RENAVAM {{moto.renavam}}, chassi {{moto.chassi}}, entregue com {{moto.km}} km.

## 3. CONDIÇÕES
Modalidade: {{contrato.modalidade}}.
Valor por período ({{contrato.periodicidade}}): {{contrato.valor_periodo}}.
Duração: {{contrato.num_periodos}} período(s), com início em {{contrato.data_inicio}} e primeiro vencimento em {{contrato.primeiro_vencimento}}.
Caução: {{contrato.caucao}}.
Limite de quilometragem por semana: {{contrato.km_semana}}.
Multa por atraso: {{contrato.multa}}% e juros de {{contrato.juros}}% ao dia.

## 4. OBRIGAÇÕES DO LOCATÁRIO
[Cláusulas a definir pela VIP LOC e assessoria jurídica: uso, conservação, manutenção, multas de trânsito, sinistros, rastreamento, devolução.]

## 5. RESCISÃO E DEVOLUÇÃO
[Cláusulas a definir pela VIP LOC e assessoria jurídica.]

## 6. FORO
Fica eleito o foro da comarca de Fortaleza/CE.

Fortaleza, {{data.hoje}}.


______________________________________
{{empresa.razao_social}}


______________________________________
{{cliente.nome}} — CPF {{cliente.cpf}}
$t$),
('contrato_locacao_compra', 'Contrato de locação com opção de compra', $t$## CONTRATO DE LOCAÇÃO COM OPÇÃO DE COMPRA Nº {{contrato.numero}}

## 1. PARTES
LOCADORA: {{empresa.razao_social}}, CNPJ {{empresa.cnpj}}, com sede em {{empresa.endereco}}.
LOCATÁRIO(A): {{cliente.nome}}, CPF {{cliente.cpf}}, RG {{cliente.rg}}, CNH nº {{cliente.cnh_numero}} (categoria {{cliente.cnh_categoria}}, validade {{cliente.cnh_validade}}), residente em {{cliente.endereco}}, telefone {{cliente.telefone}}.

## 2. OBJETO
Locação, com opção de compra ao final, da motocicleta {{moto.marca}} {{moto.modelo}}, ano {{moto.ano}}, cor {{moto.cor}}, placa {{moto.placa}}, RENAVAM {{moto.renavam}}, chassi {{moto.chassi}}, entregue com {{moto.km}} km.

## 3. CONDIÇÕES
Valor por período ({{contrato.periodicidade}}): {{contrato.valor_periodo}}.
Duração: {{contrato.num_periodos}} período(s), com início em {{contrato.data_inicio}} e primeiro vencimento em {{contrato.primeiro_vencimento}}.
Caução: {{contrato.caucao}}.
Valor residual para compra ao final: {{contrato.valor_residual}}.
Multa por atraso: {{contrato.multa}}% e juros de {{contrato.juros}}% ao dia.

## 4. OPÇÃO DE COMPRA
Quitadas todas as parcelas e o valor residual, a propriedade da motocicleta será transferida ao LOCATÁRIO.
[Regras de quitação antecipada, transferência e custos a definir pela VIP LOC e assessoria jurídica.]

## 5. OBRIGAÇÕES DO LOCATÁRIO
[Cláusulas a definir pela VIP LOC e assessoria jurídica.]

## 6. FORO
Fica eleito o foro da comarca de Fortaleza/CE.

Fortaleza, {{data.hoje}}.


______________________________________
{{empresa.razao_social}}


______________________________________
{{cliente.nome}} — CPF {{cliente.cpf}}
$t$),
('contrato_venda', 'Contrato de venda parcelada', $t$## CONTRATO DE COMPRA E VENDA PARCELADA Nº {{contrato.numero}}

VENDEDORA: {{empresa.razao_social}}, CNPJ {{empresa.cnpj}}.
COMPRADOR(A): {{cliente.nome}}, CPF {{cliente.cpf}}.
Objeto: motocicleta {{moto.marca}} {{moto.modelo}}, placa {{moto.placa}}, chassi {{moto.chassi}}.
Entrada: {{contrato.caucao}}. Parcelas: {{contrato.num_periodos}} de {{contrato.valor_periodo}} ({{contrato.periodicidade}}), primeiro vencimento em {{contrato.primeiro_vencimento}}.

[Cláusulas a definir pela VIP LOC e assessoria jurídica.]

Fortaleza, {{data.hoje}}.


______________________________________
{{empresa.razao_social}}


______________________________________
{{cliente.nome}} — CPF {{cliente.cpf}}
$t$),
('aditivo', 'Aditivo contratual', $t$## TERMO ADITIVO AO CONTRATO Nº {{contrato.numero}}

Partes: {{empresa.razao_social}} e {{cliente.nome}}, CPF {{cliente.cpf}}.
[Descrever as alterações acordadas.]

Fortaleza, {{data.hoje}}.
$t$),
('termo_entrega', 'Termo de entrega', $t$## TERMO DE ENTREGA DE MOTOCICLETA — CONTRATO {{contrato.numero}}

Declaro que recebi a motocicleta {{moto.marca}} {{moto.modelo}}, placa {{moto.placa}}, com {{moto.km}} km, nas condições registradas na vistoria de entrega.

Fortaleza, {{data.hoje}}.


______________________________________
{{cliente.nome}} — CPF {{cliente.cpf}}
$t$),
('termo_devolucao', 'Termo de devolução', $t$## TERMO DE DEVOLUÇÃO DE MOTOCICLETA — CONTRATO {{contrato.numero}}

A motocicleta {{moto.marca}} {{moto.modelo}}, placa {{moto.placa}}, foi devolvida à {{empresa.razao_social}} nas condições registradas na vistoria de devolução.

Fortaleza, {{data.hoje}}.
$t$),
('recibo', 'Recibo', $t$## RECIBO Nº {{pagamento.recibo}}

Recebemos de {{cliente.nome}}, CPF {{cliente.cpf}}, a importância de {{pagamento.valor}}, referente a {{cobranca.descricao}} do contrato {{contrato.numero}}, paga em {{pagamento.data}} via {{pagamento.forma}}.

Fortaleza, {{data.hoje}}.

{{empresa.razao_social}} — CNPJ {{empresa.cnpj}}
$t$),
('termo_quitacao', 'Termo de quitação e transferência', $t$## TERMO DE QUITAÇÃO — CONTRATO {{contrato.numero}}

A {{empresa.razao_social}}, CNPJ {{empresa.cnpj}}, declara que {{cliente.nome}}, CPF {{cliente.cpf}}, quitou integralmente o contrato {{contrato.numero}}, referente à motocicleta {{moto.marca}} {{moto.modelo}}, placa {{moto.placa}}, chassi {{moto.chassi}}, e que a propriedade será transferida ao(à) cliente.

[Prazos e responsabilidades da transferência a definir pela VIP LOC.]

Fortaleza, {{data.hoje}}.


______________________________________
{{empresa.razao_social}}
$t$);
