-- =====================================================================
--  Contrato padrão da VIP LOC: cláusulas oficiais (14 cláusulas) nos
--  modelos de locação e de locação com opção de compra, com tabelas de
--  qualificação, tabela de multa e bloco de assinaturas. Dados da empresa
--  (CNPJ e endereço) preenchidos só onde ainda estavam vazios.
-- =====================================================================

update public.modelos_documento set titulo = 'Contrato de locação de motocicleta', conteudo = $c$# CONTRATO DE LOCAÇÃO DE MOTOCICLETA
## QUALIFICAÇÃO DAS PARTES E DO VEÍCULO
|# LOCADORA|
| Razão social | {{empresa.razao_social}} (nome fantasia {{empresa.nome_fantasia}}) |
| CNPJ | {{empresa.cnpj}} | Telefone | {{empresa.telefone}} |
| Sede | {{empresa.endereco}} | E-mail | {{empresa.email}} |
|# LOCATÁRIO|
| Nome | {{cliente.nome}} |
| CPF | {{cliente.cpf}} | RG | {{cliente.rg}} |
| Nascimento | {{cliente.nascimento}} | Telefone / WhatsApp | {{cliente.telefone}} |
| Endereço | {{cliente.endereco}} · CEP {{cliente.cep}} |
| E-mail | {{cliente.email}} |
| CNH nº | {{cliente.cnh_numero}} | Categoria / validade | {{cliente.cnh_categoria}} · {{cliente.cnh_validade}} |
|# VEÍCULO|
| Motocicleta | {{moto.marca}} {{moto.modelo}} | Ano | {{moto.ano}} |
| Placa | {{moto.placa}} | Cor | {{moto.cor}} |
| RENAVAM | {{moto.renavam}} | Chassi | {{moto.chassi}} |
| Km na entrega | {{moto.km}} km na data de emissão |
|# CONDIÇÕES|
| Contrato nº | {{contrato.numero}} | Início | {{contrato.data_inicio}} |
| Aluguel | {{contrato.valor_periodo_extenso}} por {{contrato.unidade}} |
| 1º vencimento | {{contrato.primeiro_vencimento}} | Último vencimento | {{contrato.ultimo_vencimento}} |
| Duração | {{contrato.num_periodos_extenso}} {{contrato.unidades}} | Periodicidade | {{contrato.periodicidade}} |
| Caução | {{contrato.caucao_extenso}} |
| Opção de compra | Não prevista nesta modalidade de contrato. |

As partes acima qualificadas CELEBRAM este Instrumento Particular de Locação de Veículo Automotor (“Contrato”), representativo de um negócio entre pessoas capazes, com o objeto lícito e determinado, forma perfeita e sem vícios de quaisquer espécies, que se regerá segundo as cláusulas e disposições a seguir avençadas:

## CLÁUSULA PRIMEIRA: DO OBJETO E PRAZO
O presente contrato tem como objeto a locação do veículo automotor de propriedade da LOCADORA, entregue com todos os equipamentos exigidos pelo Código de Trânsito Brasileiro e em perfeitas condições de uso e segurança, conforme atestado pelo LOCATÁRIO no termo de vistoria anexo, que passa a ser parte indissociável deste contrato.
PARÁGRAFO PRIMEIRO: A presente locação terá validade de {{contrato.num_periodos_extenso}} {{contrato.unidades}}.
PARÁGRAFO SEGUNDO: O LOCADOR declara expressamente que a franquia de quilometragem mensal é livre. A troca de óleo deverá ocorrer a cada 1.000 km (mil quilômetros), exclusivamente na oficina parceira indicada ou previamente autorizada pela LOCADORA, mediante a comprovação através de fotos, vídeos e nota fiscal ou recibo de pagamento a serem enviadas ao LOCADOR. As 2 (duas) primeiras trocas de óleo serão custeadas pela LOCADORA; a partir da 3ª (terceira) troca, o custo será de responsabilidade do LOCATÁRIO/CONTRATANTE.
PARÁGRAFO TERCEIRO: Se o LOCATÁRIO não restituir o veículo na data acordada ou após rescisão, deverá pagar o aluguel correspondente ao período de posse, observada a legislação aplicável. A responsabilidade por danos dependerá de comprovação e nexo causal; caso fortuito ou força maior não geram responsabilidade automática.
PARÁGRAFO QUARTO: A não devolução ensejará notificação documentada e as medidas legais cabíveis para recuperação do veículo e cobrança. Não constitui, por si só, imputação automática de apropriação indébita; eventual responsabilidade criminal dependerá dos requisitos legais e da apuração pelas autoridades competentes.

## CLÁUSULA SEGUNDA: PREÇO E CONDIÇÕES DE PAGAMENTO
Os pagamentos pelo LOCATÁRIO serão realizados, via boleto bancário enviados pelo LOCADOR, em parcelas {{contrato.parcelas}}, no valor de {{contrato.valor_periodo_extenso}} cada.
PARÁGRAFO PRIMEIRO: Caso o dia do vencimento seja em feriado local e/ou nacional, ou ainda, que recaia aos domingos, o vencimento será prorrogado automaticamente para o primeiro dia útil subsequente.
PARÁGRAFO SEGUNDO: O veículo será entregue ao LOCATÁRIO mediante o pagamento antecipado de caução no valor de {{contrato.caucao_extenso}}, com o acréscimo da {{contrato.unidade}} correspondente ao veículo. A caução é independente e não se confunde com a parcela residual prevista na Cláusula Décima Segunda.
PARÁGRAFO TERCEIRO: A caução será devolvida em até 30 (trinta) dias úteis após a devolução da moto, vistoria final e apuração de multas, débitos e danos. Somente obrigações documentadas poderão ser descontadas, com demonstrativo ao LOCATÁRIO e devolução do eventual saldo.
PARÁGRAFO QUARTO: O(s) valor(es) previstos neste instrumento serão reajustados pelo índice IPCA, ou qualquer outro índice que o substitua, a cada 12 (doze) meses, considerando como data base, a assinatura deste Contrato.

## CLÁUSULA TERCEIRA: DA MORA
Em caso de atraso no pagamento do aluguel, aplica-se multa moratória de 2% (dois por cento), correção pelo IPCA e juros de 3% (três por cento) ao mês, respeitada a tolerância de 4 (quatro) dias para regularização, mediante comunicação documentada e observância da legislação aplicável.
PARÁGRAFO PRIMEIRO: Eventuais despesas de cobrança, custas e honorários advocatícios somente poderão ser exigidos quando efetivamente devidos, legalmente cabíveis e devidamente comprovados por documentação, vedada a cobrança automática de percentual fixo.
PARÁGRAFO SEGUNDO: Qualquer recebimento dos pagamentos fora dos prazos avençados constituirá mera tolerância, que não afetará de forma alguma as datas de vencimento daquelas prestações ou demais cláusulas e condições desta composição, nem importará novação ou modificação do ajustado, inclusive quanto aos encargos resultantes da mora.

