// Teste de ponta a ponta do banco (Supabase local).
// Uso: node supabase/tests/fluxo.test.mjs
// Lê URL e chaves de `supabase status -o env` (variáveis API_URL, ANON_KEY, SERVICE_ROLE_KEY).
import { createClient } from '@supabase/supabase-js'

const URL = process.env.API_URL ?? 'http://127.0.0.1:54321'
const ANON = process.env.ANON_KEY
const SERVICE = process.env.SERVICE_ROLE_KEY
if (!ANON || !SERVICE) throw new Error('Defina ANON_KEY e SERVICE_ROLE_KEY (rode: eval "$(npx supabase status -o env)")')

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(URL, SERVICE, opts)
let falhas = 0
const ok = (cond, msg) => {
  console.log(`${cond ? '✔' : '✘'} ${msg}`)
  if (!cond) falhas++
}
const espera = async (p, trecho, msg) => {
  const { error } = await p
  ok(!!error && (!trecho || error.message.includes(trecho)), `${msg}${error ? ` → "${error.message}"` : ' (não deu erro!)'}`)
}
const semErro = async (p, msg) => {
  const r = await p
  ok(!r.error, `${msg}${r.error ? ` → ${r.error.message}` : ''}`)
  return r.data
}

const SENHA = 'Teste12345'
async function usuario(email, nome, perfil) {
  const { data: lista } = await admin.auth.admin.listUsers()
  let u = lista.users.find((x) => x.email === email)
  if (!u) {
    const r = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true })
    if (r.error) throw r.error
    u = r.data.user
  }
  await admin.from('profiles').upsert({ id: u.id, nome, email, perfil, ativo: true })
  const c = createClient(URL, ANON, opts)
  const { error } = await c.auth.signInWithPassword({ email, password: SENHA })
  if (error) throw error
  return c
}

const gerente = await usuario('gerente@viploc.test', 'Gerente Teste', 'gerente')
const atend = await usuario('atendimento@viploc.test', 'Kauã Silva', 'atendimento')
const mec = await usuario('mecanico@viploc.test', 'Mecânico Teste', 'mecanico')
await usuario('admin@viploc.test', 'Admin Teste', 'administrador')
const anon = createClient(URL, ANON, opts)

const sufixo = Date.now().toString().slice(-5)
const cpfs = ['52998224725', '11144477735', '39053344705', '15350946056']
await admin.from('clientes').delete().in('cpf', cpfs) // limpeza de rodadas anteriores (só no teste)

console.log('\n— Perfis e RLS')
await espera(mec.from('clientes').insert({ nome: 'X Y', cpf: '52998224725', telefone: '85999990000' }), '', 'mecânico não cadastra cliente')
const vazio = await mec.from('clientes').select('id')
ok((vazio.data ?? []).length === 0, 'mecânico não lê clientes')
await espera(mec.from('motos').insert({ placa: `ABC1D${sufixo.slice(-2)}`, marca: 'Honda', modelo: 'CG' }), '', 'mecânico não cadastra moto')
await espera(atend.from('clientes').insert({ nome: 'CPF Errado', cpf: '12345678900', telefone: '85999990000' }), 'cpf', 'CPF inválido é recusado')
await espera(gerente.from('motos').insert({ placa: 'XX12', marca: 'Honda', modelo: 'CG' }), 'placa', 'placa inválida é recusada')
const anonCli = await anon.from('clientes').select('id')
ok((anonCli.data ?? []).length === 0, 'visitante não lê clientes')
await espera(anon.rpc('contrato_criar', { p: {} }), '', 'visitante não chama funções do painel')

console.log('\n— Cadastros')
const cli = (await semErro(atend.from('clientes').insert({
  nome: 'João da Silva', cpf: '529.982.247-25', telefone: '(85) 99999-0001', cnh_categoria: 'AB',
  cnh_validade: '2030-01-01', consentimento_lgpd_em: new Date().toISOString(),
}).select().single(), 'atendimento cadastra cliente'))
ok(cli?.cpf_mascarado === '***.982.247-**', `CPF mascarado: ${cli?.cpf_mascarado}`)
const placa1 = `QWE${sufixo.slice(0, 1)}A${sufixo.slice(-2)}`
const placa2 = `RTY${sufixo.slice(0, 1)}B${sufixo.slice(-2)}`
const moto = await semErro(gerente.from('motos').insert({ placa: placa1.toLowerCase(), marca: 'Honda', modelo: 'CG 160 Start', ano_modelo: 2026, cor: 'Preta', finalidade: 'locacao_compra' }).select().single(), 'gerente cadastra moto (placa Mercosul)')
ok(moto?.placa === placa1, `placa normalizada: ${moto?.placa}`)
const moto2 = await semErro(gerente.from('motos').insert({ placa: placa2, marca: 'Honda', modelo: 'CG 160 Start', finalidade: 'locacao' }).select().single(), 'segunda moto')

