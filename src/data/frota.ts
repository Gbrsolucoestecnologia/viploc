// Frota exibida na seção "Nossa frota".
// Para mostrar a foto, coloque o arquivo em public/img/frota/ e preencha `foto`
// (ex.: '/img/frota/cg-160.jpg'). Sem foto, aparece o espaço reservado.

export type Moto = {
  modelo: string
  ano: string
  consumo: string // consumo médio
  disponivel: boolean
  foto?: string
}

export const frota: Moto[] = [
  { modelo: '[Honda CG 160 Fan]', ano: '[2024]', consumo: '[40 km/l]', disponivel: true },
  { modelo: '[Honda CG 160 Start]', ano: '[2024]', consumo: '[42 km/l]', disponivel: true },
  { modelo: '[Honda Pop 110i]', ano: '[2024]', consumo: '[50 km/l]', disponivel: true },
  { modelo: '[Yamaha Factor 150]', ano: '[2024]', consumo: '[40 km/l]', disponivel: true },
  { modelo: '[Yamaha Fazer 150]', ano: '[2024]', consumo: '[38 km/l]', disponivel: true },
  { modelo: '[Honda Biz 125]', ano: '[2024]', consumo: '[45 km/l]', disponivel: true },
]