## CLÁUSULA QUARTA: DO USO, MANUTENÇÃO, CONSERVAÇÃO E DEVOLUÇÃO DO VEÍCULO
O veículo deverá ser conduzido pelo LOCATÁRIO ou condutor previamente autorizado por escrito pela LOCADORA. É proibido ceder, emprestar ou entregar a terceiros não autorizados. Infrações poderão ensejar as medidas e penalidades proporcionais deste contrato, mediante comprovação e notificação, ressalvada a falta de aviso de viagem, que não gera rescisão automática. É vedado utilizar o veículo:
1. sob efeito de álcool, narcóticos, entorpecentes ou medicamentos que possam afetar a capacidade de condução do veículo, bem como autorizar ou entregar a condução do veículo alugado a pessoa sob tais efeitos;
2. para transporte de mercadorias ou materiais não permitidos por lei ou cujas dimensões e/ou características sejam incompatíveis com as especificações do veículo, incluindo, mas não se restringindo a transporte de valores, bebidas, narcóticos, drogas ou qualquer tipo de substância entorpecente;
3. para fins ilícitos;
4. para transporte de explosivos ou materiais inflamáveis;
5. para rebocar, guinchar ou empurrar outro veículo ou objeto;
6. para ensino de condução ou treinamento de motoristas;
7. para escolta, atividades de segurança e/ou socorro;
8. para tráfego em minerações de qualquer tipo ou natureza;
9. em testes, provas de velocidade ou provas desportivas, apostas, "rachas" ou competições de qualquer espécie;
10. realizar viagem fora de Fortaleza e Região Metropolitana sem comunicação prévia, informando destino e período, sujeitando-se apenas à regra específica do Parágrafo Sétimo quanto à falta de aviso;
11. para tráfego em faixas de praia;
12. descumprindo quaisquer das restrições constantes na legislação em vigor e/ou neste Contrato;
13. em vias de trânsito não adequadas e/ou não regulamentadas pelos órgãos públicos, sob pena de caracterizar uso indevido e/ou mau uso do veículo;
14. com as luzes de advertência de óleo ou de temperatura acesas no painel de instrumentos, hipótese em que, caso o LOCATÁRIO persista com o veículo em funcionamento nessas circunstâncias, mesmo por curto espaço de tempo, poderão ocorrer danos ao motor, os quais serão identificados por meio de laudo técnico de empresa especializada;
15. quando se fizer necessário o recolhimento do veículo por inadimplência com tolerância de 4 (quatro) dias;
16. pelo cometimento de 2 (duas) ou mais infrações de trânsito classificadas como grave e/ou gravíssima, com o veículo alugado, no período de até {{contrato.num_periodos_extenso}} {{contrato.unidades}}, mediante o envio de notificação pela LOCADORA ao LOCATÁRIO.
PARÁGRAFO PRIMEIRO: O LOCATÁRIO assume o dever de guarda e conservação do veículo e sua devolução após encerramento ou rescisão regularmente comunicada, sem imputação automática de responsabilidade criminal.
PARÁGRAFO SEGUNDO: O(A) LOCATÁRIO(A), durante o prazo de locação, fica obrigado a zelar pela conservação, perfeita manutenção, boa aparência e bom funcionamento do veículo, ficando ainda responsável pelo custeio integral de todos os serviços necessários à conservação e manutenção preventiva e corretiva do bem, assim como por qualquer dano causado à placa do veículo durante o período de uso, ressalvadas as 2 (duas) primeiras trocas de óleo, custeadas pela LOCADORA nos termos do Parágrafo Segundo da Cláusula Primeira. Todos os serviços de manutenção preventiva e corretiva, revisões, trocas de óleo, substituição de peças e demais reparos necessários ao veículo deverão ser realizados exclusivamente na oficina parceira indicada ou previamente autorizada por escrito pela LOCADORA, não sendo permitido ao(à) LOCATÁRIO(A) realizar ou autorizar serviços em oficinas de sua livre escolha sem prévia autorização da LOCADORA. Fica vedada qualquer alteração no veículo, seja técnica, estética ou mecânica, salvo se previamente a LOCADORA autorizar a alteração por escrito. A LOCADORA não se responsabilizará por nenhum custo de manutenção e/ou conservação do bem, exceto quanto às obrigações de pagamento de IPVA e licenciamento do veículo e às 2 (duas) primeiras trocas de óleo. Devem ser preservados os adesivos originais de fábrica. Não há multa de R$ 1.000 por adesivo. O LOCATÁRIO acompanhará pneus, itens de segurança e manutenção sem excluir as vistorias da LOCADORA. Responsabilidade por danos e reparos dependerá de comprovação, nos termos da Cláusula Décima.
PARÁGRAFO TERCEIRO: Serão realizadas vistorias mensais, podendo ser quinzenais ou extraordinárias mediante aviso documentado com data e turno. A ausência injustificada após esse aviso sujeita o LOCATÁRIO à multa de R$ 50,00 (cinquenta reais). Será concedido prazo adicional de 7 (sete) dias para regularização e comparecimento, nas condições comunicadas, antes das medidas contratuais cabíveis. O acompanhamento de pneus, itens de segurança e manutenção pelo LOCATÁRIO não substitui as vistorias da LOCADORA.
PARÁGRAFO QUARTO: O veículo deverá ser devolvido nas condições da vistoria inicial, ressalvado desgaste normal. Danos reparáveis só serão cobrados com responsabilidade comprovada e documentação dos custos, nos termos da Cláusula Décima.
PARÁGRAFO QUINTO: O LOCATÁRIO deverá devolver o veículo nas condições de limpeza em que o recebeu. Eventual limpeza extraordinária será cobrada somente mediante comprovação do serviço e de seu custo efetivo.
PARÁGRAFO SEXTO: O LOCATÁRIO deverá diligenciar e adotar todas as providências necessárias para minimizar a possibilidade de roubo ou furto do veículo, estacionando-o sempre em locais seguros, tais como garagens e estacionamentos privados, travando a ignição e utilizando os equipamentos de proteção quando fornecidos pela LOCADORA, tais como alarmes, bloqueadores e travas.
PARÁGRAFO SÉTIMO: A circulação é livre em Fortaleza e Região Metropolitana. Para viajar fora da Região Metropolitana, o LOCATÁRIO deverá comunicar previamente à VIPLOC o destino e o período. A viagem sem aviso está sujeita à multa de R$ 100,00 (cem reais), sem rescisão automática apenas pela falta de comunicação. A multa está sujeita à validação jurídica.
PARÁGRAFO OITAVO: A não devolução autoriza medidas legais mediante notificação e documentação, sem imputação automática de apropriação indébita.

## CLÁUSULA QUINTA: DA SUBSTITUIÇÃO DO VEÍCULO
PARÁGRAFO PRIMEIRO: Moto substituta não é garantida e depende de disponibilidade e aprovação expressa da VIPLOC. Mesmo havendo disponibilidade, não haverá obrigação de substituição nas seguintes hipóteses:
1. reboque ou apreensão do veículo pelas autoridades competentes em razão de infrações de trânsito ou irregularidades cometidas pelo LOCATÁRIO;
2. perda/roubo/furto dos documentos, placas, chaves ou dos dispositivos de acionamento do alarme ou sistema antifurto;
3. Perda Total, roubo, furto, incêndio ou apropriação indébita do veículo, salvo quando o LOCATÁRIO indenizar a LOCADORA nos termos deste contrato;
4. Na eventualidade de a Perda Total ser constatada somente após o fornecimento do veículo substituto, este deverá ser devolvido em até 5 (cinco) dias contados da data de constatação da Perda Total, salvo se o LOCATÁRIO indenizar a LOCADORA conforme estabelecido neste termo;
5. uso indevido do veículo;
6. paralisação do veículo para reparo de danos decorrentes da instalação de equipamentos e acessórios pelo LOCATÁRIO;
7. realização de manutenções ou reparos no veículo sem que haja a solicitação prévia de realização dessas atividades e, consequentemente, a LOCADORA não tenha realizado o agendamento dos respectivos serviços aos prestadores de serviços credenciados;
PARÁGRAFO SEGUNDO: A utilização do veículo substituto será regida pelas disposições deste contrato inerentes ao veículo substituído.
PARÁGRAFO TERCEIRO: A LOCADORA manterá a disponibilização do veículo reservado para substituição até o prazo máximo de 1 (uma) hora após o horário previsto para sua retirada, desde que este prazo esteja dentro do período de funcionamento normal da loja. Passado esse período sem que o LOCATÁRIO tenha comparecido à loja, haverá a ocorrência de No Show, ficando o veículo liberado para locação a terceiros eventualmente interessados.
PARÁGRAFO QUARTO: Somente se houver efetiva entrega de moto substituta e for posteriormente comprovada a ausência de direito à substituição, ou se o prazo autorizado de 7 (sete) dias corridos para devolvê-la for ultrapassado, poderá ser cobrado R$ 80,00 (oitenta reais) por dia, nos períodos correspondentes a essas hipóteses, sem prejuízo do aluguel contratado. O pagamento será solicitado por comunicação documentada, em até 24 horas após o recebimento. Não se aplica diária de R$ 80 por indisponibilidade de moto substituta.

## CLÁUSULA SEXTA: DAS MULTAS/INFRAÇÕES DE TRÂNSITO
Multas e infrações de trânsito durante a posse do veículo são de responsabilidade do LOCATÁRIO ou do condutor efetivamente responsável, com identificação do condutor nos procedimentos legais, documentação da autuação e respeito aos direitos de defesa.
PARÁGRAFO PRIMEIRO: O LOCATÁRIO cooperará com a identificação do condutor, fornecendo os dados e documentos necessários. A LOCADORA seguirá os procedimentos e prazos legais perante o órgão autuante, sem assinatura ou imputação automática em nome de pessoa não identificada como responsável.
PARÁGRAFO SEGUNDO: Eventuais encargos pela não identificação do condutor dependerão de documentação e comprovação de descumprimento imputável ao LOCATÁRIO, observada a legislação.
PARÁGRAFO TERCEIRO: A verificação, em todos os órgãos competentes, das multas ativas e inativas será realizada pela LOCADORA.
PARÁGRAFO QUARTO: Uma vez detectada a infração o LOCATÁRIO será informado formalmente pela LOCADORA. Caso o pagamento não seja efetuado dentro das hipóteses apresentadas abaixo acarretarão as seguintes penalidades.
Após a notificação do envio de boleto com as autuações do período de locação, o(a) LOCATÁRIO(A) terá um prazo de 07 (sete) dias corridos para realizar o pagamento integral da infração. Caso o pagamento da multa não seja efetuado no prazo estipulado no item, o(a) LOCADOR(A) reserva-se o direito de, a partir do 08º (oitavo) dia, solicitar o bloqueio remoto e o recolhimento do veículo, sem prejuízo da cobrança dos valores devidos, acrescidos de juros, multas e honorários advocatícios.
Na hipótese de a multa de trânsito ter valor superior à caução prestada pelo(a) LOCATÁRIO(A), o veículo poderá ser recolhido em até 48 (quarenta e oito) horas após a notificação extrajudicial, caso o pagamento não seja comprovado nesse período, sem prejuízo da cobrança dos valores devidos, acrescidos de juros, multas e honorários advocatícios.
O não cumprimento desta cláusula por parte do LOCATÁRIO incidirá na quebra de contrato e consequentemente a devolução do veículo.
PARÁGRAFO QUINTO: Débitos documentados superiores à caução poderão ensejar notificação e medidas de regularização/rescisão conforme a Cláusula Nona, sem automatismo pela simples existência de autuação.