console.log('\n— Contrato: criação e aprovação')
const condicoes = {
  modalidade: 'locacao_compra', caucao: 800, valor_periodo: 380, periodicidade: 'semanal', num_periodos: 4,
  data_inicio: '2026-11-02', primeiro_vencimento: '2026-11-09', valor_residual: 1000,
}
const prev = await semErro(atend.rpc('cronograma_preview', {
  p_modalidade: 'locacao_compra', p_caucao: 800, p_valor_periodo: 380, p_periodicidade: 'semanal', p_num_periodos: 4,
  p_data_inicio: '2026-11-02', p_primeiro_vencimento: '2026-11-09',
}), 'pré-visualização do cronograma')
ok(prev?.length === 5 && prev[1].descricao === 'Parcela 1/4' && prev[4].vencimento === '2026-11-30', `cronograma: ${prev?.map((p) => p.descricao + ' ' + p.vencimento).join(', ')}`)
const ctId = await semErro(atend.rpc('contrato_criar', { p: { ...condicoes, cliente_id: cli.id, moto_id: moto.id } }), 'atendimento cria contrato')
const { data: ct } = await atend.from('contratos').select('numero,status').eq('id', ctId).single()
ok(/^CT-\d{4}-\d{4}$/.test(ct?.numero ?? ''), `número automático: ${ct?.numero}`)
await semErro(atend.rpc('contrato_mudar_status', { p_id: ctId, p_acao: 'enviar_aprovacao' }), 'enviado para aprovação')
await espera(atend.rpc('contrato_mudar_status', { p_id: ctId, p_acao: 'aprovar' }), 'gerente', 'atendimento não aprova')
await semErro(gerente.rpc('contrato_mudar_status', { p_id: ctId, p_acao: 'aprovar' }), 'gerente aprova')
let m1 = (await gerente.from('motos').select('status').eq('id', moto.id).single()).data
ok(m1?.status === 'reservada', `moto reservada após aprovação: ${m1?.status}`)

console.log('\n— Contrato: assinatura, vistoria e liberação')
await espera(atend.rpc('contrato_ativar', { p_id: ctId }), 'aguardando assinatura', 'não ativa antes de gerar o contrato')
const versaoId = await semErro(atend.rpc('contrato_registrar_versao', { p_id: ctId, p_arquivo: `contratos/${ctId}/v1.pdf` }), 'versão do contrato registrada')
await espera(atend.rpc('contrato_ativar', { p_id: ctId }), 'assinada', 'não ativa sem versão assinada')
await semErro(atend.rpc('contrato_marcar_assinado', { p_versao: versaoId, p_arquivo_assinado: `contratos/${ctId}/v1-assinado.pdf` }), 'versão marcada como assinada')
await espera(atend.rpc('contrato_ativar', { p_id: ctId }), 'vistoria', 'não ativa sem vistoria de entrega')
const vist = await semErro(atend.from('vistorias').insert({ contrato_id: ctId, moto_id: moto.id, tipo: 'entrega', km: 12, combustivel: 'cheio',
  checklist: { pneus: 'ok', freios: 'ok' }, acessorios: { capacete: true } }).select().single(), 'vistoria de entrega criada')
await espera(atend.rpc('vistoria_concluir', { p_id: vist.id }), 'Faltam fotos', 'vistoria exige as 5 fotos')
for (const posicao of ['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel'])
  await atend.from('vistoria_fotos').insert({ vistoria_id: vist.id, posicao, arquivo_path: `vistorias/${vist.id}/${posicao}.webp` })
