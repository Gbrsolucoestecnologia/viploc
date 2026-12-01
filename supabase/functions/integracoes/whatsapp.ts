// WhatsApp API oficial (Cloud API da Meta). As mensagens iniciadas pela
// empresa precisam usar MODELOS aprovados no WhatsApp Manager. Parâmetros,
// nesta ordem: {{1}} primeiro nome · {{2}} descrição · {{3}} valor ·
// {{4}} vencimento · {{5}} Pix copia e cola ou link de pagamento.
import { brl, config, dataBr, db, env, ErroApi, externo, hojeFortaleza, iguais, registrarLog, rpc, soDigitos } from './comum.ts'
import { gerar as gerarPix } from './asaas.ts'

const BASE = () => env('WHATSAPP_API_URL', 'https://graph.facebook.com/v21.0').replace(/\/$/, '')
function credenciais() {
  const token = env('WHATSAPP_TOKEN')
  const telefone = env('WHATSAPP_PHONE_ID')
  if (!token || !telefone) throw new ErroApi('WhatsApp API não configurada: faltam WHATSAPP_TOKEN e WHATSAPP_PHONE_ID.', 412)
  return { token, telefone }
}
const numero = (t: string) => {
  const d = soDigitos(t)
  return d.startsWith('55') ? d : `55${d}`
}

type Item = { cobranca_id: string; cliente_id: string; tipo: string; chave: string; nome: string; telefone: string; descricao: string; valor: number; vencimento: string; contrato_numero: string | null }

async function pagamentoTexto(cobrancaId: string, usarGateway: boolean) {
  if (usarGateway) {
    try {
      const g = await gerarPix(cobrancaId)
      if (g.link_pagamento) return `${g.link_pagamento}${g.pix_copia_cola ? ` — Pix copia e cola: ${g.pix_copia_cola}` : ''}`
    } catch {
      // segue sem link se o gateway falhar
    }
  }
  const cfg = await config()
  return String(cfg.financeiro?.chave_pix || 'fale conosco')
}

export async function enviarModelo(it: Item, modelo: string, idioma: string, automatica: boolean, usuario?: string) {
  const { token, telefone } = credenciais()
  const cfg = await config()
  const parametros = [it.nome.split(' ')[0], it.descricao + (it.contrato_numero ? ` (${it.contrato_numero})` : ''), brl(it.valor), dataBr(it.vencimento),
    await pagamentoTexto(it.cobranca_id, !!cfg.integracoes.pagamentos?.ativo)]
  const [reg] = await db<{ id: string }[]>('/rest/v1/whatsapp_mensagens?on_conflict=chave', {
    method: 'POST', headers: { Prefer: 'return=representation,resolution=ignore-duplicates' },
    body: JSON.stringify({ cobranca_id: it.cobranca_id, cliente_id: it.cliente_id, tipo: it.tipo, telefone: numero(it.telefone), modelo, chave: it.chave, automatica, enviado_por: usuario ?? null }),
  })
  if (!reg) return { repetida: true }
  try {
    const r = await externo<{ messages: { id: string }[] }>(`${BASE()}/${telefone}/messages`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp', to: numero(it.telefone), type: 'template',
        template: { name: modelo, language: { code: idioma }, components: [{ type: 'body', parameters: parametros.map((text) => ({ type: 'text', text: String(text).slice(0, 1000) })) }] },
      }),
    }, 'WhatsApp')
    await db(`/rest/v1/whatsapp_mensagens?id=eq.${reg.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'enviada', externo_id: r.messages?.[0]?.id ?? null }) })
    return { enviada: true, id: r.messages?.[0]?.id }
  } catch (e) {
    await db(`/rest/v1/whatsapp_mensagens?id=eq.${reg.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'erro', erro: (e as Error).message.slice(0, 300) }) })
    throw e
  }
}

