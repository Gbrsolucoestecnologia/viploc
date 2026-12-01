import { enviarBlobDocumento } from './arquivos'
import { brl, cpf, data, placa, telefone } from './formato'
import { baixarPdf, cabecalhoPdf, novoPdf, rodapePdf, textoPdf } from './pdf'
import { supabase } from './supabase'
import { FORMA_PAGAMENTO, MODALIDADE, PERIODICIDADE } from './tipos'
import { configuracoes, preencher } from './whatsapp'

export type DadosContrato = {
  id: string; numero: string; modalidade: string; caucao: number; valor_periodo: number; periodicidade: string; num_periodos: number
  data_inicio: string; primeiro_vencimento: string; valor_residual: number; km_semana_limite: number | null; multa_percentual: number; juros_dia_percentual: number
  cliente: { nome: string; cpf: string; rg: string; telefone: string; email: string; endereco: string; numero: string; bairro: string; cidade: string; uf: string; cnh_numero: string; cnh_categoria: string; cnh_validade: string | null }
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
    ...extra,
  }
}

async function montarPdf(tipoModelo: string, vars: Record<string, string>, titulo: string) {
  const { data: modelo, error } = await supabase.from('modelos_documento').select('titulo,conteudo').eq('tipo', tipoModelo).single()
  if (error) throw error
  const doc = await novoPdf()
  const y = await cabecalhoPdf(doc, titulo || modelo.titulo, vars['contrato.numero'])
  textoPdf(doc, preencher(modelo.conteudo, vars), y + 2)
  rodapePdf(doc, `${vars['empresa.razao_social']} · ${titulo || modelo.titulo}`)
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
