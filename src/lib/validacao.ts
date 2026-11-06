export const soDigitos = (v: string) => v.replace(/\D/g, '')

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

// Celular (11 dígitos começando com 9 após o DDD) ou fixo (10 dígitos).
export function telefoneValido(v: string) {
  const t = soDigitos(v)
  return /^[1-9]{2}9\d{8}$/.test(t) || /^[1-9]{2}[2-5]\d{7}$/.test(t)
}

export function mascaraCpf(v: string) {
  const d = soDigitos(v).slice(0, 11)
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2')
}

export function mascaraTelefone(v: string) {
  const d = soDigitos(v).slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

// Mostra só o miolo do CPF: ***.456.789-**
export function cpfParcial(v: string) {
  const d = soDigitos(v)
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : ''
}

// Protocolo para a equipe identificar a solicitação: VIP-AAMMDD-XXXXX
export function gerarProtocolo(agora = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  const data = `${String(agora.getFullYear()).slice(2)}${p(agora.getMonth() + 1)}${p(agora.getDate())}`
  const bytes = new Uint8Array(4)
  crypto.getRandomValues(bytes)
  const sufixo = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 5).toUpperCase()
  return `VIP-${data}-${sufixo}`
}
