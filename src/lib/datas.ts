// Datas no formato 'AAAA-MM-DD' (sem fuso), comparáveis como texto.
export type DataISO = string

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const pad = (n: number) => String(n).padStart(2, '0')
export const paraISO = (d: Date): DataISO => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const formatarData = (iso: DataISO) => {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}
export function diasEntre(inicio: DataISO, fim: DataISO) {
  const [a1, m1, d1] = inicio.split('-').map(Number)
  const [a2, m2, d2] = fim.split('-').map(Number)
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000)
}

