// Assinatura digital pela ZapSign (https://docs.zapsign.com.br).
// Envia o PDF da versão do contrato; o cliente assina pelo link (enviado por
// WhatsApp pelo painel). No webhook, o PDF assinado volta para o Storage e a
// versão é marcada como assinada.
import { base64, baixarArquivo, config, db, enviarArquivo, env, ErroApi, externo, iguais, registrarLog, rpc, soDigitos } from './comum.ts'

const BASE = () => env('ZAPSIGN_URL', 'https://api.zapsign.com.br/api/v1').replace(/\/$/, '')
const token = () => {
  const t = env('ZAPSIGN_TOKEN')
  if (!t) throw new ErroApi('Assinatura digital não configurada: falta o segredo ZAPSIGN_TOKEN.', 412)
  return t
}
const zap = <T>(caminho: string, init: RequestInit = {}) =>
  externo<T>(`${BASE()}${caminho}`, { ...init, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } }, 'ZapSign')

type Versao = { id: string; codigo: string; contrato_id: string; arquivo_path: string; assinado: boolean; assinatura_externo_id: string | null; modelo_tipo: string }
type Doc = { token: string; status: string; signers: { name: string; sign_url: string; token: string; status?: string }[] }

export async function enviar(versaoId: string) {
  const [v] = await db<Versao[]>(`/rest/v1/contrato_versoes?id=eq.${versaoId}&excluido_em=is.null&select=*`)
  if (!v) throw new ErroApi('Versão não encontrada.', 404)
  if (v.assinado) throw new ErroApi('Esta versão já está assinada.')
  const [ct] = await db<{ numero: string; cliente: { nome: string; telefone: string; email: string } }[]>(
    `/rest/v1/contratos?id=eq.${v.contrato_id}&select=numero,cliente:clientes(nome,telefone,email)`)
  const cfg = await config()
  const a = cfg.integracoes.assinatura ?? {}
  const pdf = await baixarArquivo(v.arquivo_path)
  const assinantes: Record<string, unknown>[] = [{
    name: ct.cliente.nome, email: ct.cliente.email || undefined, phone_country: '55', phone_number: soDigitos(ct.cliente.telefone),
    auth_mode: 'assinaturaTela', send_automatic_email: !!ct.cliente.email, send_automatic_whatsapp: false, lock_name: true,
  }]
  if (a.empresa_assina && a.empresa_nome) {
    assinantes.push({ name: a.empresa_nome, email: a.empresa_email || undefined, auth_mode: 'assinaturaTela', send_automatic_email: !!a.empresa_email, lock_name: true })
  }
  const titulo = v.modelo_tipo === 'contrato' ? `Contrato ${ct.numero} (versão ${v.codigo})` : `${v.modelo_tipo.replace(/_/g, ' ')} ${ct.numero} (${v.codigo})`
  const doc = await zap<Doc>('/docs/', {
    method: 'POST',
    body: JSON.stringify({ name: titulo, base64_pdf: base64(pdf), lang: 'pt-br', external_id: v.id, brand_primary_color: '#D4AF37', signers: assinantes }),
  })
  const links = (doc.signers ?? []).map((s) => ({ nome: s.name, url: s.sign_url }))
  await db(`/rest/v1/contrato_versoes?id=eq.${v.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ assinatura_provedor: 'zapsign', assinatura_externo_id: doc.token, assinatura_status: 'enviado', assinatura_links: links, assinatura_enviada_em: new Date().toISOString() }),
  })
  await registrarLog('assinatura', 'enviar', true, titulo)
  return { links, cliente: { nome: ct.cliente.nome, telefone: ct.cliente.telefone }, contrato: ct.numero }
}

// Webhook (URL configurada na ZapSign com ?token=ZAPSIGN_WEBHOOK_SECRET).
export async function webhook(req: Request, url: URL) {
  const segredo = env('ZAPSIGN_WEBHOOK_SECRET')
  if (!segredo || !iguais(url.searchParams.get('token') ?? '', segredo)) throw new ErroApi('Token do webhook inválido.', 401)
  const corpo = await req.json() as { event_type?: string; token: string; status?: string; signed_file?: string }
  if (corpo.event_type === 'doc_refused' || corpo.status === 'refused') {
    await db(`/rest/v1/contrato_versoes?assinatura_externo_id=eq.${encodeURIComponent(String(corpo.token ?? ''))}`, { method: 'PATCH', body: JSON.stringify({ assinatura_status: 'recusado' }) })
    await registrarLog('assinatura', 'webhook', true, `recusado ${corpo.token}`)
    return { ok: true, recusado: true }
  }
  if (corpo.status !== 'signed') return { ok: true, ignorado: corpo.event_type }
  // O PDF assinado pode não vir no evento: busca o documento.
  const arquivo = corpo.signed_file ?? (await zap<{ signed_file?: string }>(`/docs/${encodeURIComponent(String(corpo.token ?? ''))}/`)).signed_file
  if (!arquivo) throw new ErroApi('PDF assinado ainda não disponível.', 409)
  // Só baixa de endereço https (ou do próprio servidor da ZapSign configurado).
  const origemZap = (() => { try { return new URL(env('ZAPSIGN_URL', 'https://api.zapsign.com.br/api/v1')).origin } catch { return '' } })()
  if (!/^https:\/\//i.test(arquivo) && !(origemZap && arquivo.startsWith(origemZap + '/'))) throw new ErroApi('Endereço do PDF assinado inválido.', 400)
  const [v] = await db<Versao[]>(`/rest/v1/contrato_versoes?assinatura_externo_id=eq.${encodeURIComponent(String(corpo.token ?? ''))}&select=*`)
  if (!v) return { ok: false, motivo: 'documento desconhecido' }
  const bytes = new Uint8Array(await (await fetch(arquivo)).arrayBuffer())
  const caminho = await enviarArquivo(`contratos/${v.contrato_id}/assinado-digital-${v.codigo}.pdf`, bytes)
  const r = await rpc<{ ok: boolean }>('assinatura_concluida', { p_externo: corpo.token, p_arquivo: caminho })
  await registrarLog('assinatura', 'webhook', !!r.ok, `assinado ${corpo.token}`)
  return r
}

export async function testar() {
  await zap('/docs/?page=1')
  return { ok: true, detalhe: 'Conectado à ZapSign.' }
}
