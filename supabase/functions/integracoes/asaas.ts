// Pix e boleto pelo Asaas (https://docs.asaas.com). Para usar o sandbox:
// ASAAS_URL=https://api-sandbox.asaas.com/v3
import { config, db, env, ErroApi, externo, hojeFortaleza, iguais, registrarLog, rpc, soDigitos } from './comum.ts'

const BASE = () => env('ASAAS_URL', 'https://api.asaas.com/v3').replace(/\/$/, '')
const chave = () => {
  const k = env('ASAAS_API_KEY')
  if (!k) throw new ErroApi('Pix/boleto não configurado: falta o segredo ASAAS_API_KEY.', 412)
  return k
}
const asaas = <T>(caminho: string, init: RequestInit = {}) =>
  externo<T>(`${BASE()}${caminho}`, { ...init, headers: { access_token: chave(), 'Content-Type': 'application/json', 'User-Agent': 'viploc-painel', ...(init.headers ?? {}) } }, 'Asaas')

type Cobranca = { id: string; descricao: string; valor: number; valor_pago: number; vencimento: string; status: string; tipo: string; cliente_id: string | null; contrato_id: string | null }
type Cliente = { id: string; nome: string; cpf: string; telefone: string; email: string; gateway_cliente_id: string | null; cep: string; numero: string }
type Pagamento = { id: string; status: string; value: number; billingType: string; paymentDate?: string; clientPaymentDate?: string; invoiceUrl?: string; bankSlipUrl?: string }
export type Gateway = { id: string; cobranca_id: string; externo_id: string; status: string; valor: number; vencimento: string; pix_copia_cola: string | null; pix_qrcode: string | null; boleto_url: string | null; linha_digitavel: string | null; link_pagamento: string | null }

async function clienteAsaas(cl: Cliente) {
  if (cl.gateway_cliente_id) return cl.gateway_cliente_id
  // Reaproveita o cadastro se o CPF já existir no Asaas.
  const busca = await asaas<{ data: { id: string }[] }>(`/customers?cpfCnpj=${soDigitos(cl.cpf)}`)
  const id = busca.data?.[0]?.id ?? (await asaas<{ id: string }>('/customers', {
    method: 'POST',
    body: JSON.stringify({ name: cl.nome, cpfCnpj: soDigitos(cl.cpf), mobilePhone: soDigitos(cl.telefone), email: cl.email || undefined,
      postalCode: soDigitos(cl.cep) || undefined, addressNumber: cl.numero || undefined, externalReference: cl.id, notificationDisabled: true }),
  })).id
  await db(`/rest/v1/clientes?id=eq.${cl.id}`, { method: 'PATCH', body: JSON.stringify({ gateway_cliente_id: id }) })
  return id
}

