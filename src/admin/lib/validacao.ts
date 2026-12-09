import { soDigitos } from './formato'

export function cpfValido(valor: string) {
  const c = soDigitos(valor)
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false
  const d = c.split('').map(Number)
  const dv = (n: number) => {
    let s = 0
    for (let i = 0; i < n; i++) s += d[i] * (n + 1 - i)
    const r = s % 11
    return r < 2 ? 0 : 11 - r
  }
  return dv(9) === d[9] && dv(10) === d[10]
}
export const emailValido = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v.trim())
export const telefoneValido = (v: string) => /^\d{10,11}$/.test(soDigitos(v))
// Padrões antigo (ABC1234) e Mercosul (ABC1D23).
export const placaValida = (v: string) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))
export const senhaForte = (s: string) => s.length >= 10 && /[A-Za-z]/.test(s) && /\d/.test(s)
