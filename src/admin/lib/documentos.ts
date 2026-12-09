import { enviarBlobDocumento } from './arquivos'
import { brl, brlExtenso, cpf, data, numExtenso, placa, somarDias, telefone } from './formato'
import { baixarPdf, cabecalhoPdf, novoPdf, rodapePdf, textoPdf } from './pdf'
import { supabase } from './supabase'
import { FORMA_PAGAMENTO, MODALIDADE, PERIODICIDADE } from './tipos'
import { configuracoes, preencher } from './whatsapp'

export type DadosContrato = {
  id: string; numero: string; modalidade: string; caucao: number; valor_periodo: number; periodicidade: string; num_periodos: number
  data_inicio: string; primeiro_vencimento: string; valor_residual: number; km_semana_limite: number | null; multa_percentual: number; juros_dia_percentual: number
  cliente: { nome: string; cpf: string; rg: string; data_nascimento?: string | null; cep?: string; complemento?: string; telefone: string; email: string; endereco: string; numero: string; bairro: string; cidade: string; uf: string; cnh_numero: string; cnh_categoria: string; cnh_validade: string | null }
  moto: { placa: string; marca: string; modelo: string; ano_modelo: number | null; ano_fabricacao: number | null; cor: string; renavam: string; chassi: string; km_atual: number }
}

export const MODELO_DO_CONTRATO: Record<string, string> = {
  locacao_semanal: 'contrato_locacao', locacao_mensal: 'contrato_locacao', locacao_compra: 'contrato_locacao_compra', venda_parcelada: 'contrato_venda',
}

export async function variaveis(ct: DadosContrato, extra: Record<string, string> = {}) {
  const cfg = await configuracoes()
  const e = cfg?.empresa ?? {}
  const c = ct.cliente
  const m = ct.moto
  return {
    'empresa.razao_social': e.razao_social || 'VIPLOC LOCAÇÃO E VENDAS DE MOTOS LTDA', 'empresa.cnpj': e.cnpj || '[CNPJ]', 'empresa.endereco': e.endereco || '',
    'cliente.nome': c.nome, 'cliente.cpf': cpf(c.cpf), 'cliente.rg': c.rg || '—', 'cliente.telefone': telefone(c.telefone), 'cliente.email': c.email,
    'cliente.endereco': [c.endereco, c.numero, c.bairro, `${c.cidade}/${c.uf}`].filter(Boolean).join(', '),
    'cliente.cnh_numero': c.cnh_numero || '—', 'cliente.cnh_categoria': c.cnh_categoria || '—', 'cliente.cnh_validade': data(c.cnh_validade),
    'moto.placa': placa(m.placa), 'moto.marca': m.marca, 'moto.modelo': m.modelo, 'moto.ano': `${m.ano_fabricacao ?? '—'}/${m.ano_modelo ?? '—'}`, 'moto.cor': m.cor,
    'moto.renavam': m.renavam || '—', 'moto.chassi': m.chassi || '—', 'moto.km': m.km_atual.toLocaleString('pt-BR'),
    'contrato.numero': ct.numero, 'contrato.modalidade': MODALIDADE[ct.modalidade], 'contrato.valor_periodo': brl(ct.valor_periodo),
    'contrato.periodicidade': PERIODICIDADE[ct.periodicidade]?.toLowerCase(), 'contrato.num_periodos': String(ct.num_periodos),
    'contrato.data_inicio': data(ct.data_inicio), 'contrato.primeiro_vencimento': data(ct.primeiro_vencimento), 'contrato.caucao': brl(ct.caucao),
    'contrato.valor_residual': brl(ct.valor_residual), 'contrato.km_semana': ct.km_semana_limite ? `${ct.km_semana_limite} km` : 'sem limite',
    'contrato.multa': String(ct.multa_percentual).replace('.', ','), 'contrato.juros': String(ct.juros_dia_percentual).replace('.', ','),
    'data.hoje': new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: 'long', year: 'numeric' }),
    ...extrasContrato(ct, e),
    ...extra,
  }
}

const UNIDADE: Record<string, [string, string, string]> = {
  semanal: ['semana', 'semanas', 'semanais'], quinzenal: ['quinzena', 'quinzenas', 'quinzenais'], mensal: ['mês', 'meses', 'mensais'],
}
const DIAS: Record<string, number> = { semanal: 7, quinzenal: 14 }

