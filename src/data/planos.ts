// ============================================================
//  Planos de locação semanal.
//  `motos`: ids das motos em que o plano vale (vazio = todas).
//
// ============================================================

export type Plano = {
  id: string
  nome: string
  categoria: string
  precoSemanal: number | null
  duracao: string
  condicoes: string[]
  beneficios: string[]
  infoAdicional: string
  destaque?: boolean
  motos: string[]
}

export const planos: Plano[] = [
  {
    id: 'plano-seminova',
    nome: 'Semi-nova',
    categoria: 'Motos semi-novas, como a Honda Bros',
    precoSemanal: 350,
    duracao: 'Pagamento semanal',
    condicoes: ['Caução de R$ 800,00', 'Parcelamento em até 12x no cartão de crédito'],
    beneficios: ['Opção de compra da moto', 'Sem consulta ao SPC e Serasa', 'Aprovamos negativados'],
    infoAdicional: 'Disponibilidade de semi-novas confirmada no atendimento.',
    // Ainda não há semi-nova na frota; quando houver, liste aqui o id dela.
    motos: ['seminovas'],
  },
  {
    id: 'plano-0km',
    nome: 'Nova 0 km',
    categoria: 'Motos 0 km, como a Honda CG 160 Start',
    precoSemanal: 400,
    duracao: 'Pagamento semanal',
    condicoes: ['Caução de R$ 1.000,00', 'Parcelamento em até 12x no cartão de crédito'],
    beneficios: ['Opção de compra da moto', 'Sem consulta ao SPC e Serasa', 'Aprovamos negativados'],
    infoAdicional: 'Valores e condições confirmados no atendimento.',
    destaque: true,
    motos: [],
  },
]

export const planosDaMoto = (motoId: string) => planos.filter((p) => p.motos.length === 0 || p.motos.includes(motoId))
