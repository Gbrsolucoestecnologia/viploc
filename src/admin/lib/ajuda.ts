import type { Modulo } from './auth'

// Conteúdo do tutorial do primeiro acesso e das dicas do painel.

export type Passo = {
  id: string
  modulo?: Modulo // só aparece para quem tem acesso ao módulo
  alvo?: string // data-tour do elemento destacado (se estiver visível)
  titulo: string
  oQue: string
  praQue: string
  podeFazer: string[]
}

export const PASSOS: Passo[] = [
  {
    id: 'inicio', titulo: 'Bem-vindo ao painel da VIP LOC',
    oQue: 'Este é o sistema de gestão da locadora: clientes, motos, contratos, cobranças, oficina, financeiro e o site, tudo num lugar só.',
    praQue: 'Para controlar o dia a dia da loja sem planilhas, com histórico de tudo o que acontece.',
    podeFazer: ['Siga os próximos passos para conhecer cada parte (leva uns 2 minutos)', 'Use "Pular" se já conhece', 'Para rever depois: botão de dicas (lâmpada), no topo → "Rever o tutorial"'],
  },
  {
    id: 'menu', alvo: 'menu', titulo: 'Menu',
    oQue: 'A lista de módulos do sistema. Você só vê os módulos liberados para o seu perfil.',
    praQue: 'Para ir de uma área para outra. No celular, os principais ficam na barra de baixo e o resto em "Mais".',
    podeFazer: ['Clicar num módulo para abrir', 'Recolher o menu (botão no rodapé) para ganhar espaço na tela'],
  },
  {
    id: 'busca', alvo: 'busca', titulo: 'Busca rápida',
    oQue: 'Uma busca que procura em todo o sistema ao mesmo tempo.',
    praQue: 'Para achar qualquer coisa em segundos, sem precisar abrir cada tela.',
    podeFazer: ['Buscar por nome, CPF, telefone, placa, nº do contrato, nº da OS ou do patrimônio', 'Atalho do teclado: Ctrl + K', 'Usar as setas e Enter para abrir o resultado'],
  },
  {
    id: 'notificacoes', alvo: 'notificacoes', titulo: 'Alertas (sino)',
    oQue: 'Os avisos automáticos do sistema. O número mostra quantos ainda não foram lidos.',
    praQue: 'Para não deixar passar nada: a rotina das 06h confere tudo e avisa aqui.',
    podeFazer: ['Ver parcelas vencendo e vencidas, CNH e documentos vencendo, revisões, garantias, contratos terminando e motos paradas', 'Clicar no alerta para ir direto ao cadastro', 'Marcar todos como lidos'],
  },
  {
    id: 'dicas', alvo: 'dicas', titulo: 'Dicas (lâmpada)',
    oQue: 'Dicas curtas de como usar melhor cada parte do sistema. O número mostra as dicas que você ainda não leu.',
    praQue: 'Para aprender os atalhos e os cuidados de cada módulo aos poucos.',
    podeFazer: ['Ler as dicas da tela em que você está primeiro', 'Rever este tutorial quando quiser'],
  },
  {
    id: 'dashboard', modulo: 'dashboard', alvo: 'menu-dashboard', titulo: 'Dashboard',
    oQue: 'O resumo da loja hoje: ocupação da frota, contratos, receita do mês, inadimplência, revisões e gráficos.',
    praQue: 'Para começar o dia sabendo o que precisa de atenção.',
    podeFazer: ['Cobrar pelo WhatsApp as parcelas que vencem hoje ou já venceram', 'Clicar no status das motos para ver a frota filtrada', 'Atalhos: novo contrato, registrar pagamento, novo cliente, nova moto e abrir OS'],
  },
  {
    id: 'clientes', modulo: 'clientes', alvo: 'menu-clientes', titulo: 'Clientes',
    oQue: 'O cadastro de quem aluga ou compra, e os contatos que chegam pelo site (leads).',
    praQue: 'Para ter os dados, documentos, contratos, pagamentos e ocorrências de cada cliente num lugar só.',
    podeFazer: ['Cadastrar cliente (CPF validado, CNH categoria A e consentimento LGPD)', 'Anexar CNH, comprovante e selfie', 'Ver tudo o que o cliente pagou e deve', 'Acompanhar os leads do site no funil: novo → em contato → proposta → fechado', 'Bloquear cliente (só gerente), com motivo'],
  },
  {
    id: 'frota', modulo: 'frota', alvo: 'menu-frota', titulo: 'Frota',
    oQue: 'O cadastro das motos, com status automático: disponível, reservada, alugada, em manutenção, parada, à venda ou vendida.',
    praQue: 'Para saber onde está cada moto, quanto ela já rendeu e o que ela precisa.',
    podeFazer: ['Cadastrar moto com fotos, documentos e vencimentos (IPVA, seguro, licenciamento)', 'Imprimir o QR Code para colar na moto', 'Ver rentabilidade, revisões, multas e localização (rastreador)', 'Escolher quais motos aparecem no site', 'Ver o mapa da frota'],
  },
  {
    id: 'contratos', modulo: 'contratos', alvo: 'menu-contratos', titulo: 'Contratos',
    oQue: 'O coração do sistema: do rascunho até a moto devolvida ou quitada.',
    praQue: 'Para alugar com segurança: aprovação, contrato em PDF, vistoria com fotos e assinatura, e cobranças automáticas.',
    podeFazer: ['Criar contrato em 5 passos e ver o cronograma antes', 'Aprovar (gerente), gerar o PDF, assinar no papel ou digitalmente', 'Fazer a vistoria de entrega e de devolução com fotos', 'Gerar Pix/boleto da parcela e cobrar no WhatsApp', 'Renegociar, trocar a moto, suspender, quitar antes ou encerrar'],
  },
  {
    id: 'financeiro', modulo: 'financeiro', alvo: 'menu-financeiro', titulo: 'Financeiro',
    oQue: 'Contas a receber, contas a pagar, caixa do dia, fluxo de caixa e DRE.',
    praQue: 'Para saber quanto entrou, quanto vai entrar, o que pagar e o resultado do mês.',
    podeFazer: ['Receber parcelas (recibo em PDF na hora)', 'Lançar contas a pagar, inclusive mensais', 'Abrir e fechar o caixa do dia conferindo o dinheiro', 'Ver o fluxo de caixa dos próximos 30/60/90 dias e a DRE'],
  },
  {
    id: 'manutencao', modulo: 'manutencao', alvo: 'menu-manutencao', titulo: 'Revisões & Manutenção',
    oQue: 'O plano de revisões por km ou data e as ordens de serviço (OS) da oficina.',
    praQue: 'Para não deixar revisão vencer e saber quanto cada moto custa de manutenção.',
    podeFazer: ['Ver as revisões vencidas e próximas e agendar com o cliente pelo WhatsApp', 'Abrir OS com peças, mão de obra e fotos', 'Cobrar do cliente a avaria por mau uso', 'Ver custos por moto, por tipo e por oficina'],
  },
  {
    id: 'garantias', modulo: 'garantias', alvo: 'menu-garantias', titulo: 'Garantias',
    oQue: 'As garantias recebidas de fornecedores e as dadas aos clientes nas motos vendidas.',
    praQue: 'Para usar a garantia antes de vencer e não pagar duas vezes pelo mesmo conserto.',
    podeFazer: ['Registrar garantia com nota fiscal e prazo em dias ou km', 'Acionar a garantia e registrar o resultado', 'Gerar o termo de garantia em PDF para o cliente'],
  },
  {
    id: 'patrimonio', modulo: 'patrimonio', alvo: 'menu-patrimonio', titulo: 'Patrimônio',
    oQue: 'Os bens da loja além das motos: capacetes, baús, rastreadores, ferramentas, móveis.',
    praQue: 'Para saber o que está com cada cliente e o valor atual de tudo.',
    podeFazer: ['Cadastrar item com número e etiqueta QR', 'Entregar ao cliente no contrato e conferir na devolução', 'Transferir, mudar estado ou dar baixa'],
  },
  {
    id: 'relatorios', modulo: 'relatorios', alvo: 'menu-relatorios', titulo: 'Relatórios',
    oQue: 'Relatórios por período: faturamento, inadimplência, ocupação, rentabilidade, manutenção, contratos, clientes, patrimônio e DRE.',
    praQue: 'Para tomar decisões com números e mandar para o contador.',
    podeFazer: ['Escolher o período', 'Baixar em PDF (com a logo) ou Excel', 'Ver os relatórios mensais gerados no dia 1'],
  },
  {
    id: 'site', modulo: 'site', alvo: 'menu-site', titulo: 'Site',
    oQue: 'O conteúdo do site viplocmotos.com.br: textos, banner, fotos, vídeos e a vitrine de motos.',
    praQue: 'Para atualizar o site sem precisar de programador.',
    podeFazer: ['Trocar textos, banner, contatos e horários', 'Enviar fotos e vídeos para a galeria', 'Pré-visualizar e só então publicar'],
  },
  {
    id: 'configuracoes', modulo: 'configuracoes', alvo: 'menu-configuracoes', titulo: 'Configurações',
    oQue: 'Os ajustes da empresa e do sistema.',
    praQue: 'Para definir as regras que o sistema usa em tudo (multa, juros, mensagens, modelos de contrato, usuários).',
    podeFazer: ['Dados da empresa e regras financeiras (multa, juros, tolerância, chave Pix)', 'Mensagens do WhatsApp e modelos de documento', 'Usuários e permissões (administrador)', 'Integrações: Pix/boleto, WhatsApp oficial, assinatura digital e rastreador', 'Minha conta: trocar senha e ligar o 2FA'],
  },
  {
    id: 'fim', alvo: 'sair', titulo: 'Pronto!',
    oQue: 'Você já conhece o painel. Por segurança, a sessão fecha sozinha depois de 30 minutos sem uso.',
    praQue: 'Para ninguém usar o painel no seu nome se você esquecer o computador aberto.',
    podeFazer: ['Botão de sair aqui no topo', 'Ative a verificação em duas etapas em Configurações → Minha conta', 'As dicas (lâmpada) continuam disponíveis quando quiser'],
  },
]