function cnpjFmt(v: string) {
  const d = (v || '').replace(/\D/g, '')
  return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : v || '[CNPJ]'
}
function cepFmt(v?: string) {
  const d = (v || '').replace(/\D/g, '')
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : v || '—'
}
function ultimoVencimento(ct: DadosContrato) {
  if (!ct.primeiro_vencimento || !ct.num_periodos) return '—'
  const n = ct.num_periodos - 1
  if (DIAS[ct.periodicidade]) return data(somarDias(ct.primeiro_vencimento, DIAS[ct.periodicidade] * n))
  const [a, m, d] = ct.primeiro_vencimento.split('-').map(Number)
  const alvo = new Date(Date.UTC(a, m - 1 + n, 1))
  const fim = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate()
  alvo.setUTCDate(Math.min(d, fim))
  return data(alvo.toISOString().slice(0, 10))
}

// Variáveis extras do contrato padrão da VIP LOC (valores por extenso, unidades, datas).
function extrasContrato(ct: DadosContrato, e: Record<string, string>): Record<string, string> {
  const c = ct.cliente
  const [un, plural, adj] = UNIDADE[ct.periodicidade] ?? UNIDADE.semanal
  return {
    'empresa.nome_fantasia': e.nome_fantasia || 'VIPLOC', 'empresa.cnpj': cnpjFmt(e.cnpj), 'empresa.telefone': e.telefones || '—',
    'empresa.email': e.email || '—',
    'cliente.nascimento': data(c.data_nascimento), 'cliente.cep': cepFmt(c.cep),
    'cliente.endereco': [[c.endereco, c.numero].filter(Boolean).join(', '), c.complemento, c.bairro, `${c.cidade}/${c.uf}`].filter(Boolean).join(', '),
    'contrato.valor_periodo_extenso': brlExtenso(ct.valor_periodo), 'contrato.caucao_extenso': brlExtenso(ct.caucao),
    'contrato.valor_residual_extenso': brlExtenso(ct.valor_residual), 'contrato.num_periodos_extenso': numExtenso(ct.num_periodos),
    'contrato.unidade': un, 'contrato.unidades': plural, 'contrato.parcelas': adj, 'contrato.ultimo_vencimento': ultimoVencimento(ct),
  }
}

async function montarPdf(tipoModelo: string, vars: Record<string, string>, titulo: string) {
  const { data: modelo, error } = await supabase.from('modelos_documento').select('titulo,conteudo').eq('tipo', tipoModelo).single()
  if (error) throw error
  const doc = await novoPdf()
  const y = await cabecalhoPdf(doc, titulo || modelo.titulo, vars['contrato.numero'])
  textoPdf(doc, preencher(modelo.conteudo, vars), y + 2)
  const emitido = new Date().toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  rodapePdf(doc, `${titulo || modelo.titulo} ${vars['contrato.numero'] ?? ''} · ${vars['empresa.razao_social']} · emitido em ${emitido}`)
  return doc
}

// Gera o PDF do contrato, salva no Storage e registra a versão.
export async function gerarVersaoContrato(ct: DadosContrato, tipoModelo = MODELO_DO_CONTRATO[ct.modalidade], titulo = 'Contrato', extra: Record<string, string> = {}): Promise<string> {
  const vars = await variaveis(ct, extra)
  const doc = await montarPdf(tipoModelo, vars, titulo)
  const blob = doc.output('blob')
  const caminho = `contratos/${ct.id}/${tipoModelo}-${Date.now()}.pdf`
  await enviarBlobDocumento(caminho, blob, 'application/pdf')
  const { data: id, error } = await supabase.rpc('contrato_registrar_versao', { p_id: ct.id, p_arquivo: caminho, p_modelo: tipoModelo === MODELO_DO_CONTRATO[ct.modalidade] ? 'contrato' : tipoModelo })
  if (error) throw error
  return id as string
}

export type DadosRecibo = { recibo_numero: string; valor: number; data_pagamento: string; forma: string; cobranca: { descricao: string } }

export async function baixarRecibo(ct: DadosContrato, pg: DadosRecibo) {
  const vars = await variaveis(ct, {
    'pagamento.recibo': pg.recibo_numero, 'pagamento.valor': brl(pg.valor), 'pagamento.data': data(pg.data_pagamento),
    'pagamento.forma': FORMA_PAGAMENTO[pg.forma] ?? pg.forma, 'cobranca.descricao': pg.cobranca.descricao,
  })
  const doc = await montarPdf('recibo', vars, `Recibo ${pg.recibo_numero}`)
  baixarPdf(doc, `recibo-${pg.recibo_numero}`)
}

export async function baixarTermo(ct: DadosContrato, tipo: 'termo_entrega' | 'termo_devolucao' | 'termo_quitacao', titulo: string) {
  const doc = await montarPdf(tipo, await variaveis(ct), titulo)
  baixarPdf(doc, `${tipo}-${ct.numero}`)
}
