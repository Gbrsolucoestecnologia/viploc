// Motos da seção "Nossa frota". Edite à vontade: cada item vira um card.
// Foto: salve em public/img/frota/ (de preferência .webp) e preencha `foto`,
// ex.: foto: '/img/frota/moto-1.webp'. Sem foto, aparece o espaço "Foto da moto".

export type Moto = {
  modelo: string
  ano: string
  consumo: string // consumo médio
  disponivel: boolean
  foto?: string
}

export const motos: Moto[] = [
  { modelo: '[Modelo da moto 1]', ano: '[ANO]', consumo: '[XX] km/l', disponivel: true },
  { modelo: '[Modelo da moto 2]', ano: '[ANO]', consumo: '[XX] km/l', disponivel: true },
  { modelo: '[Modelo da moto 3]', ano: '[ANO]', consumo: '[XX] km/l', disponivel: true },
  { modelo: '[Modelo da moto 4]', ano: '[ANO]', consumo: '[XX] km/l', disponivel: true },
  { modelo: '[Modelo da moto 5]', ano: '[ANO]', consumo: '[XX] km/l', disponivel: true },
  { modelo: '[Modelo da moto 6]', ano: '[ANO]', consumo: '[XX] km/l', disponivel: true },
]