## CLÁUSULA SÉTIMA: DA RESPONSABILIDADE CIVIL
O LOCATÁRIO responderá pelos danos ao veículo e a terceiros quando comprovada sua responsabilidade e o nexo causal, nos limites legais e nas condições da Cláusula Décima, descontados os valores efetivamente pagos pela proteção ou terceiros. Não há responsabilidade automática por caso fortuito ou força maior, nem afastamento de responsabilidades legais da LOCADORA.
PARÁGRAFO PRIMEIRO: Não é exigida contratação de seguro particular para terceiros. A proteção da VIPLOC cobre danos a terceiros nos limites, condições e exclusões reais da apólice/regulamento, que deverão ser disponibilizados e conferidos antes da assinatura; este contrato não amplia coberturas inexistentes.
PARÁGRAFO SEGUNDO: A proteção não afasta responsabilidades legalmente comprovadas. Eventual cobrança observará a apólice real, a documentação do dano, os limites deste contrato e abatimentos, sem duplicidade.
PARÁGRAFO TERCEIRO: Deverá o LOCATÁRIO ainda, na hipótese de serem lavrados autos de infração ou instaurados processos administrativos ou judiciais em desfavor da LOCADORA, como resultado de qualquer fato envolvendo o veículo objeto desta locação, avocar a responsabilidade perante a autoridade competente ou terceiro requerente, desde que reste demonstrado o nexo causal.
PARÁGRAFO QUARTO: Tão logo seja informada pela LOCADORA e configurando-se o nexo de causalidade, deverá o LOCATÁRIO isentar a LOCADORA de qualquer responsabilidade, ônus ou obrigação que lhe estiver sendo imputada, de modo que, na eventualidade de não ser legalmente possível ao LOCATÁRIO assumir o polo passivo em substituição à LOCADORA, obriga-se o LOCATÁRIO a colaborar com a LOCADORA em sua defesa, fornecendo-lhe todos os documentos e informações que lhe forem solicitadas, de modo a possibilitar a sua exclusão do processo ou que a mesma não sofra qualquer tipo de sanção ou prejuízo.
PARÁGRAFO QUINTO: Nas situações discorridas no parágrafo imediatamente anterior, o LOCATÁRIO deverá arcar, ainda, com todos e quaisquer custos ou despesas relativas aos processos, tais como honorários de advogado, custas judiciais, taxas, emolumentos, quantias dadas em caução, que a LOCADORA vier a incorrer para se defender, devendo o LOCATÁRIO, mediante solicitação da LOCADORA, adiantar a esta todos os valores necessários, se der causa à infração administrativa.
PARÁGRAFO SEXTO: A responsabilidade da LOCADORA se dará unicamente sobre os danos diretos a que eventualmente der causa por ação ou omissão, desde que devidamente comprovados em ação judicial transitada em julgado, excluindo-se de sua responsabilidade os lucros cessantes, pensões de natureza acidentária e perdas e danos indiretos. O valor total da indenização eventualmente a ser paga pela LOCADORA será limitado ao somatório dos aluguéis pagos pelo LOCATÁRIO em virtude deste contrato.

## CLÁUSULA OITAVA: INFRAÇÕES E PENALIDADES
Na rescisão antecipada por desistência do LOCATÁRIO ou descumprimento comprovado a ele imputável, após notificação e oportunidade de regularização quando cabível, a multa compensatória observará a {{contrato.unidade}} de vigência e a tabela FIPE na data da rescisão. Não há rescisão automática apenas por viagem sem aviso. Proporcionalidade, validade e eventual cumulação das multas dependem de revisão jurídica:
|# TABELA DE MULTA COMPENSATÓRIA POR RESCISÃO ANTECIPADA|
| Período de vigência | Da 1ª à {{contrato.num_periodos}}ª {{contrato.unidade}} | Multa | 20% (vinte por cento) da tabela FIPE vigente na data da rescisão |

## CLÁUSULA NONA: DA RESCISÃO
O presente contrato poderá ser resolvido ou rescindido pelas partes, a qualquer tempo, nas hipóteses abaixo descritas:
1. Unilateralmente, em caso de inadimplemento do valor da locação pelo(a) LOCATÁRIO(A);
2. Pelo cometimento de 2 (duas) ou mais infrações de trânsito classificadas como grave e/ou gravíssima, com o veículo alugado, no período de até {{contrato.num_periodos_extenso}} {{contrato.unidades}}, mediante o envio de notificação pela LOCADORA ao LOCATÁRIO;
3. Extinção, dissolução, falência ou recuperação judicial ou extrajudicial de qualquer uma das PARTES.
4. Por desistência antecipada do LOCATÁRIO, mediante comunicação documentada, devolução do veículo e apuração dos valores devidos, incluindo a multa da Cláusula Oitava quando cabível;
5. Pelo não aceite ou recusa da indicação do condutor principal do veículo, sem autorização previa da LOCADORA.
PARÁGRAFO PRIMEIRO: Nas hipóteses de rescisão imputáveis ao LOCATÁRIO ou de sua desistência antecipada, aplica-se multa de 20% (vinte por cento) da FIPE vigente na data da rescisão, observados os limites legais. Obrigações documentadas poderão ser compensadas com a caução, mediante demonstrativo e devolução do saldo. Os aluguéis não geram crédito de compra nem reembolso.
PARÁGRAFO SEGUNDO: Será realizada vistoria final na devolução. Débitos, multas e danos de responsabilidade comprovada serão documentados e apurados, descontando-se da caução apenas obrigações documentadas e exigindo eventual complemento legalmente devido.
PARÁGRAFO TERCEIRO: O eventual saldo da caução será restituído em até 30 (trinta) dias úteis após devolução, vistoria final e apuração de multas, débitos e danos, com demonstrativo das deduções documentadas.

## CLÁUSULA DÉCIMA: DAS DEMAIS OBRIGAÇÕES
A VIPLOC disponibiliza proteção/seguro conforme os limites, coberturas e condições reais da apólice/regulamento. Na perda total comum, a responsabilidade contratual é de 30% da FIPE na data do evento, já incluindo a franquia de 10%, vedada cobrança adicional separada desses 10%. A apólice e as regras de responsabilidade deverão ser conferidas juridicamente antes da assinatura.
A proteção da VIPLOC abrange danos a terceiros nos limites e condições reais da apólice, sem exigir seguro particular do LOCATÁRIO para terceiros e sem presumir cobertura, limite ou exclusão não confirmados.
Em caso de roubo, furto (inclusive de acessórios) e acidentes envolvendo ou não terceiros, obriga-se o LOCATÁRIO a:
1. priorizar atendimento médico, polícia e serviços de emergência, conforme necessário e seguro;
2. avisar a VIPLOC assim que for seguro e possível, sem impedir comunicações legalmente obrigatórias;
3. fornecer Boletim de Ocorrência, documentos e fotos disponíveis, respeitados os procedimentos legais e a possibilidade segura de obtê-los;
4. cooperar com a apuração e encaminhamento do veículo à oficina autorizada, conforme orientações da VIPLOC e condições seguras, com custos apenas nos termos do Parágrafo Décimo Terceiro;
5. colher no local do acidente a identificação do terceiro envolvido no acidente, ou seja, nome completo, CNH, RG, CPF e endereço com CEP, bem como obter o número de telefone, a placa do carro e nome de testemunhas que presenciaram o acidente, com a qualificação completa e telefone, se possível;
6. No prazo de até 7 (sete) dias contados do sinistro, enviar à LOCADORA Relatório do evento, conforme modelo disponibilizado pela LOCADORA, contendo a descrição detalhada dos fatos, anexando-se a cópia do Laudo Pericial sempre que houver vítima (fatal ou não).
PARÁGRAFO PRIMEIRO: A caracterização da Perda Total observará laudo e condições reais da proteção/apólice, sujeitas à validação jurídica, sem presumir cobertura. Na perda total comum, a responsabilidade contratual do LOCATÁRIO corresponde a 30% (trinta por cento) da FIPE na data do evento, já incluída a franquia de 10% (dez por cento), sem cobrança adicional separada de franquia. A cobrança será documentada, após comunicação e observados os abatimentos do Parágrafo Décimo Segundo.
PARÁGRAFO SEGUNDO: Para os fins previstos neste contrato, na eventualidade de a tabela FIPE ser substituída ou extinta, será aplicado o valor da tabela emitida em sua substituição e/ou pela média praticada pelo mercado no segmento de compra e venda de veículo, desde que reflita o valor real do bem.
PARÁGRAFO TERCEIRO: O LOCATÁRIO não poderá, sem a prévia e expressa anuência da LOCADORA, realizar reparos e serviços no veículo alugado, bem como promover alterações, modificações, substituições, instalações de equipamentos e acessórios, de qualquer natureza no veículo, ou ainda realizar a instalação de película solar, adesivos, rádios e DVDs, sob pena de não ser reembolsado e arcar com eventuais danos causados ao veículo.
PARÁGRAFO QUARTO: Se ocorrer a apreensão do veículo alugado por responsabilidade do LOCATÁRIO, este deverá arcar com todos os prejuízos causados à LOCADORA, inclusive, mas não se limitando, a valores, despesas, taxas, multas, guincho, diária de pátio e honorários de serviços prestados por terceiros, além do pagamento do aluguel pelo período em que o veículo permanecer apreendido.
PARÁGRAFO QUINTO: O LOCATÁRIO assume a responsabilidade exclusiva pelo eventual transporte de menores de idade no veículo alugado, bem como pela instalação dos equipamentos para transporte de crianças.
PARÁGRAFO SEXTO: A LOCADORA não se responsabiliza por valores e objetos deixados no veículo alugado e nas suas dependências. Da mesma forma, a LOCADORA não se responsabiliza pelos acessórios e equipamentos que tenham sido instalados no veículo locado sem a sua prévia autorização expressa e por escrito, os quais passam a incorporar o veículo e não serão passíveis de reembolso e indenização.
PARÁGRAFO SÉTIMO: A adulteração do hodômetro, quando tecnicamente comprovada, sujeitará o LOCATÁRIO ao pagamento de R$ 1,00 (um real) por quilômetro efetivamente adulterado e comprovado, mediante documentação da apuração, vedada a presunção de quilometragem ou período não demonstrado.
PARÁGRAFO OITAVO: Se o LOCATÁRIO perder as vias originais da documentação de porte obrigatório do veículo e/ou suas respectivas chaves, deverá comunicar a LOCADORA, arcando com todos os custos e despesas para emissão de novos documentos e/ou confecção de novas chaves. O LOCATÁRIO compromete-se a não circular com o veículo em caso de perda da documentação de porte obrigatório, enquanto não receber a nova documentação, sem prejuízo do pagamento do aluguel, sob pena de tornar-se exclusivamente responsável pelas consequências administrativas, policiais e/ou judiciais.
PARÁGRAFO NONO: Rastreador e bloqueador poderão ser utilizados para segurança, recuperação do veículo e outras finalidades legítimas informadas, com base legal, minimização, acesso restrito, retenção adequada e respeito à legislação de proteção de dados. Bloqueios devem preservar a segurança; compartilhamento com autoridades observará a legislação.
PARÁGRAFO DÉCIMO: As Partes se obrigam, no prazo máximo de 15 dias, a dar aviso um ao outro de eventual alteração de seu endereço residencial, eletrônico e telefone indicados no preambulo deste instrumento, bem como outras informações necessárias para sua perfeita localização.
PARÁGRAFO DÉCIMO PRIMEIRO: Caso a Perda Total decorra de conduta grave ou ilícita expressamente vedada neste contrato, como conduzir sob efeito de álcool ou de substância ilícita ou permitir o uso do veículo por terceiro não autorizado, desde que comprovada e com nexo causal com a Perda Total, a indenização prevista no Parágrafo Primeiro corresponderá a 100% (cem por cento) do valor do veículo, conforme a Tabela FIPE vigente na data do evento.
PARÁGRAFO DÉCIMO SEGUNDO: Das indenizações previstas nos Parágrafos Primeiro e Décimo Primeiro serão abatidos os valores efetivamente recebidos pela LOCADORA a título de proteção veicular ou seguro, salvado, recuperação do veículo ou pagamento por terceiros, de modo a evitar cobrança em duplicidade.
PARÁGRAFO DÉCIMO TERCEIRO: Em danos reparáveis, o LOCATÁRIO responderá somente quando comprovada sua responsabilidade, mediante orçamento, notas fiscais ou recibos e demonstrativo, abatidos os valores pagos pela proteção ou por terceiros, sem duplicidade.
PARÁGRAFO DÉCIMO QUARTO: Apenas proprietários ou gerentes autorizados da VIPLOC podem formalizar abertura/acionamento do sinistro perante a proteção/seguro. O LOCATÁRIO avisará a VIPLOC assim que seguro e possível, fornecerá BO, documentos e fotos e cooperará com a apuração. Não se impede atendimento médico, polícia, emergência ou comunicações legalmente obrigatórias.

