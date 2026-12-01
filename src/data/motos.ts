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

// Fotos e vídeos reais da frota (seção "Nossa frota" → Fotos e vídeos).
// Fotos em public/img/frota/ e vídeos em public/video/frota/ (com uma capa .webp).
export type MidiaFrota = { tipo: 'foto' | 'video'; src: string; capa?: string; legenda: string; vertical?: boolean }
export const midiasFrota: MidiaFrota[] = [
  { tipo: 'foto', src: '/img/frota/foto-1.webp', capa: '/img/frota/foto-1-mini.webp', legenda: 'CG 160 Start vermelha' },
  { tipo: 'video', src: '/video/frota/frota-1.mp4', capa: '/img/frota/frota-1-capa.webp', legenda: 'CG 160 Start de perto' },
  { tipo: 'foto', src: '/img/frota/foto-2.webp', capa: '/img/frota/foto-2-mini.webp', legenda: 'CG 160 Start preta' },
  { tipo: 'video', src: '/video/frota/frota-2.mp4', capa: '/img/frota/frota-2-capa.webp', legenda: 'CG 160 Start de frente', vertical: true },
  { tipo: 'foto', src: '/img/frota/foto-3.webp', capa: '/img/frota/foto-3-mini.webp', legenda: 'CG 160 Start preta de frente' },
  { tipo: 'video', src: '/video/frota/frota-3.mp4', capa: '/img/frota/frota-3-capa.webp', legenda: 'Motos 0 km na loja', vertical: true },
  { tipo: 'foto', src: '/img/frota/foto-4.webp', capa: '/img/frota/foto-4-mini.webp', legenda: 'CG 160 Start vermelha de frente' },
  { tipo: 'video', src: '/video/frota/frota-4.mp4', capa: '/img/frota/frota-4-capa.webp', legenda: 'Frota pronta para alugar', vertical: true },
  { tipo: 'foto', src: '/img/frota/foto-5.webp', capa: '/img/frota/foto-5-mini.webp', legenda: 'Pronta para rodar' },
  { tipo: 'video', src: '/video/frota/frota-5.mp4', capa: '/img/frota/frota-5-capa.webp', legenda: 'Detalhes da CG 160 Start', vertical: true },
]
