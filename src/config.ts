// ============================================================
//  VIP Loc — todos os dados editáveis do site ficam aqui.
//  Troque tudo que está entre [colchetes] pelos dados reais.
//  As motos da frota ficam em src/data/motos.ts.
// ============================================================

export const config = {
  // ---------- Contato ----------
  // WhatsApp: só dígitos, com 55 + DDD + número. Ex.: '5585999998888'
  whatsapp: '55[NUMERO]',
  whatsappExibicao: '(85) [9XXXX-XXXX]',
  mensagemPadrao: 'Olá! Quero alugar uma moto com a VIP Loc.',
  instagram: '@[instagram]',
  instagramUrl: 'https://instagram.com/[instagram]',
  cnpj: '[00.000.000/0000-00]',

  // ---------- Endereço e horário ----------
  endereco: '[ENDEREÇO]', // ex.: 'Av. Exemplo, 123 — Bairro'
  cidade: 'Fortaleza, CE',
  horario: ['Segunda a sexta: [08h às 18h]', 'Sábado: [08h às 13h]', 'Domingo: [fechado]'],

  // ---------- Preços ----------
  precoAPartirDe: 'R$ [VALOR]', // selo do hero: "A partir de R$ [VALOR]/semana"
  caucao: 'R$ [VALOR]',
  idadeMinima: '[XX]',
}

// ---------- Planos ----------
// `valor` aparece no card. `valorNumero` alimenta o simulador de ganhos:
// coloque o preço em reais (ex.: 350). Deixe 0 enquanto não tiver o valor.
export type Plano = {
  id: 'semanal' | 'quinzenal' | 'mensal'
  nome: string
  descricao: string
  valor: string
  periodo: string
  dias: number // duração do plano, usada pra calcular o custo por semana
  valorNumero: number
  itens: string[]
  destaque?: boolean
}

export const planos: Plano[] = [
  {
    id: 'semanal',
    nome: 'Semanal',
    descricao: 'Pra quem quer começar já.',
    valor: 'R$ [VALOR]',
    periodo: '/semana',
    dias: 7,
    valorNumero: 0,
    itens: ['Moto rastreada 24h', 'Manutenção preventiva', 'Suporte pelo WhatsApp'],
  },
  {
    id: 'quinzenal',
    nome: 'Quinzenal',
    descricao: 'Meio-termo pra testar a rotina.',
    valor: 'R$ [VALOR]',
    periodo: '/15 dias',
    dias: 15,
    valorNumero: 0,
    itens: ['Moto rastreada 24h', 'Manutenção preventiva', 'Suporte pelo WhatsApp'],
  },
  {
    id: 'mensal',
    nome: 'Mensal',
    descricao: 'Pra quem roda todo dia.',
    valor: 'R$ [VALOR]',
    periodo: '/mês',
    dias: 30,
    valorNumero: 0,
    itens: ['Tudo do plano semanal', 'Menor valor por semana', 'Prioridade no atendimento', '[Benefício extra]'],
    destaque: true,
  },
]

// ---------- Requisitos ----------
export const requisitos = [
  'CNH categoria A com EAR (exerce atividade remunerada)',
  `Idade mínima de ${config.idadeMinima} anos`,
  'Comprovante de residência atualizado',
  `Caução de ${config.caucao}, devolvida no fim do contrato`,
]

// ---------- Alugar x Comprar ----------
// Coluna "comprar" descreve custos gerais de ter moto própria (sem valores).
// Coluna "vip" é o que a VIP Loc oferece: confirme cada item.
export const comparativo = [
  { item: 'Entrada', comprar: 'Precisa dar entrada', vip: `Sem entrada — só a caução de ${config.caucao}` },
  { item: 'Parcela', comprar: 'Financiamento por meses ou anos', vip: `Só o plano, a partir de ${config.precoAPartirDe}/semana` },
  { item: 'IPVA', comprar: 'Por sua conta, todo ano', vip: '[Incluso no plano]' },
  { item: 'Seguro', comprar: 'Por sua conta', vip: '[Incluso no plano]' },
  { item: 'Manutenção', comprar: 'Por sua conta, e a moto fica parada', vip: 'Preventiva por nossa conta' },
  { item: 'Desvalorização', comprar: 'A moto perde valor todo ano', vip: 'Não é problema seu' },
]

// ---------- Depoimentos ----------
// Para usar foto, coloque em public/img/depoimentos/ e preencha `foto`.
export const depoimentos: { nome: string; info: string; texto: string; foto?: string }[] = [
  { nome: '[Nome do cliente]', info: '[Entregador — app]', texto: '[Depoimento do cliente sobre a VIP Loc.]' },
  { nome: '[Nome do cliente]', info: '[Motorista — app]', texto: '[Depoimento do cliente sobre a VIP Loc.]' },
  { nome: '[Nome do cliente]', info: '[Entregador — app]', texto: '[Depoimento do cliente sobre a VIP Loc.]' },
]

// ---------- Galeria da loja ----------
// Sem `foto`, aparece o espaço reservado. Fotos ficam em public/img/.
export const galeria: { titulo: string; alt: string; foto?: string }[] = [
  { titulo: 'Fachada', alt: 'Fachada da loja VIP Loc à noite, com iluminação dourada', foto: '/img/fachada-loja.webp' },
  { titulo: 'Cliente chegando na loja', alt: 'Cliente chegando na loja VIP Loc' },
  { titulo: 'Entrega da chave no balcão', alt: 'Atendente da VIP Loc entregando a chave da moto para a cliente', foto: '/img/entrega-chaves.webp' },
  { titulo: 'Interior da loja', alt: 'Interior da loja VIP Loc: balcão de atendimento com clientes assinando o contrato', foto: '/img/assinatura-contrato.webp' },
]

// ---------- Links (gerados a partir dos dados acima) ----------
const destino = encodeURIComponent(`${config.endereco}, ${config.cidade}`)

export const whatsappLink = (mensagem: string = config.mensagemPadrao) =>
  `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(mensagem)}`
export const comoChegarLink = `https://www.google.com/maps/dir/?api=1&destination=${destino}`
export const wazeLink = `https://waze.com/ul?q=${destino}&navigate=yes`
export const mapaEmbedLink = `https://maps.google.com/maps?q=${destino}&z=16&output=embed`
