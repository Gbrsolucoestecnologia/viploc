// ============================================================
//  Frota. Cada item é um modelo; `unidades` conta as motos físicas.
//  Fotos: salve em public/img/frota/ e liste em `fotos` (a primeira é a principal).
//  Use só fotos reais da moto da frota.
//
//  ATENÇÃO: os itens abaixo são EXEMPLOS para demonstração.
//  Substitua pelos modelos, quantidades e valores reais.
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
    id: 'moto-1',
    marca: '[Marca]',
    modelo: '[Modelo 1]',
    cilindrada: null,
    descricao: '[Descrição da moto, informada pela VIPLOC.]',
    caracteristicas: ['[Característica]', '[Característica]', '[Característica]'],
    fotos: [],
    precoSemanal: null,
    unidades: { total: 4, disponiveis: 2, alugadas: 2, manutencao: 0 },
  },
  {
    id: 'moto-2',
    marca: '[Marca]',
    modelo: '[Modelo 2]',
    cilindrada: null,
    descricao: '[Descrição da moto, informada pela VIPLOC.]',
    caracteristicas: ['[Característica]', '[Característica]', '[Característica]'],
    fotos: [],
    precoSemanal: null,
    unidades: { total: 3, disponiveis: 1, alugadas: 1, manutencao: 1 },
  },
  {
    id: 'moto-3',
    marca: '[Marca]',
    modelo: '[Modelo 3]',
    cilindrada: null,
    descricao: '[Descrição da moto, informada pela VIPLOC.]',
    caracteristicas: ['[Característica]', '[Característica]', '[Característica]'],
    fotos: [],
    precoSemanal: null,
    unidades: { total: 2, disponiveis: 0, alugadas: 2, manutencao: 0 },
  },
  {
    id: 'moto-4',
    marca: '[Marca]',
    modelo: '[Modelo 4]',
    cilindrada: null,
    descricao: '[Descrição da moto, informada pela VIPLOC.]',
    caracteristicas: ['[Característica]', '[Característica]', '[Característica]'],
    fotos: [],
    precoSemanal: null,
    unidades: { total: 3, disponiveis: 3, alugadas: 0, manutencao: 0 },
  },
]

export const nomeMoto = (m: Moto) => `${m.marca} ${m.modelo}${m.cilindrada ? ` ${m.cilindrada}cc` : ''}`
export const disponivel = (m: Moto) => m.unidades.disponiveis > 0
