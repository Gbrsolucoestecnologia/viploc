// ============================================================
//  Planos de locação semanal.
//  `motos`: ids das motos em que o plano vale (vazio = todas).
//
//  ATENÇÃO: planos de EXEMPLO. Não publique valores ou condições
//  que a VIPLOC não tenha definido.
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
    id: 'plano-1',
    nome: '[Plano 1]',
    categoria: '[Categoria ou modelos]',
    precoSemanal: null,
    duracao: '[Duração]',
    condicoes: ['[Condição]', '[Condição]'],
    beneficios: ['[Benefício]', '[Benefício]'],
    infoAdicional: '[Informação adicional]',
    motos: [],
  },
  {
    id: 'plano-2',
    nome: '[Plano 2]',
    categoria: '[Categoria ou modelos]',
    precoSemanal: null,
    duracao: '[Duração]',
    condicoes: ['[Condição]', '[Condição]'],
    beneficios: ['[Benefício]', '[Benefício]', '[Benefício]'],
    infoAdicional: '[Informação adicional]',
    destaque: true,
    motos: [],
  },
  {
    id: 'plano-3',
    nome: '[Plano 3]',
    categoria: '[Categoria ou modelos]',
    precoSemanal: null,
    duracao: '[Duração]',
    condicoes: ['[Condição]', '[Condição]'],
    beneficios: ['[Benefício]', '[Benefício]'],
    infoAdicional: '[Informação adicional]',
    motos: [],
  },
]

export const planosDaMoto = (motoId: string) => planos.filter((p) => p.motos.length === 0 || p.motos.includes(motoId))