await espera(atend.rpc('vistoria_concluir', { p_id: vist.id }), 'assinatura', 'vistoria exige assinatura')
await atend.from('vistorias').update({ assinatura_path: `vistorias/${vist.id}/assinatura.png` }).eq('id', vist.id)
await semErro(atend.rpc('vistoria_concluir', { p_id: vist.id }), 'vistoria concluída')
await semErro(atend.rpc('contrato_ativar', { p_id: ctId }), 'contrato ativado (moto liberada)')
const { data: cobs } = await atend.from('cobrancas').select('*').eq('contrato_id', ctId).order('vencimento')
ok(cobs?.length === 5, `cobranças geradas: ${cobs?.length}`)
m1 = (await gerente.from('motos').select('status').eq('id', moto.id).single()).data
ok(m1?.status === 'alugada', `moto alugada: ${m1?.status}`)
const { data: ctAtivo } = await atend.from('contratos').select('status,aprovado_por,liberado_por').eq('id', ctId).single()
ok(ctAtivo?.status === 'ativo' && !!ctAtivo.aprovado_por && !!ctAtivo.liberado_por, 'registro de quem aprovou e quem liberou')

console.log('\n— Pagamentos, multa/juros e caixa')
await admin.from('configuracoes').update({ financeiro: { multa_percentual: 2, juros_dia_percentual: 0.033, tolerancia_dias: 0, dias_para_inadimplencia: 3, chave_pix: '' } }).eq('id', 1)
await admin.from('contratos').update({ multa_percentual: 2, juros_dia_percentual: 0.033 }).eq('id', ctId)
await gerente.rpc('caixa_fechar', { p_dinheiro_contado: 0 }) // fecha caixa de rodadas anteriores
await semErro(atend.rpc('caixa_abrir', { p_saldo_inicial: 100 }), 'caixa aberto')
await espera(atend.rpc('caixa_abrir', { p_saldo_inicial: 0 }), 'Já existe', 'não abre dois caixas')
const caucao = cobs.find((c) => c.tipo === 'caucao')
await espera(mec.rpc('registrar_pagamento', { p_cobranca: caucao.id, p_valor: 800, p_forma: 'pix' }), 'permissão', 'mecânico não registra pagamento')
await semErro(atend.rpc('registrar_pagamento', { p_cobranca: caucao.id, p_valor: 800, p_forma: 'dinheiro' }), 'caução paga em dinheiro')
const p1 = cobs.find((c) => c.numero_parcela === 1)
// Parcela 1 venceu em 09/11; pagamos com atraso.
const calc = await semErro(atend.rpc('cobranca_valor_atualizado', { p_cobranca: undefined, p_id: p1.id, p_data: '2026-11-19' }), 'valor atualizado com encargos')
ok(calc?.multa === 7.6 && calc?.dias_atraso === 10 && Math.abs(calc?.juros - 1.25) < 0.01, `multa ${calc?.multa}, juros ${calc?.juros}, ${calc?.dias_atraso} dias`)
await espera(atend.rpc('registrar_pagamento', { p_cobranca: p1.id, p_valor: 9999, p_forma: 'pix', p_data: '2026-11-19' }), 'passa do total', 'não aceita valor acima do devido')
await semErro(atend.rpc('registrar_pagamento', { p_cobranca: p1.id, p_valor: 200, p_forma: 'pix', p_data: '2026-11-19' }), 'pagamento parcial')
let c1 = (await atend.from('cobrancas').select('status,valor_pago,encargos_pagos').eq('id', p1.id).single()).data
ok(c1?.status === 'parcial', `parcela 1 parcial (pago ${c1?.valor_pago}, encargos ${c1?.encargos_pagos})`)
const restante = (await atend.rpc('cobranca_valor_atualizado', { p_id: p1.id, p_data: '2026-11-19' })).data
await semErro(atend.rpc('registrar_pagamento', { p_cobranca: p1.id, p_valor: restante.total, p_forma: 'pix', p_data: '2026-11-19' }), `restante pago (${restante.total})`)
c1 = (await atend.from('cobrancas').select('status').eq('id', p1.id).single()).data
ok(c1?.status === 'paga', `parcela 1 paga: ${c1?.status}`)
const caixa = (await atend.rpc('caixa_resumo', {})).data
ok(caixa?.dinheiro_esperado === 900, `dinheiro esperado no caixa: ${caixa?.dinheiro_esperado}`)

