// Formatação brasileira: R$ 1.234,56 · dd/mm/aaaa · fuso de Fortaleza.
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dataFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: 'numeric' })
const dataHoraFmt = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})

export const brl = (v: number | string | null | undefined) => (v == null || v === '' ? '—' : moeda.format(Number(v)))

// Datas sem hora ('2026-11-09') são tratadas como data local, sem fuso.
export function data(v: string | null | undefined) {
  if (!v) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [a, m, d] = v.split('-')
    return `${d}/${m}/${a}`
  }
  return dataFmt.format(new Date(v))
}
export const dataHora = (v: string | null | undefined) => (v ? dataHoraFmt.format(new Date(v)).replace(',', '') : '—')

export function hojeISO() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' })
  return p.format(new Date())
}
export function somarDias(iso: string, dias: number) {
  const [a, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(a, m - 1, d + dias))
  return dt.toISOString().slice(0, 10)
}
export function diasAte(iso: string) {
  const [a, m, d] = iso.split('-').map(Number)
  const [ha, hm, hd] = hojeISO().split('-').map(Number)
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000)
}
export const diaSemana = (iso: string) =>
  ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(iso + 'T12:00:00').getDay()]

export const soDigitos = (v: string) => v.replace(/\D/g, '')

export function telefone(v: string | null | undefined) {
  const d = soDigitos(v ?? '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return v || '—'
}
export function cpf(v: string | null | undefined) {
  const d = soDigitos(v ?? '')
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : v || '—'
}
export function placa(v: string | null | undefined) {
  const p = (v ?? '').toUpperCase()
  return /^[A-Z]{3}\d{4}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p
}
export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? ''

// Máscaras de digitação
export function mascaraCpf(v: string) {
  const d = soDigitos(v).slice(0, 11)
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2')
}
export function mascaraTelefone(v: string) {
  const d = soDigitos(v).slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}
export const mascaraPlaca = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7)
export const mascaraCep = (v: string) => soDigitos(v).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')

// Número digitado em formato brasileiro ("1.234,56") → número.
export function lerValor(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null
  if (typeof v === 'number') return v
  const limpo = v.replace(/[^\d,.-]/g, '')
  const n = limpo.includes(',') ? Number(limpo.replace(/\./g, '').replace(',', '.')) : Number(limpo)
  return Number.isFinite(n) ? n : null
}