## CLÁUSULA DÉCIMA PRIMEIRA: VINCULAÇÃO E RESCISÃO CONTRATUAL
O contrato vincula as partes durante o prazo acordado, sem excluir rescisão nas hipóteses da Cláusula Nona, inclusive desistência antecipada comunicada pelo LOCATÁRIO com devolução do veículo e apuração da multa da Cláusula Oitava quando cabível. Não há irrevogabilidade que impeça essas hipóteses ou direitos previstos em lei.

## CLÁUSULA DÉCIMA SEGUNDA: DA AQUISIÇÃO DO VEÍCULO
A presente locação não contempla opção de compra do veículo. Os pagamentos {{contrato.parcelas}} constituem exclusivamente aluguel, não geram crédito de compra e não são reembolsáveis, ressalvada a restituição da caução nos termos das Cláusulas Segunda e Nona. Eventual aquisição do veículo dependerá de novo instrumento, assinado por escrito pelas Partes.

## CLÁUSULA DÉCIMA TERCEIRA: DAS DISPOSIÇÕES GERAIS
Este Contrato será regido e interpretado de acordo com as leis da República Federativa do Brasil.
PARÁGRAFO PRIMEIRO: Este Contrato constitui a totalidade dos entendimentos entre as partes com relação as matérias nele contidas e substitui todos os entendimentos anteriores, sejam orais e ou escritos celebrados entre as Partes. Nenhum complemento, modificação ou renúncia deste Contrato será vinculante, a não ser que seja assinado por escrito pelas Partes a serem vinculadas. Nenhuma renúncia das disposições deste Contrato será considerada ou constituir-se-á em renúncia de qualquer outra disposição aqui presente (independentemente de ser semelhante), nem tal renúncia deverá constituir uma renúncia continua, exceto se expressamente previsto de outra forma.
PARÁGRAFO SEGUNDO: Este Contrato vinculará as Partes, seus sócios, acionistas, diretores, administradores, bem assim seus respectivos sucessores e cessionários autorizados e deverá reverter em benefício dos mesmos, mas nem este Contrato nem quaisquer de seus direitos, benefícios ou obrigações por ele previstos deverão ser cedidos por qualquer Parte, antes de cumpridas as obrigações por cada um assumidas neste instrumento. Nada neste Contrato, expresso ou implícito, tem a intenção de conferir a qualquer pessoa ou entidade que não as Partes e seus respectivos sucessores e cessionários autorizados quaisquer direitos, benefícios ou obrigações decorrentes do presente Contrato.
PARÁGRAFO TERCEIRO: O presente CONTRATO vale como título executivo extrajudicial, na forma do artigo 784, III, do Código de Processo Civil Brasileiro.
PARÁGRAFO QUARTO: Os direitos e recursos previstos neste Contrato são cumulativos e o uso de qualquer direito ou recurso por uma Parte do presente Contrato não exclui ou constitui uma renúncia de seu direito de usar todo e qualquer recurso jurídico. Tais direitos e recursos jurídicos são concedidos em acréscimo a quaisquer outros direitos e recursos que uma Parte possa ter por lei, norma ou de outra forma.
PARÁGRAFO QUINTO: Os ajustes ora compromissados têm objetivo lícito, são feitos de comum acordo e vontade das partes, que são capazes e idôneas, constituindo-se em ato jurídico perfeito, segundo a legislação em vigor, especialmente o artigo 6º, caput e § 1º, da Lei de Introdução ao Código Civil (Decreto Lei nº 4.657 de 04/09/42), livres de qualquer coação, induzimento, constrangimento, imposição ou quaisquer outros vícios de consentimento, que possam acarretar anulabilidade ou nulidade.
PARÁGRAFO SEXTO: O LOCATÁRIO não poderá ceder, delegar ou de outra forma transferir quaisquer dos seus direitos ou obrigações oriundas deste contrato, salvo mediante o consentimento expresso e por escrito da LOCADORA.
PARÁGRAFO SÉTIMO: As comunicações oficiais entre as PARTES, notadamente as que demandem responsabilidade inter partes, deverão ser realizadas por meio dos endereços eletrônicos constantes no preâmbulo deste instrumento, de forma que ser considerará como efetiva a comunicação realizada via e-mail.

## CLÁUSULA DÉCIMA QUARTA: DO FORO
As partes elegem o foro da Comarca de Fortaleza – Ceará, para dirimir as dúvidas, questionamentos ou controvérsias que derivarem deste contrato, com exclusão de qualquer outro, por mais privilegiado que seja. Estando justos e contratados, as partes assinam este instrumento em 2 (duas) vias físicas de igual teor, uma para cada parte, na presença de 2 (duas) testemunhas identificadas com nome completo e CPF.

FORTALEZA/CE, ____ de ________________ de ________.
[[assinatura|LOCADORA|{{empresa.razao_social}} / CNPJ {{empresa.cnpj}}|LOCATÁRIO / CONDUTOR|{{cliente.nome}} / CPF {{cliente.cpf}}]]
[[assinatura|TESTEMUNHA 1|Nome completo: ______________________ / CPF: ______________________|TESTEMUNHA 2|Nome completo: ______________________ / CPF: ______________________]]$c$
where tipo = 'contrato_locacao';

update public.modelos_documento set titulo = 'Contrato de locação com opção de compra', conteudo = $c$# CONTRATO DE LOCAÇÃO DE MOTOCICLETA
## QUALIFICAÇÃO DAS PARTES E DO VEÍCULO
|# LOCADORA|
| Razão social | {{empresa.razao_social}} (nome fantasia {{empresa.nome_fantasia}}) |
| CNPJ | {{empresa.cnpj}} | Telefone | {{empresa.telefone}} |
| Sede | {{empresa.endereco}} | E-mail | {{empresa.email}} |
|# LOCATÁRIO|
| Nome | {{cliente.nome}} |
| CPF | {{cliente.cpf}} | RG | {{cliente.rg}} |
| Nascimento | {{cliente.nascimento}} | Telefone / WhatsApp | {{cliente.telefone}} |
| Endereço | {{cliente.endereco}} · CEP {{cliente.cep}} |
| E-mail | {{cliente.email}} |
| CNH nº | {{cliente.cnh_numero}} | Categoria / validade | {{cliente.cnh_categoria}} · {{cliente.cnh_validade}} |
|# VEÍCULO|
| Motocicleta | {{moto.marca}} {{moto.modelo}} | Ano | {{moto.ano}} |
| Placa | {{moto.placa}} | Cor | {{moto.cor}} |
| RENAVAM | {{moto.renavam}} | Chassi | {{moto.chassi}} |
| Km na entrega | {{moto.km}} km na data de emissão |
|# CONDIÇÕES|
| Contrato nº | {{contrato.numero}} | Início | {{contrato.data_inicio}} |
| Aluguel | {{contrato.valor_periodo_extenso}} por {{contrato.unidade}} |
| 1º vencimento | {{contrato.primeiro_vencimento}} | Último vencimento | {{contrato.ultimo_vencimento}} |
| Duração | {{contrato.num_periodos_extenso}} {{contrato.unidades}} | Periodicidade | {{contrato.periodicidade}} |
| Caução | {{contrato.caucao_extenso}} |
| Opção de compra | Prevista desde o início, com residual final de {{contrato.valor_residual_extenso}}, independente da caução e sem amortização pelos aluguéis. |