console.log('\n— Estorno e crédito para compra')
const { data: pg2 } = await atend.from('pagamentos').select('id').eq('cobranca_id', p1.id).eq('valor', 200).single()
await espera(atend.rpc('estornar_pagamento', { p_id: pg2.id, p_motivo: '' }), 'motivo', 'estorno exige motivo')
await semErro(atend.rpc('estornar_pagamento', { p_id: pg2.id, p_motivo: 'Pix devolvido pelo banco' }), 'pagamento estornado')
c1 = (await atend.from('cobrancas').select('status,valor_pago').eq('id', p1.id).single()).data
ok(c1?.status === 'parcial', `parcela volta a parcial após estorno (pago ${c1?.valor_pago})`)
const r1 = (await atend.rpc('cobranca_valor_atualizado', { p_id: p1.id, p_data: '2026-11-19' })).data
await semErro(atend.rpc('registrar_pagamento', { p_cobranca: p1.id, p_valor: r1.total, p_forma: 'pix', p_data: '2026-11-19' }), 'parcela 1 regularizada')
for (const n of [2, 3]) {
  const c = cobs.find((x) => x.numero_parcela === n)
  const t = (await atend.rpc('cobranca_valor_atualizado', { p_id: c.id, p_data: c.vencimento })).data
  await semErro(atend.rpc('registrar_pagamento', { p_cobranca: c.id, p_valor: t.total, p_forma: 'pix', p_data: c.vencimento }), `parcela ${n} paga`)
}
let resumo = (await atend.rpc('contrato_resumo', { p_id: ctId })).data
ok(resumo?.credito_compra === 1140 && resumo?.saldo_quitacao === 1380, `crédito ${resumo?.credito_compra}, saldo para quitação ${resumo?.saldo_quitacao}`)
const c4 = cobs.find((x) => x.numero_parcela === 4)
await semErro(atend.rpc('registrar_pagamento', { p_cobranca: c4.id, p_valor: 380, p_forma: 'pix', p_data: '2026-11-30' }), 'última parcela paga')
const { data: resid } = await atend.from('cobrancas').select('*').eq('contrato_id', ctId).eq('tipo', 'residual').single()
ok(resid?.valor === 1000, 'cobrança do residual criada ao fim das parcelas')
await semErro(atend.rpc('registrar_pagamento', { p_cobranca: resid.id, p_valor: 1000, p_forma: 'pix' }), 'residual pago')
const fim = (await atend.from('contratos').select('status').eq('id', ctId).single()).data
m1 = (await gerente.from('motos').select('status').eq('id', moto.id).single()).data
ok(fim?.status === 'quitado' && m1?.status === 'vendida', `contrato ${fim?.status}, moto ${m1?.status}`)

console.log('\n— Concorrência: duas aprovações para a mesma moto')
const cli2 = (await atend.from('clientes').insert({ nome: 'Maria Souza', cpf: '11144477735', telefone: '85988887777', cnh_categoria: 'A' }).select().single()).data
const cli3 = (await atend.from('clientes').insert({ nome: 'Pedro Lima', cpf: '39053344705', telefone: '85977776666', cnh_categoria: 'A' }).select().single()).data
const base2 = { ...condicoes, modalidade: 'locacao_semanal', caucao: 0, valor_residual: 0, moto_id: moto2.id }
const a = (await atend.rpc('contrato_criar', { p: { ...base2, cliente_id: cli2.id } })).data
const b = (await atend.rpc('contrato_criar', { p: { ...base2, cliente_id: cli3.id } })).data
await atend.rpc('contrato_mudar_status', { p_id: a, p_acao: 'enviar_aprovacao' })
await atend.rpc('contrato_mudar_status', { p_id: b, p_acao: 'enviar_aprovacao' })
const gerente2 = await usuario('gerente@viploc.test', 'Gerente Teste', 'gerente')
const [ra, rb] = await Promise.all([
  gerente.rpc('contrato_mudar_status', { p_id: a, p_acao: 'aprovar' }),
  gerente2.rpc('contrato_mudar_status', { p_id: b, p_acao: 'aprovar' }),
])
ok([ra, rb].filter((r) => !r.error).length === 1, `só uma aprovação passa (${[ra, rb].map((r) => r.error?.message ?? 'ok').join(' | ')})`)

