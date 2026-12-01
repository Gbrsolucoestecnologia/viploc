import { supabase } from './supabase'

// Chama a Edge Function "integracoes" e devolve o erro em português.
export async function integracao<T = Record<string, unknown>>(rota: string, corpo: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke(`integracoes/${rota}`, { body: corpo })
  if (error) {
    const ctx = (error as { context?: Response }).context
    let msg = ''
    try {
      const d = ctx ? await ctx.json() : null
      msg = d?.erro ?? ''
    } catch {
      // sem corpo
    }
    if (!msg && /Failed to send|fetch/i.test(error.message)) msg = 'A função "integracoes" não está publicada no Supabase (veja o README).'
    throw new Error(msg || error.message)
  }
  return data as T
}

export const URL_FUNCOES = `${String(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')}/functions/v1/integracoes`

export type CobrancaGateway = {
  id: string; cobranca_id: string; externo_id: string; status: string; valor: number; vencimento: string
  pix_copia_cola: string | null; pix_qrcode: string | null; boleto_url: string | null; linha_digitavel: string | null; link_pagamento: string | null
}