As partes acima qualificadas CELEBRAM este Instrumento Particular de Locação de Veículo Automotor (“Contrato”), representativo de um negócio entre pessoas capazes, com o objeto lícito e determinado, forma perfeita e sem vícios de quaisquer espécies, que se regerá segundo as cláusulas e disposições a seguir avençadas:

## CLÁUSULA PRIMEIRA: DO OBJETO E PRAZO
O presente contrato tem como objeto a locação do veículo automotor de propriedade da LOCADORA, entregue com todos os equipamentos exigidos pelo Código de Trânsito Brasileiro e em perfeitas condições de uso e segurança, conforme atestado pelo LOCATÁRIO no termo de vistoria anexo, que passa a ser parte indissociável deste contrato.
PARÁGRAFO PRIMEIRO: A presente locação terá validade de {{contrato.num_periodos_extenso}} {{contrato.unidades}}.
PARÁGRAFO SEGUNDO: O LOCADOR declara expressamente que a franquia de quilometragem mensal é livre. A troca de óleo deverá ocorrer a cada 1.000 km (mil quilômetros), exclusivamente na oficina parceira indicada ou previamente autorizada pela LOCADORA, mediante a comprovação através de fotos, vídeos e nota fiscal ou recibo de pagamento a serem enviadas ao LOCADOR. As 2 (duas) primeiras trocas de óleo serão custeadas pela LOCADORA; a partir da 3ª (terceira) troca, o custo será de responsabilidade do LOCATÁRIO/CONTRATANTE.
PARÁGRAFO TERCEIRO: Se o LOCATÁRIO não restituir o veículo na data acordada ou após rescisão, deverá pagar o aluguel correspondente ao período de posse, observada a legislação aplicável. A responsabilidade por danos dependerá de comprovação e nexo causal; caso fortuito ou força maior não geram responsabilidade automática.
PARÁGRAFO QUARTO: A não devolução ensejará notificação documentada e as medidas legais cabíveis para recuperação do veículo e cobrança. Não constitui, por si só, imputação automática de apropriação indébita; eventual responsabilidade criminal dependerá dos requisitos legais e da apuração pelas autoridades competentes.

## CLÁUSULA SEGUNDA: PREÇO E CONDIÇÕES DE PAGAMENTO
Os pagamentos pelo LOCATÁRIO serão realizados, via boleto bancário enviados pelo LOCADOR, em parcelas {{contrato.parcelas}}, no valor de {{contrato.valor_periodo_extenso}} cada.
PARÁGRAFO PRIMEIRO: Caso o dia do vencimento seja em feriado local e/ou nacional, ou ainda, que recaia aos domingos, o vencimento será prorrogado automaticamente para o primeiro dia útil subsequente.
PARÁGRAFO SEGUNDO: O veículo será entregue ao LOCATÁRIO mediante o pagamento antecipado de caução no valor de {{contrato.caucao_extenso}}, com o acréscimo da {{contrato.unidade}} correspondente ao veículo. A caução é independente e não se confunde com a parcela residual prevista na Cláusula Décima Segunda.
PARÁGRAFO TERCEIRO: A caução será devolvida em até 30 (trinta) dias úteis após a devolução da moto, vistoria final e apuração de multas, débitos e danos. Somente obrigações documentadas poderão ser descontadas, com demonstrativo ao LOCATÁRIO e devolução do eventual saldo.
PARÁGRAFO QUARTO: O(s) valor(es) previstos neste instrumento serão reajustados pelo índice IPCA, ou qualquer outro índice que o substitua, a cada 12 (doze) meses, considerando como data base, a assinatura deste Contrato.

## CLÁUSULA TERCEIRA: DA MORA
Em caso de atraso no pagamento do aluguel, aplica-se multa moratória de 2% (dois por cento), correção pelo IPCA e juros de 3% (três por cento) ao mês, respeitada a tolerância de 4 (quatro) dias para regularização, mediante comunicação documentada e observância da legislação aplicável.
PARÁGRAFO PRIMEIRO: Eventuais despesas de cobrança, custas e honorários advocatícios somente poderão ser exigidos quando efetivamente devidos, legalmente cabíveis e devidamente comprovados por documentação, vedada a cobrança automática de percentual fixo.
PARÁGRAFO SEGUNDO: Qualquer recebimento dos pagamentos fora dos prazos avençados constituirá mera tolerância, que não afetará de forma alguma as datas de vencimento daquelas prestações ou demais cláusulas e condições desta composição, nem importará novação ou modificação do ajustado, inclusive quanto aos encargos resultantes da mora.

## CLÁUSULA QUARTA: DO USO, MANUTENÇÃO, CONSERVAÇÃO E DEVOLUÇÃO DO VEÍCULO
O veículo deverá ser conduzido pelo LOCATÁRIO ou condutor previamente autorizado por escrito pela LOCADORA. É proibido ceder, emprestar ou entregar a terceiros não autorizados. Infrações poderão ensejar as medidas e penalidades proporcionais deste contrato, mediante comprovação e notificação, ressalvada a falta de aviso de viagem, que não gera rescisão automática. É vedado utilizar o veículo:
1. sob efeito de álcool, narcóticos, entorpecentes ou medicamentos que possam afetar a capacidade de condução do veículo, bem como autorizar ou entregar a condução do veículo alugado a pessoa sob tais efeitos;
2. para transporte de mercadorias ou materiais não permitidos por lei ou cujas dimensões e/ou características sejam incompatíveis com as especificações do veículo, incluindo, mas não se restringindo a transporte de valores, bebidas, narcóticos, drogas ou qualquer tipo de substância entorpecente;
3. para fins ilícitos;
4. para transporte de explosivos ou materiais inflamáveis;
5. para rebocar, guinchar ou empurrar outro veículo ou objeto;
6. para ensino de condução ou treinamento de motoristas;
7. para escolta, atividades de segurança e/ou socorro;
8. para tráfego em minerações de qualquer tipo ou natureza;
9. em testes, provas de velocidade ou provas desportivas, apostas, "rachas" ou competições de qualquer espécie;
10. realizar viagem fora de Fortaleza e Região Metropolitana sem comunicação prévia, informando destino e período, sujeitando-se apenas à regra específica do Parágrafo Sétimo quanto à falta de aviso;
11. para tráfego em faixas de praia;
12. descumprindo quaisquer das restrições constantes na legislação em vigor e/ou neste Contrato;
13. em vias de trânsito não adequadas e/ou não regulamentadas pelos órgãos públicos, sob pena de caracterizar uso indevido e/ou mau uso do veículo;
14. com as luzes de advertência de óleo ou de temperatura acesas no painel de instrumentos, hipótese em que, caso o LOCATÁRIO persista com o veículo em funcionamento nessas circunstâncias, mesmo por curto espaço de tempo, poderão ocorrer danos ao motor, os quais serão identificados por meio de laudo técnico de empresa especializada;
15. quando se fizer necessário o recolhimento do veículo por inadimplência com tolerância de 4 (quatro) dias;
16. pelo cometimento de 2 (duas) ou mais infrações de trânsito classificadas como grave e/ou gravíssima, com o veículo alugado, no período de até {{contrato.num_periodos_extenso}} {{contrato.unidades}}, mediante o envio de notificação pela LOCADORA ao LOCATÁRIO.
PARÁGRAFO PRIMEIRO: O LOCATÁRIO assume o dever de guarda e conservação do veículo e sua devolução após encerramento ou rescisão regularmente comunicada, sem imputação automática de responsabilidade criminal.
PARÁGRAFO SEGUNDO: O(A) LOCATÁRIO(A), durante o prazo de locação, fica obrigado a zelar pela conservação, perfeita manutenção, boa aparência e bom funcionamento do veículo, ficando ainda responsável pelo custeio integral de todos os serviços necessários à conservação e manutenção preventiva e corretiva do bem, assim como por qualquer dano causado à placa do veículo durante o período de uso, ressalvadas as 2 (duas) primeiras trocas de óleo, custeadas pela LOCADORA nos termos do Parágrafo Segundo da Cláusula Primeira. Todos os serviços de manutenção preventiva e corretiva, revisões, trocas de óleo, substituição de peças e demais reparos necessários ao veículo deverão ser realizados exclusivamente na oficina parceira indicada ou previamente autorizada por escrito pela LOCADORA, não sendo permitido ao(à) LOCATÁRIO(A) realizar ou autorizar serviços em oficinas de sua livre escolha sem prévia autorização da LOCADORA. Fica vedada qualquer alteração no veículo, seja técnica, estética ou mecânica, salvo se previamente a LOCADORA autorizar a alteração por escrito. A LOCADORA não se responsabilizará por nenhum custo de manutenção e/ou conservação do bem, exceto quanto às obrigações de pagamento de IPVA e licenciamento do veículo e às 2 (duas) primeiras trocas de óleo. Devem ser preservados os adesivos originais de fábrica. Não há multa de R$ 1.000 por adesivo. O LOCATÁRIO acompanhará pneus, itens de segurança e manutenção sem excluir as vistorias da LOCADORA. Responsabilidade por danos e reparos dependerá de comprovação, nos termos da Cláusula Décima.
PARÁGRAFO TERCEIRO: Serão realizadas vistorias mensais, podendo ser quinzenais ou extraordinárias mediante aviso documentado com data e turno. A ausência injustificada após esse aviso sujeita o LOCATÁRIO à multa de R$ 50,00 (cinquenta reais). Será concedido prazo adicional de 7 (sete) dias para regularização e comparecimento, nas condições comunicadas, antes das medidas contratuais cabíveis. O acompanhamento de pneus, itens de segurança e manutenção pelo LOCATÁRIO não substitui as vistorias da LOCADORA.
PARÁGRAFO QUARTO: O veículo deverá ser devolvido nas condições da vistoria inicial, ressalvado desgaste normal. Danos reparáveis só serão cobrados com responsabilidade comprovada e documentação dos custos, nos termos da Cláusula Décima.
PARÁGRAFO QUINTO: O LOCATÁRIO deverá devolver o veículo nas condições de limpeza em que o recebeu. Eventual limpeza extraordinária será cobrada somente mediante comprovação do serviço e de seu custo efetivo.
PARÁGRAFO SEXTO: O LOCATÁRIO deverá diligenciar e adotar todas as providências necessárias para minimizar a possibilidade de roubo ou furto do veículo, estacionando-o sempre em locais seguros, tais como garagens e estacionamentos privados, travando a ignição e utilizando os equipamentos de proteção quando fornecidos pela LOCADORA, tais como alarmes, bloqueadores e travas.
PARÁGRAFO SÉTIMO: A circulação é livre em Fortaleza e Região Metropolitana. Para viajar fora da Região Metropolitana, o LOCATÁRIO deverá comunicar previamente à VIPLOC o destino e o período. A viagem sem aviso está sujeita à multa de R$ 100,00 (cem reais), sem rescisão automática apenas pela falta de comunicação. A multa está sujeita à validação jurídica.
PARÁGRAFO OITAVO: A não devolução autoriza medidas legais mediante notificação e documentação, sem imputação automática de apropriação indébita.