console.log('\n— Bloqueio e inadimplência')
await espera(atend.from('clientes').update({ status: 'bloqueado', motivo_bloqueio: 'Teste' }).eq('id', cli2.id), 'gerente', 'atendimento não bloqueia cliente')
await semErro(gerente.from('clientes').update({ status: 'bloqueado', motivo_bloqueio: 'Documento falso' }).eq('id', cli2.id), 'gerente bloqueia cliente')
const moto3 = (await gerente.from('motos').insert({ placa: `ZXC${sufixo.slice(0, 1)}C${sufixo.slice(-2)}`, marca: 'Honda', modelo: 'Bros' }).select().single()).data
await espera(atend.rpc('contrato_criar', { p: { ...base2, moto_id: moto3.id, cliente_id: cli2.id } }), 'liberação de um gerente', 'cliente bloqueado não recebe contrato pelo atendimento')
await espera(gerente.rpc('contrato_criar', { p: { ...base2, moto_id: moto3.id, cliente_id: cli2.id } }), 'justificativa', 'gerente precisa justificar a liberação')
await semErro(gerente.rpc('contrato_criar', { p: { ...base2, moto_id: moto3.id, cliente_id: cli2.id, cliente_liberado_justificativa: 'Regularizou a documentação' } }), 'gerente libera com justificativa')

console.log('\n— Rotina diária, dashboard, busca e site')
const rot = await semErro(admin.rpc('rotina_diaria'), 'rotina diária executada')
console.log('   ', JSON.stringify(rot))
const dash = await semErro(gerente.rpc('dashboard_resumo'), 'dashboard')
ok(dash && 'receita_recebida_mes' in dash, `dashboard: ocupação ${dash?.ocupacao}%, recebido no mês ${dash?.receita_recebida_mes}`)
const dashMec = (await mec.rpc('dashboard_resumo')).data
ok(dashMec && !('receita_recebida_mes' in dashMec), 'mecânico não vê números financeiros no dashboard')
const busca = await semErro(atend.rpc('busca_global', { p_q: placa1.slice(0, 4) }), 'busca global por placa')
ok((busca ?? []).some((r) => r.tipo === 'moto'), `resultados: ${(busca ?? []).map((r) => r.tipo + ':' + r.titulo).join(' | ')}`)
const buscaMec = (await mec.rpc('busca_global', { p_q: 'Silva' })).data
ok((buscaMec ?? []).every((r) => r.tipo !== 'cliente'), 'mecânico não encontra clientes na busca')
await semErro(gerente.from('motos').update({ exibir_no_site: true, valor_semanal_site: 400 }).eq('id', moto2.id), 'moto marcada para a vitrine')
const site = await semErro(anon.rpc('site_publico', { p_preview: false }), 'site público (visitante)')
ok(site?.motos?.some((m) => m.id === moto2.id) && !JSON.stringify(site).includes(placa2), 'vitrine mostra a moto sem expor a placa')
await semErro(anon.rpc('registrar_lead', { p_nome: 'Lead Site', p_telefone: '85911112222', p_email: '', p_interesse: 'alugar', p_origem: 'formulario', p_mensagem: 'Oi' }), 'lead do site registrado')
const leads = (await atend.from('leads').select('id').eq('nome', 'Lead Site')).data
ok((leads ?? []).length >= 1, 'lead aparece no painel')

console.log('\n— Storage')
const arq = new Blob(['%PDF-1.4 teste'], { type: 'application/pdf' })
await semErro(atend.storage.from('documentos').upload(`clientes/${cli.id}/teste-${sufixo}.pdf`, arq), 'atendimento envia documento de cliente')
await espera(mec.storage.from('documentos').upload(`clientes/${cli.id}/mec-${sufixo}.pdf`, arq), '', 'mecânico não envia documento de cliente')
const assinada = await atend.storage.from('documentos').createSignedUrl(`clientes/${cli.id}/teste-${sufixo}.pdf`, 60)
ok(!!assinada.data?.signedUrl, 'URL assinada para documento privado')
const anonDoc = await anon.storage.from('documentos').download(`clientes/${cli.id}/teste-${sufixo}.pdf`)
ok(!!anonDoc.error, 'visitante não baixa documento privado')

console.log('\n— Auditoria')
const hist = (await atend.from('audit_log').select('acao,descricao,usuario_nome').eq('entidade', 'contratos').eq('entidade_id', ctId)).data
ok((hist ?? []).some((h) => h.acao === 'aprovou' && h.usuario_nome === 'Gerente Teste'), `histórico do contrato com ${hist?.length} eventos`)
const del = await atend.from('pagamentos').delete().eq('contrato_id', ctId).select()
ok((del.data ?? []).length === 0, 'pagamentos não podem ser apagados')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
