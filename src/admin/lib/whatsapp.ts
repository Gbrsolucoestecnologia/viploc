import { brl, data, placa, primeiroNome } from './formato'
import { supabase } from './supabase'

type Vars = Record<string, string | number | null | undefined>

// Substitui {{variavel}} pelos valores (variáveis ausentes ficam em branco).
export function preencher(modelo: string, vars: Vars) {
  return modelo.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k: string) => String(vars[k] ?? ''))
}

export function linkWhatsApp(telefone: string, mensagem: string) {
  const d = telefone.replace(/\D/g, '')
  const numero = d.startsWith('55') ? d : `55${d}`
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`
}

let cacheConfig: { mensagens: Record<string, string>; financeiro: Record<string, unknown>; empresa: Record<string, string>; integracoes: Record<string, { ativo?: boolean }> } | null = null
export async function configuracoes() {
  if (cacheConfig) return cacheConfig
  const { data: c } = await supabase.from('configuracoes').select('mensagens,financeiro,empresa,integracoes').eq('id', 1).single()
  cacheConfig = c as typeof cacheConfig
  setTimeout(() => (cacheConfig = null), 60_000)
  return cacheConfig!
}

type Cobranca = { descricao: string; valor: number; valor_pago?: number; vencimento: string }
type Cliente = { nome: string; telefone: string }

// Cobrança em 1 clique: abre o WhatsApp do cliente com a mensagem pronta.
export async function cobrarNoWhatsApp(cli: Cliente, cob: Cobranca, contrato?: { numero: string }, moto?: { placa: string }, tipo: 'cobranca' | 'lembrete' = 'cobranca') {
  const cfg = await configuracoes()
  const vars: Vars = {
    'cliente.nome': cli.nome, 'cliente.primeiro_nome': primeiroNome(cli.nome),
    'cobranca.descricao': cob.descricao, 'cobranca.valor': brl(cob.valor - (cob.valor_pago ?? 0)), 'cobranca.vencimento': data(cob.vencimento),
    'contrato.numero': contrato?.numero ?? '', 'moto.placa': moto ? placa(moto.placa) : '',
    'empresa.chave_pix': String(cfg?.financeiro?.chave_pix || '[chave Pix]'),
  }
  const modelo = cfg?.mensagens?.[tipo] ?? 'Olá, {{cliente.primeiro_nome}}! {{cobranca.descricao}}: {{cobranca.valor}}, vencimento {{cobranca.vencimento}}.'
  window.open(linkWhatsApp(cli.telefone, preencher(modelo, vars)), '_blank', 'noopener')
}