## CLÁUSULA QUINTA: DA SUBSTITUIÇÃO DO VEÍCULO
PARÁGRAFO PRIMEIRO: Moto substituta não é garantida e depende de disponibilidade e aprovação expressa da VIPLOC. Mesmo havendo disponibilidade, não haverá obrigação de substituição nas seguintes hipóteses:
1. reboque ou apreensão do veículo pelas autoridades competentes em razão de infrações de trânsito ou irregularidades cometidas pelo LOCATÁRIO;
2. perda/roubo/furto dos documentos, placas, chaves ou dos dispositivos de acionamento do alarme ou sistema antifurto;
3. Perda Total, roubo, furto, incêndio ou apropriação indébita do veículo, salvo quando o LOCATÁRIO indenizar a LOCADORA nos termos deste contrato;
4. Na eventualidade de a Perda Total ser constatada somente após o fornecimento do veículo substituto, este deverá ser devolvido em até 5 (cinco) dias contados da data de constatação da Perda Total, salvo se o LOCATÁRIO indenizar a LOCADORA conforme estabelecido neste termo;
5. uso indevido do veículo;
6. paralisação do veículo para reparo de danos decorrentes da instalação de equipamentos e acessórios pelo LOCATÁRIO;
7. realização de manutenções ou reparos no veículo sem que haja a solicitação prévia de realização dessas atividades e, consequentemente, a LOCADORA não tenha realizado o agendamento dos respectivos serviços aos prestadores de serviços credenciados;
PARÁGRAFO SEGUNDO: A utilização do veículo substituto será regida pelas disposições deste contrato inerentes ao veículo substituído.
PARÁGRAFO TERCEIRO: A LOCADORA manterá a disponibilização do veículo reservado para substituição até o prazo máximo de 1 (uma) hora após o horário previsto para sua retirada, desde que este prazo esteja dentro do período de funcionamento normal da loja. Passado esse período sem que o LOCATÁRIO tenha comparecido à loja, haverá a ocorrência de No Show, ficando o veículo liberado para locação a terceiros eventualmente interessados.
PARÁGRAFO QUARTO: Somente se houver efetiva entrega de moto substituta e for posteriormente comprovada a ausência de direito à substituição, ou se o prazo autorizado de 7 (sete) dias corridos para devolvê-la for ultrapassado, poderá ser cobrado R$ 80,00 (oitenta reais) por dia, nos períodos correspondentes a essas hipóteses, sem prejuízo do aluguel contratado. O pagamento será solicitado por comunicação documentada, em até 24 horas após o recebimento. Não se aplica diária de R$ 80 por indisponibilidade de moto substituta.

## CLÁUSULA SEXTA: DAS MULTAS/INFRAÇÕES DE TRÂNSITO
Multas e infrações de trânsito durante a posse do veículo são de responsabilidade do LOCATÁRIO ou do condutor efetivamente responsável, com identificação do condutor nos procedimentos legais, documentação da autuação e respeito aos direitos de defesa.
PARÁGRAFO PRIMEIRO: O LOCATÁRIO cooperará com a identificação do condutor, fornecendo os dados e documentos necessários. A LOCADORA seguirá os procedimentos e prazos legais perante o órgão autuante, sem assinatura ou imputação automática em nome de pessoa não identificada como responsável.
PARÁGRAFO SEGUNDO: Eventuais encargos pela não identificação do condutor dependerão de documentação e comprovação de descumprimento imputável ao LOCATÁRIO, observada a legislação.
PARÁGRAFO TERCEIRO: A verificação, em todos os órgãos competentes, das multas ativas e inativas será realizada pela LOCADORA.
PARÁGRAFO QUARTO: Uma vez detectada a infração o LOCATÁRIO será informado formalmente pela LOCADORA. Caso o pagamento não seja efetuado dentro das hipóteses apresentadas abaixo acarretarão as seguintes penalidades.
Após a notificação do envio de boleto com as autuações do período de locação, o(a) LOCATÁRIO(A) terá um prazo de 07 (sete) dias corridos para realizar o pagamento integral da infração. Caso o pagamento da multa não seja efetuado no prazo estipulado no item, o(a) LOCADOR(A) reserva-se o direito de, a partir do 08º (oitavo) dia, solicitar o bloqueio remoto e o recolhimento do veículo, sem prejuízo da cobrança dos valores devidos, acrescidos de juros, multas e honorários advocatícios.
Na hipótese de a multa de trânsito ter valor superior à caução prestada pelo(a) LOCATÁRIO(A), o veículo poderá ser recolhido em até 48 (quarenta e oito) horas após a notificação extrajudicial, caso o pagamento não seja comprovado nesse período, sem prejuízo da cobrança dos valores devidos, acrescidos de juros, multas e honorários advocatícios.
O não cumprimento desta cláusula por parte do LOCATÁRIO incidirá na quebra de contrato e consequentemente a devolução do veículo.
PARÁGRAFO QUINTO: Débitos documentados superiores à caução poderão ensejar notificação e medidas de regularização/rescisão conforme a Cláusula Nona, sem automatismo pela simples existência de autuação.

## CLÁUSULA SÉTIMA: DA RESPONSABILIDADE CIVIL
O LOCATÁRIO responderá pelos danos ao veículo e a terceiros quando comprovada sua responsabilidade e o nexo causal, nos limites legais e nas condições da Cláusula Décima, descontados os valores efetivamente pagos pela proteção ou terceiros. Não há responsabilidade automática por caso fortuito ou força maior, nem afastamento de responsabilidades legais da LOCADORA.
PARÁGRAFO PRIMEIRO: Não é exigida contratação de seguro particular para terceiros. A proteção da VIPLOC cobre danos a terceiros nos limites, condições e exclusões reais da apólice/regulamento, que deverão ser disponibilizados e conferidos antes da assinatura; este contrato não amplia coberturas inexistentes.
PARÁGRAFO SEGUNDO: A proteção não afasta responsabilidades legalmente comprovadas. Eventual cobrança observará a apólice real, a documentação do dano, os limites deste contrato e abatimentos, sem duplicidade.
PARÁGRAFO TERCEIRO: Deverá o LOCATÁRIO ainda, na hipótese de serem lavrados autos de infração ou instaurados processos administrativos ou judiciais em desfavor da LOCADORA, como resultado de qualquer fato envolvendo o veículo objeto desta locação, avocar a responsabilidade perante a autoridade competente ou terceiro requerente, desde que reste demonstrado o nexo causal.
PARÁGRAFO QUARTO: Tão logo seja informada pela LOCADORA e configurando-se o nexo de causalidade, deverá o LOCATÁRIO isentar a LOCADORA de qualquer responsabilidade, ônus ou obrigação que lhe estiver sendo imputada, de modo que, na eventualidade de não ser legalmente possível ao LOCATÁRIO assumir o polo passivo em substituição à LOCADORA, obriga-se o LOCATÁRIO a colaborar com a LOCADORA em sua defesa, fornecendo-lhe todos os documentos e informações que lhe forem solicitadas, de modo a possibilitar a sua exclusão do processo ou que a mesma não sofra qualquer tipo de sanção ou prejuízo.
PARÁGRAFO QUINTO: Nas situações discorridas no parágrafo imediatamente anterior, o LOCATÁRIO deverá arcar, ainda, com todos e quaisquer custos ou despesas relativas aos processos, tais como honorários de advogado, custas judiciais, taxas, emolumentos, quantias dadas em caução, que a LOCADORA vier a incorrer para se defender, devendo o LOCATÁRIO, mediante solicitação da LOCADORA, adiantar a esta todos os valores necessários, se der causa à infração administrativa.
PARÁGRAFO SEXTO: A responsabilidade da LOCADORA se dará unicamente sobre os danos diretos a que eventualmente der causa por ação ou omissão, desde que devidamente comprovados em ação judicial transitada em julgado, excluindo-se de sua responsabilidade os lucros cessantes, pensões de natureza acidentária e perdas e danos indiretos. O valor total da indenização eventualmente a ser paga pela LOCADORA será limitado ao somatório dos aluguéis pagos pelo LOCATÁRIO em virtude deste contrato.

