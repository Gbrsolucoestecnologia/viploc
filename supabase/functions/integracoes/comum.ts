// Utilidades compartilhadas pelas integrações (sem dependências externas).

export const env = (k: string, padrao = '') => Deno.env.get(k) ?? padrao
export const URL_BASE = env('SUPABASE_URL')
export const SERVICO = env('SUPABASE_SERVICE_ROLE_KEY')
export const ANON = env('SUPABASE_ANON_KEY')
export const PAINEL = env('PAINEL_URL', 'https://viplocmotos.com.br/admin').replace(/\/$/, '')

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

export class ErroApi extends Error {
  constructor(message: string, public status = 400) {
    super(message)
  }
}

// Chamada à API REST/RPC/Storage do Supabase (por padrão com a chave de serviço).
export async function db<T = unknown>(caminho: string, init: RequestInit & { token?: string; chave?: string } = {}): Promise<T> {
  const { token = SERVICO, chave = SERVICO, ...resto } = init
  const r = await fetch(`${URL_BASE}${caminho}`, {
    ...resto,
    headers: { apikey: chave, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(resto.headers ?? {}) },
  })
  const texto = await r.text()
  let dados: unknown = null
  try {
    dados = texto ? JSON.parse(texto) : null
  } catch {
    dados = texto
  }
  if (!r.ok) {
    const d = dados as { message?: string; msg?: string; error?: string } | null
    throw new ErroApi(d?.message ?? d?.msg ?? d?.error ?? `Erro ${r.status}`, r.status)
  }
  return dados as T
}
export const rpc = <T = unknown>(nome: string, args: Record<string, unknown> = {}) => db<T>(`/rest/v1/rpc/${nome}`, { method: 'POST', body: JSON.stringify(args) })

// Requisição a um provedor externo, com erro legível.
export async function externo<T = unknown>(url: string, init: RequestInit = {}, nome = 'provedor'): Promise<T> {
  const r = await fetch(url, init)
  const texto = await r.text()
  let dados: unknown = null
  try {
    dados = texto ? JSON.parse(texto) : null
  } catch {
    dados = texto
  }
  if (!r.ok) {
    const d = dados as { errors?: { description?: string; message?: string }[]; error?: { message?: string } | string; message?: string; detail?: string } | null
    const msg = d?.errors?.[0]?.description ?? d?.errors?.[0]?.message ?? (typeof d?.error === 'object' ? d?.error?.message : d?.error) ?? d?.message ?? d?.detail ?? `HTTP ${r.status}`
    throw new ErroApi(`${nome}: ${msg}`, 502)
  }
  return dados as T
}

export async function registrarLog(integracao: string, acao: string, ok: boolean, detalhe = '') {
  await db('/rest/v1/integracao_log', { method: 'POST', body: JSON.stringify({ integracao, acao, ok, detalhe: detalhe.slice(0, 500) }) }).catch(() => {})
}

export type Config = {
  empresa: Record<string, string>
  financeiro: Record<string, unknown>
  mensagens: Record<string, string>
  integracoes: {
    pagamentos?: { ativo?: boolean; forma?: string; gerar_dias_antes?: number }
    whatsapp?: { ativo?: boolean; idioma?: string; dias_antes?: number; dias_depois?: number[]; modelos?: Record<string, string> }
    assinatura?: { ativo?: boolean; empresa_assina?: boolean; empresa_nome?: string; empresa_email?: string }
    traccar?: { ativo?: boolean; km_origem?: 'odometro' | 'distancia'; parada_horas?: number }
    relatorio_mensal?: { ativo?: boolean }
  }
}
export async function config(): Promise<Config> {
  const [c] = await db<Config[]>('/rest/v1/configuracoes?id=eq.1&select=empresa,financeiro,mensagens,integracoes')
  return c
}

// Comparação em tempo constante (segredos).
export function iguais(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
export const viaCron = (req: Request) => iguais(req.headers.get('x-cron-secret') ?? '', env('CRON_SECRET'))

// Usuário do painel: confere a permissão com o próprio token (respeita 2FA e perfil).
export async function exigirUsuario(req: Request, modulo: string, acao = 'ver') {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token || token === ANON) throw new ErroApi('Entre no painel para usar esta função.', 401)
  const pode = await db<boolean>('/rest/v1/rpc/pode', { method: 'POST', token, chave: ANON, body: JSON.stringify({ p_modulo: modulo, p_acao: acao }) }).catch(() => false)
  if (pode !== true) throw new ErroApi('Seu perfil não tem permissão para esta ação.', 403)
}

export const brl = (v: unknown) => Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataBr = (v: unknown) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—')
export const soDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '')
export const hojeFortaleza = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)

export function base64(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

// Storage privado (bucket "documentos").
export async function baixarArquivo(caminho: string): Promise<Uint8Array> {
  const r = await fetch(`${URL_BASE}/storage/v1/object/documentos/${caminho}`, { headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}` } })
  if (!r.ok) throw new ErroApi(`Arquivo não encontrado no Storage (${caminho}).`, 404)
  return new Uint8Array(await r.arrayBuffer())
}
export async function enviarArquivo(caminho: string, corpo: Uint8Array, tipo = 'application/pdf') {
  const r = await fetch(`${URL_BASE}/storage/v1/object/documentos/${caminho}`, {
    method: 'POST', headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': tipo, 'x-upsert': 'true' }, body: new Blob([corpo as BlobPart], { type: tipo }),
  })
  if (!r.ok) throw new ErroApi(`Não foi possível salvar ${caminho}: ${await r.text()}`, 500)
  return caminho
}
