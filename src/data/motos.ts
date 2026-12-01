// ============================================================
//  Frota. Cada item é um modelo; `unidades` conta as motos físicas.
//  Fotos: salve em public/img/frota/ e liste em `fotos` (a primeira é a principal).
//  Use só fotos reais da moto da frota.
//
// ============================================================

export type Moto = {
  id: string
  marca: string
  modelo: string
  cilindrada: number | null // em cc
  descricao: string
  caracteristicas: string[]
  fotos: string[]
  precoSemanal: number | null // null = mostra "R$ [VALOR]"
  unidades: {
    total: number
    disponiveis: number
    alugadas: number
    manutencao: number
  }
}

export const motos: Moto[] = [
  {
    id: 'cg160-preta',
    marca: 'Honda',
    modelo: 'CG 160 Start Preta',
    cilindrada: 160,
    descricao: 'Honda CG 160 Start 0 km na cor preta, com opção de compra.',
    caracteristicas: ['0 km', 'Partida elétrica', 'Cor preta'],
    fotos: ['/img/motos/cg160-start-preta.webp'],
    precoSemanal: 400,
    unidades: { total: 2, disponiveis: 2, alugadas: 0, manutencao: 0 },
  },
  {
    id: 'cg160-vermelha',
    marca: 'Honda',
    modelo: 'CG 160 Start Vermelha',
    cilindrada: 160,
    descricao: 'Honda CG 160 Start 0 km na cor vermelha, com opção de compra.',
    caracteristicas: ['0 km', 'Partida elétrica', 'Cor vermelha'],
    fotos: ['/img/motos/cg160-start-vermelha.webp'],
    precoSemanal: 400,
    unidades: { total: 2, disponiveis: 2, alugadas: 0, manutencao: 0 },
  },
]

export const nomeMoto = (m: Moto) => `${m.marca} ${m.modelo}${m.cilindrada ? ` ${m.cilindrada}cc` : ''}`
export const disponivel = (m: Moto) => m.unidades.disponiveis > 0
