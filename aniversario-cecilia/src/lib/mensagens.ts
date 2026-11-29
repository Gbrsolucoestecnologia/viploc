import { config } from '../config'

export type Presente = 'roupinha' | 'calcados' | 'perfumaria' | 'higiene' | 'pix' | 'surpresa'

export interface Rsvp {
  nome: string
  adultos: number
  criancas: number
  piscina: boolean
  presente: Presente | null
  tamanhoRoupa: string
  tamanhoCalcado: string
  outro: string
  recado: string
  valorCentavos: number
  pixAgora: boolean
}

export const PRESENTES: { id: Presente; icone: string; nome: string }[] = [
  { id: 'roupinha', icone: '👗', nome: 'Roupinha' },
  { id: 'calcados', icone: '👟', nome: 'Calçados' },
  { id: 'perfumaria', icone: '🌸', nome: 'Perfumaria' },
  { id: 'higiene', icone: '🧴', nome: 'Higiene infantil' },
  { id: 'pix', icone: '💸', nome: 'Pix' },
  { id: 'surpresa', icone: '🎁', nome: 'Surpresa / Outro' },
]

export const reais = (c: number) =>
  (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const cabecalho = `🦋✨ *Jardim das Borboletas da ${config.crianca}* ✨🦋`

function comuns(r: Rsvp) {
  return [
    `🦋 *Adultos:* ${r.adultos}`,
    `🦋 *Crianças:* ${r.criancas === 0 ? 'nenhuma' : r.criancas}`,
    `🏊‍♀️ *Piscina:* ${r.piscina ? 'sim' : 'não'}`,
  ]
}

function recado(r: Rsvp) {
  const t = r.recado.trim()
  return t ? ['', `💌 *Recadinho para a ${config.crianca}:*`, `"${t}"`] : []
}

function descPresente(r: Rsvp) {
  const p = PRESENTES.find((x) => x.id === r.presente)
  if (!p) return 'ainda vou decidir'
  if (r.presente === 'roupinha' && r.tamanhoRoupa.trim()) return `${p.icone} ${p.nome} (tamanho ${r.tamanhoRoupa.trim()})`
  if (r.presente === 'calcados' && r.tamanhoCalcado.trim()) return `${p.icone} ${p.nome} (número ${r.tamanhoCalcado.trim()})`
  if (r.presente === 'surpresa' && r.outro.trim()) return `${p.icone} ${p.nome}: ${r.outro.trim()}`
  return `${p.icone} ${p.nome}`
}

export function montarMensagem(r: Rsvp) {
  const nome = r.nome.trim()
  const primeiro = nome.split(/\s+/)[0]
  if (r.presente === 'pix') {
    return [
      cabecalho, '',
      `Olá! 🌸 Aqui é *${nome}* e dei um Pix de presente para a ${config.crianca}! 💸🦋`, '',
      `💰 *Valor:* R$ ${reais(r.valorCentavos)}`,
      `🦋 ${r.pixAgora ? 'Pix feito agora ✅' : 'Vou fazer o Pix em outro momento ⏳'}`, '',
      ...comuns(r),
      ...recado(r), '',
      `Com carinho, ${primeiro} 🦋💜🦋`,
    ].join('\n')
  }
  return [
    cabecalho, '',
    `Oiê! 🌸 Aqui é *${nome}* e vou voar até a festa do 1º aninho da ${config.crianca}! 🦋💕`, '',
    ...comuns(r),
    `🎁 *Presente:* ${descPresente(r)}`,
    ...recado(r), '',
    'Até lá! 🦋🌷🦋',
  ].join('\n')
}

export function validar(r: Rsvp) {
  const e: Partial<Record<'nome' | 'adultos' | 'valor', string>> = {}
  if (!r.nome.trim()) e.nome = 'Conta pra gente seu nome 🌸'
  if (r.adultos < 1) e.adultos = 'Pelo menos 1 adulto'
  if (r.presente === 'pix' && r.valorCentavos <= 0) e.valor = 'Informe o valor do Pix'
  return e
}