// Envio manual pelo painel (botão da cobrança).
export async function enviarCobranca(cobrancaId: string, usuario: string) {
  const cfg = await config()
  const w = cfg.integracoes.whatsapp ?? {}
  const [c] = await db<{ id: string; descricao: string; valor: number; valor_pago: number; vencimento: string; status: string; cliente: { id: string; nome: string; telefone: string } | null; contrato: { numero: string } | null }[]>(
    `/rest/v1/cobrancas?id=eq.${cobrancaId}&select=id,descricao,valor,valor_pago,vencimento,status,cliente:clientes(id,nome,telefone),contrato:contratos(numero)`)
  if (!c?.cliente) throw new ErroApi('Cobrança sem cliente.', 404)
  if (!['pendente', 'parcial', 'vencida'].includes(c.status)) throw new ErroApi('Esta cobrança não está em aberto.')
  const hoje = hojeFortaleza()
  const tipo = c.vencimento > hoje ? 'lembrete' : c.vencimento === hoje ? 'hoje' : 'vencida'
  return await enviarModelo({
    cobranca_id: c.id, cliente_id: c.cliente.id, tipo, chave: `manual:${c.id}:${Date.now()}`, nome: c.cliente.nome, telefone: c.cliente.telefone,
    descricao: c.descricao, valor: Number(c.valor) - Number(c.valor_pago), vencimento: c.vencimento, contrato_numero: c.contrato?.numero ?? null,
  }, w.modelos?.[tipo] ?? tipo, w.idioma ?? 'pt_BR', false, usuario)
}

// Rotina diária (09h): lembrete X dias antes, no dia e Y dias depois.
export async function rotina() {
  const cfg = await config()
  const w = cfg.integracoes.whatsapp ?? {}
  credenciais()
  const fila = await rpc<Item[]>('whatsapp_fila', { p_dias_antes: w.dias_antes ?? 1, p_dias_depois: w.dias_depois ?? [1, 3, 7] })
  const res = { enviadas: 0, repetidas: 0, erros: 0 }
  for (const it of fila) {
    try {
      const r = await enviarModelo(it, w.modelos?.[it.tipo] ?? it.tipo, w.idioma ?? 'pt_BR', true)
      if ('repetida' in r) res.repetidas++
      else res.enviadas++
    } catch {
      res.erros++
    }
  }
  await registrarLog('whatsapp', 'rotina', res.erros === 0, JSON.stringify(res))
  return res
}

// Webhook da Meta: verificação (GET) e status das mensagens (POST, assinado).
export function verificar(url: URL) {
  if (url.searchParams.get('hub.mode') === 'subscribe' && iguais(url.searchParams.get('hub.verify_token') ?? '', env('WHATSAPP_VERIFY_TOKEN'))) {
    return new Response(url.searchParams.get('hub.challenge') ?? '', { status: 200 })
  }
  return new Response('Forbidden', { status: 403 })
}
async function hmac(segredo: string, corpo: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(corpo)))
  return [...s].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export async function webhook(req: Request) {
  const corpo = await req.text()
  const segredo = env('WHATSAPP_APP_SECRET')
  const assinatura = (req.headers.get('x-hub-signature-256') ?? '').replace(/^sha256=/, '')
  if (!segredo || !iguais(assinatura, await hmac(segredo, corpo))) throw new ErroApi('Assinatura do webhook inválida.', 401)
  const dados = JSON.parse(corpo) as { entry?: { changes?: { value?: { statuses?: { id: string; status: string; errors?: { title?: string }[] }[] } }[] }[] }
  const mapa: Record<string, string> = { sent: 'enviada', delivered: 'entregue', read: 'lida', failed: 'erro' }
  let n = 0
  for (const e of dados.entry ?? []) for (const ch of e.changes ?? []) for (const st of ch.value?.statuses ?? []) {
    if (!mapa[st.status]) continue
    await db(`/rest/v1/whatsapp_mensagens?externo_id=eq.${encodeURIComponent(st.id)}`, {
      method: 'PATCH', body: JSON.stringify({ status: mapa[st.status], ...(st.errors?.length ? { erro: st.errors[0].title ?? 'falhou' } : {}) }),
    })
    n++
  }
  return { ok: true, atualizadas: n }
}

export async function testar() {
  const { token, telefone } = credenciais()
  const r = await externo<{ display_phone_number?: string; verified_name?: string }>(`${BASE()}/${telefone}?fields=display_phone_number,verified_name`, { headers: { Authorization: `Bearer ${token}` } }, 'WhatsApp')
  return { ok: true, detalhe: `Número ${r.display_phone_number ?? ''} (${r.verified_name ?? ''}) conectado.` }
}