## CLÁUSULA OITAVA: INFRAÇÕES E PENALIDADES
Na rescisão antecipada por desistência do LOCATÁRIO ou descumprimento comprovado a ele imputável, após notificação e oportunidade de regularização quando cabível, a multa compensatória observará a {{contrato.unidade}} de vigência e a tabela FIPE na data da rescisão. Não há rescisão automática apenas por viagem sem aviso. Proporcionalidade, validade e eventual cumulação das multas dependem de revisão jurídica:
|# TABELA DE MULTA COMPENSATÓRIA POR RESCISÃO ANTECIPADA|
| Período de vigência | Da 1ª à {{contrato.num_periodos}}ª {{contrato.unidade}} | Multa | 20% (vinte por cento) da tabela FIPE vigente na data da rescisão |

## CLÁUSULA NONA: DA RESCISÃO
O presente contrato poderá ser resolvido ou rescindido pelas partes, a qualquer tempo, nas hipóteses abaixo descritas:
1. Unilateralmente, em caso de inadimplemento do valor da locação pelo(a) LOCATÁRIO(A);
2. Pelo cometimento de 2 (duas) ou mais infrações de trânsito classificadas como grave e/ou gravíssima, com o veículo alugado, no período de até {{contrato.num_periodos_extenso}} {{contrato.unidades}}, mediante o envio de notificação pela LOCADORA ao LOCATÁRIO;
3. Extinção, dissolução, falência ou recuperação judicial ou extrajudicial de qualquer uma das PARTES.
4. Por desistência antecipada do LOCATÁRIO, mediante comunicação documentada, devolução do veículo e apuração dos valores devidos, incluindo a multa da Cláusula Oitava quando cabível;
5. Pelo não aceite ou recusa da indicação do condutor principal do veículo, sem autorização previa da LOCADORA.
PARÁGRAFO PRIMEIRO: Nas hipóteses de rescisão imputáveis ao LOCATÁRIO ou de sua desistência antecipada, aplica-se multa de 20% (vinte por cento) da FIPE vigente na data da rescisão, observados os limites legais. Obrigações documentadas poderão ser compensadas com a caução, mediante demonstrativo e devolução do saldo. Os aluguéis não geram crédito de compra nem reembolso.
PARÁGRAFO SEGUNDO: Será realizada vistoria final na devolução. Débitos, multas e danos de responsabilidade comprovada serão documentados e apurados, descontando-se da caução apenas obrigações documentadas e exigindo eventual complemento legalmente devido.
PARÁGRAFO TERCEIRO: O eventual saldo da caução será restituído em até 30 (trinta) dias úteis após devolução, vistoria final e apuração de multas, débitos e danos, com demonstrativo das deduções documentadas.

## CLÁUSULA DÉCIMA: DAS DEMAIS OBRIGAÇÕES
A VIPLOC disponibiliza proteção/seguro conforme os limites, coberturas e condições reais da apólice/regulamento. Na perda total comum, a responsabilidade contratual é de 30% da FIPE na data do evento, já incluindo a franquia de 10%, vedada cobrança adicional separada desses 10%. A apólice e as regras de responsabilidade deverão ser conferidas juridicamente antes da assinatura.
A proteção da VIPLOC abrange danos a terceiros nos limites e condições reais da apólice, sem exigir seguro particular do LOCATÁRIO para terceiros e sem presumir cobertura, limite ou exclusão não confirmados.
Em caso de roubo, furto (inclusive de acessórios) e acidentes envolvendo ou não terceiros, obriga-se o LOCATÁRIO a:
1. priorizar atendimento médico, polícia e serviços de emergência, conforme necessário e seguro;
2. avisar a VIPLOC assim que for seguro e possível, sem impedir comunicações legalmente obrigatórias;
3. fornecer Boletim de Ocorrência, documentos e fotos disponíveis, respeitados os procedimentos legais e a possibilidade segura de obtê-los;
4. cooperar com a apuração e encaminhamento do veículo à oficina autorizada, conforme orientações da VIPLOC e condições seguras, com custos apenas nos termos do Parágrafo Décimo Terceiro;
5. colher no local do acidente a identificação do terceiro envolvido no acidente, ou seja, nome completo, CNH, RG, CPF e endereço com CEP, bem como obter o número de telefone, a placa do carro e nome de testemunhas que presenciaram o acidente, com a qualificação completa e telefone, se possível;
6. No prazo de até 7 (sete) dias contados do sinistro, enviar à LOCADORA Relatório do evento, conforme modelo disponibilizado pela LOCADORA, contendo a descrição detalhada dos fatos, anexando-se a cópia do Laudo Pericial sempre que houver vítima (fatal ou não).
PARÁGRAFO PRIMEIRO: A caracterização da Perda Total observará laudo e condições reais da proteção/apólice, sujeitas à validação jurídica, sem presumir cobertura. Na perda total comum, a responsabilidade contratual do LOCATÁRIO corresponde a 30% (trinta por cento) da FIPE na data do evento, já incluída a franquia de 10% (dez por cento), sem cobrança adicional separada de franquia. A cobrança será documentada, após comunicação e observados os abatimentos do Parágrafo Décimo Segundo.
PARÁGRAFO SEGUNDO: Para os fins previstos neste contrato, na eventualidade de a tabela FIPE ser substituída ou extinta, será aplicado o valor da tabela emitida em sua substituição e/ou pela média praticada pelo mercado no segmento de compra e venda de veículo, desde que reflita o valor real do bem.
PARÁGRAFO TERCEIRO: O LOCATÁRIO não poderá, sem a prévia e expressa anuência da LOCADORA, realizar reparos e serviços no veículo alugado, bem como promover alterações, modificações, substituições, instalações de equipamentos e acessórios, de qualquer natureza no veículo, ou ainda realizar a instalação de película solar, adesivos, rádios e DVDs, sob pena de não ser reembolsado e arcar com eventuais danos causados ao veículo.
PARÁGRAFO QUARTO: Se ocorrer a apreensão do veículo alugado por responsabilidade do LOCATÁRIO, este deverá arcar com todos os prejuízos causados à LOCADORA, inclusive, mas não se limitando, a valores, despesas, taxas, multas, guincho, diária de pátio e honorários de serviços prestados por terceiros, além do pagamento do aluguel pelo período em que o veículo permanecer apreendido.
PARÁGRAFO QUINTO: O LOCATÁRIO assume a responsabilidade exclusiva pelo eventual transporte de menores de idade no veículo alugado, bem como pela instalação dos equipamentos para transporte de crianças.
PARÁGRAFO SEXTO: A LOCADORA não se responsabiliza por valores e objetos deixados no veículo alugado e nas suas dependências. Da mesma forma, a LOCADORA não se responsabiliza pelos acessórios e equipamentos que tenham sido instalados no veículo locado sem a sua prévia autorização expressa e por escrito, os quais passam a incorporar o veículo e não serão passíveis de reembolso e indenização.
PARÁGRAFO SÉTIMO: A adulteração do hodômetro, quando tecnicamente comprovada, sujeitará o LOCATÁRIO ao pagamento de R$ 1,00 (um real) por quilômetro efetivamente adulterado e comprovado, mediante documentação da apuração, vedada a presunção de quilometragem ou período não demonstrado.
PARÁGRAFO OITAVO: Se o LOCATÁRIO perder as vias originais da documentação de porte obrigatório do veículo e/ou suas respectivas chaves, deverá comunicar a LOCADORA, arcando com todos os custos e despesas para emissão de novos documentos e/ou confecção de novas chaves. O LOCATÁRIO compromete-se a não circular com o veículo em caso de perda da documentação de porte obrigatório, enquanto não receber a nova documentação, sem prejuízo do pagamento do aluguel, sob pena de tornar-se exclusivamente responsável pelas consequências administrativas, policiais e/ou judiciais.
PARÁGRAFO NONO: Rastreador e bloqueador poderão ser utilizados para segurança, recuperação do veículo e outras finalidades legítimas informadas, com base legal, minimização, acesso restrito, retenção adequada e respeito à legislação de proteção de dados. Bloqueios devem preservar a segurança; compartilhamento com autoridades observará a legislação.
PARÁGRAFO DÉCIMO: As Partes se obrigam, no prazo máximo de 15 dias, a dar aviso um ao outro de eventual alteração de seu endereço residencial, eletrônico e telefone indicados no preambulo deste instrumento, bem como outras informações necessárias para sua perfeita localização.
PARÁGRAFO DÉCIMO PRIMEIRO: Caso a Perda Total decorra de conduta grave ou ilícita expressamente vedada neste contrato, como conduzir sob efeito de álcool ou de substância ilícita ou permitir o uso do veículo por terceiro não autorizado, desde que comprovada e com nexo causal com a Perda Total, a indenização prevista no Parágrafo Primeiro corresponderá a 100% (cem por cento) do valor do veículo, conforme a Tabela FIPE vigente na data do evento.
PARÁGRAFO DÉCIMO SEGUNDO: Das indenizações previstas nos Parágrafos Primeiro e Décimo Primeiro serão abatidos os valores efetivamente recebidos pela LOCADORA a título de proteção veicular ou seguro, salvado, recuperação do veículo ou pagamento por terceiros, de modo a evitar cobrança em duplicidade.
PARÁGRAFO DÉCIMO TERCEIRO: Em danos reparáveis, o LOCATÁRIO responderá somente quando comprovada sua responsabilidade, mediante orçamento, notas fiscais ou recibos e demonstrativo, abatidos os valores pagos pela proteção ou por terceiros, sem duplicidade.
PARÁGRAFO DÉCIMO QUARTO: Apenas proprietários ou gerentes autorizados da VIPLOC podem formalizar abertura/acionamento do sinistro perante a proteção/seguro. O LOCATÁRIO avisará a VIPLOC assim que seguro e possível, fornecerá BO, documentos e fotos e cooperará com a apuração. Não se impede atendimento médico, polícia, emergência ou comunicações legalmente obrigatórias.