// Gera (ou devolve a já existente) a cobrança Pix/boleto de uma parcela.
export async function gerar(cobrancaId: string): Promise<Gateway> {
  const [aberta] = await db<Gateway[]>(`/rest/v1/cobranca_gateway?cobranca_id=eq.${cobrancaId}&status=eq.pendente&select=*`)
  const [c] = await db<Cobranca[]>(`/rest/v1/cobrancas?id=eq.${cobrancaId}&select=*`)
  if (!c) throw new ErroApi('Cobrança não encontrada.', 404)
  if (!['pendente', 'parcial', 'vencida'].includes(c.status)) throw new ErroApi('Esta cobrança não está em aberto.')
  if (!c.cliente_id) throw new ErroApi('A cobrança precisa de um cliente para gerar Pix/boleto.')
  const aberto = Math.round((Number(c.valor) - Number(c.valor_pago)) * 100) / 100
  // A existente vale se o valor e o vencimento continuam os mesmos.
  const hoje = hojeFortaleza()
  const venc = c.vencimento < hoje ? hoje : c.vencimento
  if (aberta && Number(aberta.valor) === aberto && aberta.vencimento === venc) return aberta
  if (aberta) await cancelarExterno(aberta, 'Valor ou vencimento mudou')

  const [cl] = await db<Cliente[]>(`/rest/v1/clientes?id=eq.${c.cliente_id}&select=id,nome,cpf,telefone,email,gateway_cliente_id,cep,numero`)
  const cfg = await config()
  const multa = Number(cfg.financeiro?.multa_percentual ?? 0)
  const jurosDia = Number(cfg.financeiro?.juros_dia_percentual ?? 0)
  const [ct] = c.contrato_id ? await db<{ numero: string }[]>(`/rest/v1/contratos?id=eq.${c.contrato_id}&select=numero`) : []
  const p = await asaas<Pagamento>('/payments', {
    method: 'POST',
    body: JSON.stringify({
      customer: await clienteAsaas(cl), billingType: cfg.integracoes.pagamentos?.forma || 'UNDEFINED', value: aberto, dueDate: venc,
      description: `${c.descricao}${ct ? ` — contrato ${ct.numero}` : ''} — VIP LOC`.slice(0, 500), externalReference: c.id,
      // Multa (%) e juros ao mês (%) com as mesmas regras do painel.
      ...(multa > 0 ? { fine: { value: multa, type: 'PERCENTAGE' } } : {}),
      ...(jurosDia > 0 ? { interest: { value: Math.round(jurosDia * 30 * 100) / 100 } } : {}),
    }),
  })
  const [pix, linha] = await Promise.all([
    asaas<{ encodedImage: string; payload: string }>(`/payments/${p.id}/pixQrCode`).catch(() => null),
    asaas<{ identificationField: string }>(`/payments/${p.id}/identificationField`).catch(() => null),
  ])
  const salvar = () => db<Gateway[]>('/rest/v1/cobranca_gateway', {
    method: 'POST',
    body: JSON.stringify({ cobranca_id: c.id, provedor: 'asaas', externo_id: p.id, valor: aberto, vencimento: venc, pix_copia_cola: pix?.payload ?? null,
      pix_qrcode: pix?.encodedImage ? `data:image/png;base64,${pix.encodedImage}` : null, boleto_url: p.bankSlipUrl ?? null,
      linha_digitavel: linha?.identificationField ?? null, link_pagamento: p.invoiceUrl ?? null }),
  })
  let novo: Gateway
  try {
    ;[novo] = await salvar()
  } catch (e) {
    // Outra chamada ao mesmo tempo já gerou: cancela esta no Asaas e usa a existente.
    if ((e as ErroApi).status !== 409) throw e
    await asaas(`/payments/${p.id}`, { method: 'DELETE' }).catch(() => {})
    const [existente] = await db<Gateway[]>(`/rest/v1/cobranca_gateway?cobranca_id=eq.${cobrancaId}&status=eq.pendente&select=*`)
    if (!existente) throw e
    return existente
  }
  await registrarLog('pagamentos', 'gerar', true, `${c.descricao} · ${aberto}`)
  return novo
}