export type Dica = { id: string; modulo?: Modulo; rota?: string; titulo: string; texto: string }

export const DICAS: Dica[] = [
  { id: 'ctrlk', titulo: 'Ache qualquer coisa com Ctrl + K', texto: 'Digite placa, CPF, telefone, nome, nº do contrato ou da OS. Funciona em qualquer tela.' },
  { id: 'exportar', titulo: 'Toda lista vira Excel ou PDF', texto: 'Nas tabelas, use os botões Excel e PDF: o arquivo sai com os filtros e a busca que você aplicou.' },
  { id: 'historico', titulo: 'Tudo fica no histórico', texto: 'Cliente, moto e contrato têm a aba Histórico: quem mudou o quê e quando. Nada financeiro é apagado.' },
  { id: '2fa', titulo: 'Proteja sua conta', texto: 'Em Configurações → Minha conta, ative a verificação em duas etapas. O login passa a pedir um código do celular.' },
  { id: 'dash-cobrar', modulo: 'dashboard', rota: '/admin', titulo: 'Cobre direto do Dashboard', texto: 'Na lista "Vencendo hoje e vencidas", o botão verde abre o WhatsApp do cliente com a mensagem de cobrança pronta.' },
  { id: 'dash-status', modulo: 'dashboard', rota: '/admin', titulo: 'Clique nos status da frota', texto: 'Os selos (Disponível, Alugada, Em manutenção…) abrem a frota já filtrada.' },
  { id: 'cli-leads', modulo: 'clientes', rota: '/admin/clientes', titulo: 'Responda os leads do site rápido', texto: 'Na aba Leads chegam os contatos do site. Mova pelo funil (em contato, proposta, fechado) para não perder nenhum.' },
  { id: 'cli-docs', modulo: 'clientes', rota: '/admin/clientes', titulo: 'Anexe a CNH no cadastro', texto: 'Com a validade da CNH preenchida, o sistema avisa 30 dias antes de vencer.' },
  { id: 'frota-qr', modulo: 'frota', rota: '/admin/frota', titulo: 'Cole o QR Code na moto', texto: 'Na ficha da moto, botão QR Code. Ao escanear com o celular logado, abre a ficha da moto na hora.' },
  { id: 'frota-km', modulo: 'frota', rota: '/admin/frota', titulo: 'Atualize o km toda semana', texto: 'O km alimenta as revisões. Atualize na ficha da moto ou no contrato (botão "Atualizar km"). Com rastreador, é automático.' },
  { id: 'frota-site', modulo: 'frota', rota: '/admin/frota', titulo: 'Mostre a moto no site', texto: 'Marque "Exibir no site" na moto e ligue a vitrine em Site. Alugou ou vendeu, ela sai sozinha.' },
  { id: 'ct-fluxo', modulo: 'contratos', rota: '/admin/contratos', titulo: 'A ordem do contrato', texto: 'Rascunho → aprovação do gerente → gerar PDF → marcar como assinado → vistoria de entrega → liberar a moto. As cobranças nascem na liberação.' },
  { id: 'ct-pix', modulo: 'contratos', rota: '/admin/contratos', titulo: 'Pix e boleto por parcela', texto: 'Com o Asaas ligado, o botão "Pix/boleto" gera QR Code e boleto. Quando o cliente paga, a baixa é automática.' },
  { id: 'ct-reneg', modulo: 'contratos', rota: '/admin/contratos', titulo: 'Renegociou? Gere o aditivo', texto: 'Renegociar e trocar a moto geram um aditivo numerado. Gere o PDF na aba Documentos e colete a assinatura.' },
  { id: 'fin-caixa', modulo: 'financeiro', rota: '/admin/financeiro', titulo: 'Abra o caixa no começo do dia', texto: 'Com o caixa aberto, todo pagamento recebido entra sozinho. No fechamento, o sistema mostra a diferença do dinheiro contado.' },
  { id: 'fin-fluxo', modulo: 'financeiro', rota: '/admin/financeiro', titulo: 'Olhe o fluxo de caixa toda semana', texto: 'A aba Fluxo de caixa mostra o que vai entrar e sair nos próximos 30, 60 e 90 dias.' },
  { id: 'man-plano', modulo: 'manutencao', rota: '/admin/manutencao', titulo: 'Ajuste o plano de revisões', texto: 'Os intervalos (óleo, relação, freios) vêm como exemplo. Ajuste ao manual em Configurações → Planos de manutenção.' },
  { id: 'man-avaria', modulo: 'manutencao', rota: '/admin/manutencao', titulo: 'Avaria por mau uso', texto: 'Ao concluir a OS, escolha "Cliente" em quem paga: o valor vira cobrança no contrato e ocorrência na ficha.' },
  { id: 'gar-os', modulo: 'garantias', rota: '/admin/garantias', titulo: 'Registre a garantia pela OS', texto: 'Na OS concluída, o botão "Registrar garantia" já traz a oficina e o km.' },
  { id: 'pat-contrato', modulo: 'patrimonio', rota: '/admin/patrimonio', titulo: 'Capacete entregue? Registre no contrato', texto: 'Na aba Condições do contrato, "Entregar item". Na devolução, confira o estado. O contrato só encerra com os itens conferidos.' },
  { id: 'rel-mensal', modulo: 'relatorios', rota: '/admin/relatorios', titulo: 'Relatório para o contador', texto: 'A DRE e o Faturamento saem em PDF com a logo. No dia 1, o relatório do mês anterior é gerado sozinho.' },
  { id: 'site-preview', modulo: 'site', rota: '/admin/site', titulo: 'Pré-visualize antes de publicar', texto: 'Mudanças no site ficam em rascunho. Confira em "Pré-visualizar" e só então "Publicar".' },
  { id: 'cfg-regras', modulo: 'configuracoes', rota: '/admin/configuracoes', titulo: 'Defina multa, juros e chave Pix', texto: 'As regras financeiras vêm zeradas. Preencha em Regras financeiras: elas valem para os novos contratos e para a cobrança.' },
  { id: 'cfg-modelos', modulo: 'configuracoes', rota: '/admin/configuracoes', titulo: 'Revise os modelos de contrato', texto: 'Os modelos têm cláusulas marcadas como [a definir]. Ajuste com a assessoria jurídica antes de usar.' },
]