## CLÁUSULA DÉCIMA PRIMEIRA: VINCULAÇÃO E RESCISÃO CONTRATUAL
O contrato vincula as partes durante o prazo acordado, sem excluir rescisão nas hipóteses da Cláusula Nona, inclusive desistência antecipada comunicada pelo LOCATÁRIO com devolução do veículo e apuração da multa da Cláusula Oitava quando cabível. Não há irrevogabilidade que impeça essas hipóteses ou direitos previstos em lei.

## CLÁUSULA DÉCIMA SEGUNDA: INTENÇÃO DE COMPRA DO VEÍCULO
PARÁGRAFO PRIMEIRO: A opção de compra é prevista desde o início da locação, condicionada ao cumprimento integral das obrigações e ao pagamento do residual final ao término de {{contrato.num_periodos}} {{contrato.unidades}}, sem transferência automática da propriedade.
PARÁGRAFO SEGUNDO: Os pagamentos {{contrato.parcelas}} constituem exclusivamente aluguel, não geram crédito de compra, não amortizam nem são abatidos do residual e não são reembolsáveis.
PARÁGRAFO TERCEIRO: Ao exercer a opção e cumprir as obrigações, a LOCADORA disponibilizará a documentação regular necessária à transferência. Os custos legais da transferência serão do comprador.
PARÁGRAFO QUARTO: Os valores pagos pelo(a) LOCATÁRIO(A) durante o período de locação constituem exclusivamente contraprestação pela locação do veículo, não gerando crédito, não sendo acumulados para a finalidade de compra e não sendo devolvidos, reembolsados ou abatidos do preço de aquisição.
PARÁGRAFO QUINTO: Ao término do prazo de locação de {{contrato.num_periodos_extenso}} {{contrato.unidades}}, o(a) LOCATÁRIO(A) concorda em efetuar o pagamento da parcela residual no valor de {{contrato.valor_residual_extenso}} caso opte pela aquisição do veículo e tenha cumprido todas as obrigações deste contrato. A parcela residual é independente da caução prevista na Cláusula Segunda.
PARÁGRAFO SEXTO: O LOCATÁRIO reconhece que detém a posse precária do veículo, permanecendo de propriedade da LOCADORA até que todas as condições deste CONTRATO sejam integralmente cumpridas pelo LOCATÁRIO.
PARÁGRAFO SÉTIMO: Após o cumprimento de todos os termos do CONTRATO pelo LOCATÁRIO, o LOCADOR se compromete a entregar um termo de quitação e toda a documentação necessária para o LOCATÁRIO iniciar seu processo de transferência junto aos órgãos competentes.
PARÁGRAFO OITAVO: Se o(a) LOCATÁRIO(A) não optar pela compra do veículo ao final do prazo de locação, não haverá devolução, reembolso ou abatimento de qualquer valor pago a título de aluguel, ressalvada a restituição da caução nos termos das Cláusulas Segunda e Nona.

## CLÁUSULA DÉCIMA TERCEIRA: DAS DISPOSIÇÕES GERAIS
Este Contrato será regido e interpretado de acordo com as leis da República Federativa do Brasil.
PARÁGRAFO PRIMEIRO: Este Contrato constitui a totalidade dos entendimentos entre as partes com relação as matérias nele contidas e substitui todos os entendimentos anteriores, sejam orais e ou escritos celebrados entre as Partes. Nenhum complemento, modificação ou renúncia deste Contrato será vinculante, a não ser que seja assinado por escrito pelas Partes a serem vinculadas. Nenhuma renúncia das disposições deste Contrato será considerada ou constituir-se-á em renúncia de qualquer outra disposição aqui presente (independentemente de ser semelhante), nem tal renúncia deverá constituir uma renúncia continua, exceto se expressamente previsto de outra forma.
PARÁGRAFO SEGUNDO: Este Contrato vinculará as Partes, seus sócios, acionistas, diretores, administradores, bem assim seus respectivos sucessores e cessionários autorizados e deverá reverter em benefício dos mesmos, mas nem este Contrato nem quaisquer de seus direitos, benefícios ou obrigações por ele previstos deverão ser cedidos por qualquer Parte, antes de cumpridas as obrigações por cada um assumidas neste instrumento. Nada neste Contrato, expresso ou implícito, tem a intenção de conferir a qualquer pessoa ou entidade que não as Partes e seus respectivos sucessores e cessionários autorizados quaisquer direitos, benefícios ou obrigações decorrentes do presente Contrato.
PARÁGRAFO TERCEIRO: O presente CONTRATO vale como título executivo extrajudicial, na forma do artigo 784, III, do Código de Processo Civil Brasileiro.
PARÁGRAFO QUARTO: Os direitos e recursos previstos neste Contrato são cumulativos e o uso de qualquer direito ou recurso por uma Parte do presente Contrato não exclui ou constitui uma renúncia de seu direito de usar todo e qualquer recurso jurídico. Tais direitos e recursos jurídicos são concedidos em acréscimo a quaisquer outros direitos e recursos que uma Parte possa ter por lei, norma ou de outra forma.
PARÁGRAFO QUINTO: Os ajustes ora compromissados têm objetivo lícito, são feitos de comum acordo e vontade das partes, que são capazes e idôneas, constituindo-se em ato jurídico perfeito, segundo a legislação em vigor, especialmente o artigo 6º, caput e § 1º, da Lei de Introdução ao Código Civil (Decreto Lei nº 4.657 de 04/09/42), livres de qualquer coação, induzimento, constrangimento, imposição ou quaisquer outros vícios de consentimento, que possam acarretar anulabilidade ou nulidade.
PARÁGRAFO SEXTO: O LOCATÁRIO não poderá ceder, delegar ou de outra forma transferir quaisquer dos seus direitos ou obrigações oriundas deste contrato, salvo mediante o consentimento expresso e por escrito da LOCADORA.
PARÁGRAFO SÉTIMO: As comunicações oficiais entre as PARTES, notadamente as que demandem responsabilidade inter partes, deverão ser realizadas por meio dos endereços eletrônicos constantes no preâmbulo deste instrumento, de forma que ser considerará como efetiva a comunicação realizada via e-mail.

## CLÁUSULA DÉCIMA QUARTA: DO FORO
As partes elegem o foro da Comarca de Fortaleza – Ceará, para dirimir as dúvidas, questionamentos ou controvérsias que derivarem deste contrato, com exclusão de qualquer outro, por mais privilegiado que seja. Estando justos e contratados, as partes assinam este instrumento em 2 (duas) vias físicas de igual teor, uma para cada parte, na presença de 2 (duas) testemunhas identificadas com nome completo e CPF.

FORTALEZA/CE, ____ de ________________ de ________.
[[assinatura|LOCADORA|{{empresa.razao_social}} / CNPJ {{empresa.cnpj}}|LOCATÁRIO / CONDUTOR|{{cliente.nome}} / CPF {{cliente.cpf}}]]
[[assinatura|TESTEMUNHA 1|Nome completo: ______________________ / CPF: ______________________|TESTEMUNHA 2|Nome completo: ______________________ / CPF: ______________________]]$c$
where tipo = 'contrato_locacao_compra';

update public.configuracoes set empresa = empresa
  || case when coalesce(empresa->>'cnpj', '') = '' then jsonb_build_object('cnpj', '70099147000166') else '{}'::jsonb end
  || case when coalesce(empresa->>'email', '') = '' then jsonb_build_object('email', 'vipsegurancaeservicos@gmail.com') else '{}'::jsonb end
  || case when coalesce(empresa->>'endereco', '') in ('', 'Rua Oscar França, 3877 — Fortaleza, CE') then jsonb_build_object('endereco', 'Rua Oscar França, 3877A — Fortaleza/CE') else '{}'::jsonb end
where id = 1;