async function cancelarExterno(g: Gateway, motivo: string) {
  await asaas(`/payments/${g.externo_id}`, { method: 'DELETE' }).catch(async (e) => {
    await registrarLog('pagamentos', 'cancelar', false, `${g.externo_id}: ${e.message}`)
  })
  await db(`/rest/v1/cobranca_gateway?id=eq.${g.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'cancelado' }) })
  await registrarLog('pagamentos', 'cancelar', true, `${g.externo_id}: ${motivo}`)
}
export async function cancelar(cobrancaId: string) {
  const abertas = await db<Gateway[]>(`/rest/v1/cobranca_gateway?cobranca_id=eq.${cobrancaId}&status=eq.pendente&select=*`)
  for (const g of abertas) await cancelarExterno(g, 'Cancelada no painel')
  return { canceladas: abertas.length }
}

const PAGO = new Set(['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'])
async function baixar(p: Pagamento) {
  const data = p.clientPaymentDate ?? p.paymentDate ?? hojeFortaleza()
  return await rpc<{ ok: boolean }>('gateway_registrar_pagamento', { p_externo: p.id, p_valor: p.value, p_data: data, p_forma: p.billingType })
}

// Webhook do Asaas: confere o token e dá baixa.
export async function webhook(req: Request) {
  const token = env('ASAAS_WEBHOOK_TOKEN')
  if (!token || !iguais(req.headers.get('asaas-access-token') ?? '', token)) throw new ErroApi('Token do webhook inválido.', 401)
  const corpo = await req.json() as { event: string; payment?: Pagamento }
  if (!corpo.payment) return { ignorado: true }
  if (['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED'].includes(corpo.event) && PAGO.has(corpo.payment.status)) {
    const r = await baixar(corpo.payment)
    await registrarLog('pagamentos', 'webhook', !!r.ok, `${corpo.event} ${corpo.payment.id}`)
    return r
  }
  if (['PAYMENT_DELETED', 'PAYMENT_REFUNDED'].includes(corpo.event)) {
    await db(`/rest/v1/cobranca_gateway?externo_id=eq.${corpo.payment.id}&status=eq.pendente`, { method: 'PATCH', body: JSON.stringify({ status: 'cancelado' }) })
  }
  return { ok: true, evento: corpo.event }
}

// Rotina (a cada 15 min): gera Pix/boleto das parcelas que vencem em breve,
// cancela os de parcelas já pagas/canceladas e confere pagamentos perdidos.
export async function rotina() {
  const cfg = await config()
  const dias = Number(cfg.integracoes.pagamentos?.gerar_dias_antes ?? 5)
  const hoje = hojeFortaleza()
  const limite = new Date(Date.parse(hoje) + dias * 86400_000).toISOString().slice(0, 10)
  const res = { gerados: 0, cancelados: 0, baixados: 0, erros: 0 }

  // 1. Pagamento perdido (webhook não chegou): consulta as pendentes.
  const pendentes = await db<(Gateway & { cobranca: { status: string } })[]>('/rest/v1/cobranca_gateway?status=eq.pendente&select=*,cobranca:cobrancas(status)&limit=200')
  for (const g of pendentes) {
    try {
      if (['paga', 'cancelada'].includes(g.cobranca.status)) {
        await cancelarExterno(g, `Parcela ${g.cobranca.status} no painel`)
        res.cancelados++
        continue
      }
      const p = await asaas<Pagamento>(`/payments/${g.externo_id}`)
      if (PAGO.has(p.status)) {
        await baixar(p)
        res.baixados++
      }
    } catch {
      res.erros++
    }
  }
  // 2. Gera para as parcelas que vencem nos próximos dias (e vencidas sem Pix).
  const abertas = await db<{ id: string }[]>(`/rest/v1/cobrancas?status=in.(pendente,parcial,vencida)&tipo=neq.caucao&cliente_id=not.is.null&vencimento=lte.${limite}&select=id&order=vencimento&limit=100`)
  const comGateway = new Set((await db<{ cobranca_id: string }[]>('/rest/v1/cobranca_gateway?status=eq.pendente&select=cobranca_id')).map((x) => x.cobranca_id))
  for (const c of abertas.filter((x) => !comGateway.has(x.id))) {
    try {
      await gerar(c.id)
      res.gerados++
    } catch (e) {
      res.erros++
      await registrarLog('pagamentos', 'gerar', false, (e as Error).message)
    }
  }
  await registrarLog('pagamentos', 'rotina', res.erros === 0, JSON.stringify(res))
  return res
}

export async function testar() {
  const r = await asaas<{ totalCount?: number }>('/customers?limit=1')
  return { ok: true, detalhe: `Conectado ao Asaas (${BASE().includes('sandbox') ? 'sandbox' : 'produção'}).`, clientes: r.totalCount }
}
