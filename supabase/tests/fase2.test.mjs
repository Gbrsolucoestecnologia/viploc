// Teste de ponta a ponta da Fase 2 (Supabase local): revisões/OS, multas,
// garantias, patrimônio, ações do contrato, relatórios, rotina e resumo.
// Uso: node supabase/tests/fase2.test.mjs  (depois de eval "$(npx supabase status -o env)")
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

// Dados únicos por rodada
function cpfValido() {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))
  for (const n of [9, 10]) {
    const s = d.reduce((t, x, i) => t + x * (n + 1 - i), 0)
    d.push(s % 11 < 2 ? 0 : 11 - (s % 11))
  }
  return d.join('')
}
const letras = () => Array.from({ length: 3 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join('')
const placa = () => `${letras()}${Math.floor(Math.random() * 10)}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String(Math.floor(Math.random() * 100)).padStart(2, '0')}`
const hoje = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Fortaleza' }))
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dias = (n) => {
  const d = new Date(hoje)
  d.setDate(d.getDate() + n)
  return iso(d)
}

async function novaMoto(km = 1000, extra = {}) {
  const { data, error } = await gerente.from('motos').insert({ placa: placa(), marca: 'Honda', modelo: 'CG 160 Fan', km_atual: km, finalidade: 'locacao_compra', ...extra }).select().single()
  if (error) throw error
  return data
}
async function novoCliente(nome) {
  const { data, error } = await atend.from('clientes').insert({ nome, cpf: cpfValido(), telefone: '85988887777', cnh_categoria: 'A', cnh_validade: '2031-01-01' }).select().single()
  if (error) throw error
  return data
}
// Contrato ativo completo (gerente faz todas as etapas)
async function contratoAtivo(cli, moto, extra = {}) {
  const r = (x) => { if (x.error) throw x.error; return x.data }
  const id = r(await gerente.rpc('contrato_criar', { p: { cliente_id: cli.id, moto_id: moto.id, modalidade: 'locacao_semanal', caucao: 0, valor_periodo: 300, periodicidade: 'semanal', num_periodos: 8, data_inicio: dias(-1), primeiro_vencimento: dias(6), ...extra } }))
  r(await gerente.rpc('contrato_mudar_status', { p_id: id, p_acao: 'enviar_aprovacao' }))
  r(await gerente.rpc('contrato_mudar_status', { p_id: id, p_acao: 'aprovar' }))
  const v = r(await gerente.rpc('contrato_registrar_versao', { p_id: id, p_arquivo: `contratos/${id}/v.pdf` }))
  r(await gerente.rpc('contrato_marcar_assinado', { p_versao: v, p_arquivo_assinado: `contratos/${id}/a.pdf` }))
  const vi = r(await gerente.from('vistorias').insert({ contrato_id: id, moto_id: moto.id, tipo: 'entrega', km: moto.km_atual, assinatura_path: 'x.png' }).select().single())
  for (const posicao of ['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel'])
    r(await gerente.from('vistoria_fotos').insert({ vistoria_id: vi.id, posicao, arquivo_path: `vistorias/${vi.id}/${posicao}.webp` }))
  r(await gerente.rpc('vistoria_concluir', { p_id: vi.id }))
  r(await gerente.rpc('contrato_ativar', { p_id: id }))
  return id
}
const statusMoto = async (id) => (await gerente.from('motos').select('status,status_anterior,km_atual').eq('id', id).single()).data

// ---------------------------------------------------------------------
console.log('\n— Km e plano de manutenção')
const planos = (await gerente.from('planos_manutencao').select('*').eq('ativo', true)).data ?? []
const oleo = planos.find((p) => p.item === 'Troca de óleo')
ok(planos.length >= 5 && oleo?.intervalo_km === 1500, `planos de exemplo cadastrados (${planos.length})`)
const m1 = await novaMoto(1000)
await semErro(mec.rpc('registrar_km', { p_moto: m1.id, p_km: 1200 }), 'mecânico atualiza o km')
await espera(mec.rpc('registrar_km', { p_moto: m1.id, p_km: 900 }), 'menor', 'km não pode diminuir')
const kms = (await mec.from('moto_km').select('km,origem').eq('moto_id', m1.id).order('criado_em')).data ?? []
ok(kms.length === 2 && kms[0].origem === 'cadastro' && kms[1].km === 1200, `histórico de km: ${kms.map((k) => `${k.km}/${k.origem}`).join(', ')}`)
const prevOleo = async () => ((await mec.rpc('manutencao_previsao', { p_moto: m1.id })).data ?? []).find((p) => p.plano_id === oleo.id)
let po = await prevOleo()
ok(po?.proximo_km === 2500 && po?.situacao === 'ok', `próxima troca de óleo em ${po?.proximo_km} km (${po?.situacao})`)
await mec.rpc('registrar_km', { p_moto: m1.id, p_km: 2300 })
po = await prevOleo()
ok(po?.situacao === 'proxima' && po?.km_restante === 200, `faltando 200 km: ${po?.situacao}`)
await mec.rpc('registrar_km', { p_moto: m1.id, p_km: 2600 })
po = await prevOleo()
ok(po?.situacao === 'vencida', `passou do km: ${po?.situacao}`)
await semErro(atend.rpc('manutencao_previsao', {}), 'atendimento vê a previsão (frota)')

// ---------------------------------------------------------------------
console.log('\n— Ordem de serviço (custo da empresa)')
await espera(atend.rpc('os_criar', { p: { moto_id: m1.id, tipo: 'preventiva' } }), 'permissão', 'atendimento não abre OS')
const os1 = await semErro(mec.rpc('os_criar', { p: { moto_id: m1.id, tipo: 'preventiva', km: 2600, oficina: 'Oficina Centro', planos: [oleo.id] } }), 'mecânico abre OS preventiva')
const { data: os1row } = await mec.from('ordens_servico').select('*').eq('id', os1).single()
ok(/^OS-\d{4}-\d{4}$/.test(os1row?.numero ?? ''), `numeração da OS: ${os1row?.numero}`)
let sm = await statusMoto(m1.id)
ok(sm.status === 'manutencao' && sm.status_anterior === 'disponivel', `moto em manutenção (antes: ${sm.status_anterior})`)
const itensPlano = (await mec.from('os_itens').select('*').eq('os_id', os1)).data ?? []
ok(itensPlano.length === 1 && itensPlano[0].plano_id === oleo.id, 'item do plano entrou na OS')
await semErro(mec.from('os_itens').insert({ os_id: os1, tipo: 'peca', descricao: 'Óleo 10W30 1L', quantidade: 2, valor_unitario: 35 }), 'peça lançada')
await semErro(mec.from('os_itens').update({ valor_unitario: 20 }).eq('id', itensPlano[0].id), 'valor do serviço do plano')
await espera(mec.from('ordens_servico').update({ status: 'concluida' }).eq('id', os1), 'ações da OS', 'status não muda direto na tabela')
const fim1 = await semErro(mec.rpc('os_concluir', { p_id: os1, p: { mao_obra: 50, km_saida: 2605, servicos: 'Troca de óleo e filtro' } }), 'OS concluída')
ok(Number(fim1?.total) === 140, `total da OS: ${fim1?.total} (70 peças + 20 serviço + 50 mão de obra)`)
sm = await statusMoto(m1.id)
ok(sm.status === 'disponivel' && sm.km_atual === 2605, `moto voltou: ${sm.status}, ${sm.km_atual} km`)
const conta = (await gerente.from('contas_pagar').select('*').eq('id', fim1.conta_pagar_id).single()).data
ok(conta && Number(conta.valor) === 140 && conta.moto_id === m1.id, 'custo lançado em contas a pagar com a moto')
po = await prevOleo()
ok(po?.ultimo_km === 2605 && po?.proximo_km === 4105 && po?.situacao === 'ok', `troca de óleo zerada: próxima em ${po?.proximo_km}`)
await espera(mec.from('os_itens').insert({ os_id: os1, descricao: 'Depois de fechada' }), '', 'OS fechada não aceita itens')

console.log('\n— OS agendada e cancelada')
const os2 = await semErro(mec.rpc('os_criar', { p: { moto_id: m1.id, tipo: 'preventiva', agendada_para: new Date(Date.now() + 86400000).toISOString() } }), 'revisão agendada')
sm = await statusMoto(m1.id)
ok(sm.status === 'disponivel', 'agendar não tira a moto de circulação')
await semErro(mec.rpc('os_iniciar', { p_id: os2, p_km: 2610 }), 'moto chegou: OS iniciada')
ok((await statusMoto(m1.id)).status === 'manutencao', 'moto em manutenção ao iniciar')
await espera(mec.rpc('os_cancelar', { p_id: os2, p_motivo: 'x' }), 'motivo', 'cancelar exige motivo')
await semErro(mec.rpc('os_cancelar', { p_id: os2, p_motivo: 'Cliente desmarcou' }), 'OS cancelada')
ok((await statusMoto(m1.id)).status === 'disponivel', 'moto volta a disponível')

// ---------------------------------------------------------------------
console.log('\n— OS de avaria do cliente (com contrato ativo)')
const cli = await novoCliente('Maria Avaria Teste')
const m2 = await novaMoto(500)
const ct = await contratoAtivo(cli, m2)
ok((await statusMoto(m2.id)).status === 'alugada', 'moto alugada')
const os3 = await semErro(gerente.rpc('os_criar', { p: { moto_id: m2.id, tipo: 'corretiva', defeito: 'Retrovisor quebrado', responsavel_custo: 'cliente' } }), 'OS corretiva aberta')
const os3row = (await gerente.from('ordens_servico').select('contrato_id').eq('id', os3).single()).data
ok(os3row?.contrato_id === ct, 'OS vinculada ao contrato ativo')
await gerente.from('os_itens').insert({ os_id: os3, tipo: 'peca', descricao: 'Retrovisor', valor_unitario: 90 })
const fim3 = await semErro(gerente.rpc('os_concluir', { p_id: os3, p: { servicos: 'Troca do retrovisor' } }), 'OS de avaria concluída')
const cobAv = (await gerente.from('cobrancas').select('*').eq('id', fim3.cobranca_id).single()).data
ok(cobAv?.tipo === 'avaria' && Number(cobAv.valor) === 90 && cobAv.contrato_id === ct, 'avaria virou cobrança no contrato')
ok(!!fim3.conta_pagar_id, 'oficina continua em contas a pagar')
ok((await statusMoto(m2.id)).status === 'alugada', 'moto volta para alugada')
const oc = (await gerente.from('cliente_ocorrencias').select('*').eq('cliente_id', cli.id).eq('tipo', 'avaria')).data ?? []
ok(oc.length === 1, 'ocorrência de avaria na ficha do cliente')

// ---------------------------------------------------------------------
console.log('\n— Multas')
const multa = await semErro(atend.rpc('multa_registrar', { p: { moto_id: m2.id, data_infracao: dias(0), descricao: 'Excesso de velocidade', valor: 195.23, auto_infracao: 'AB123' } }), 'multa registrada')
const mrow = (await atend.from('multas').select('*').eq('id', multa).single()).data
ok(mrow?.contrato_id === ct && mrow?.cliente_id === cli.id, 'multa ligada a quem estava com a moto')
await semErro(atend.rpc('multa_acao', { p_id: multa, p_acao: 'repassar' }), 'multa repassada ao cliente')
await espera(atend.rpc('multa_acao', { p_id: multa, p_acao: 'repassar' }), 'já foi', 'não repassa duas vezes')
const cobM = (await atend.from('cobrancas').select('tipo,valor').eq('contrato_id', ct).eq('tipo', 'multa')).data ?? []
ok(cobM.length === 1 && Number(cobM[0].valor) === 195.23, 'cobrança da multa no contrato')
await semErro(gerente.rpc('multa_acao', { p_id: multa, p_acao: 'conta_pagar' }), 'pagamento ao órgão em contas a pagar')
await atend.from('multas').update({ status: 'cancelada' }).eq('id', multa)
ok((await atend.from('multas').select('status').eq('id', multa).single()).data?.status === 'paga', 'status da multa não muda direto na tabela')

// ---------------------------------------------------------------------
console.log('\n— Patrimônio')
const cat = (await gerente.from('categorias_patrimonio').select('*').eq('nome', 'Capacetes').single()).data
const dataCompra = (() => { const d = new Date(hoje); d.setMonth(d.getMonth() - 18); return iso(d) })()
const cap = await semErro(gerente.from('patrimonio').insert({ categoria_id: cat.id, descricao: 'Capacete fechado preto 58', valor_compra: 1000, data_compra: dataCompra }).select().single(), 'capacete cadastrado')
ok(/^PT-\d{4}$/.test(cap?.numero ?? ''), `número de patrimônio: ${cap?.numero}`)
const vp = (await gerente.from('v_patrimonio').select('valor_atual').eq('id', cap.id).single()).data
ok(Number(vp?.valor_atual) === 500, `depreciação linear (18 de 36 meses): ${vp?.valor_atual}`)
await espera(gerente.from('patrimonio').update({ contrato_id: ct }).eq('id', cap.id), 'ações do patrimônio', 'vínculo não muda direto')
const livres = (await atend.from('patrimonio').select('id').eq('id', cap.id)).data ?? []
ok(livres.length === 1, 'atendimento vê itens disponíveis para entregar')
await semErro(atend.rpc('patrimonio_acao', { p_id: cap.id, p_acao: 'emprestar', p: { contrato_id: ct } }), 'capacete entregue ao cliente (atendimento)')
await espera(gerente.rpc('patrimonio_acao', { p_id: cap.id, p_acao: 'emprestar', p: { contrato_id: ct } }), 'já está', 'não empresta duas vezes')
const vpc = (await atend.from('v_patrimonio').select('contrato_numero,cliente_nome').eq('id', cap.id).single()).data
ok(vpc?.cliente_nome === cli.nome, `"${cap.numero} está com ${vpc?.cliente_nome} no ${vpc?.contrato_numero}"`)

// ---------------------------------------------------------------------
console.log('\n— Ações do contrato')
await espera(atend.rpc('contrato_renegociar', { p_id: ct, p: { num_parcelas: 4, valor_periodo: 350, proximo_vencimento: dias(10), motivo: 'Cliente pediu' } }), 'gerente', 'atendimento não renegocia')
const ad1 = await semErro(gerente.rpc('contrato_renegociar', { p_id: ct, p: { num_parcelas: 4, valor_periodo: 350, proximo_vencimento: dias(10), motivo: 'Cliente pediu redução do prazo' } }), 'renegociação (gerente)')
let parcelas = (await gerente.from('cobrancas').select('*').eq('contrato_id', ct).eq('tipo', 'parcela').neq('status', 'cancelada').order('numero_parcela')).data ?? []
ok(parcelas.length === 4 && parcelas.every((p) => Number(p.valor) === 350) && parcelas[0].vencimento === dias(10), `novo cronograma: ${parcelas.map((p) => `${p.descricao} ${p.vencimento}`).join(', ')}`)
let ctr = (await gerente.from('contratos').select('*').eq('id', ct).single()).data
ok(ctr.num_periodos === 4 && Number(ctr.valor_periodo) === 350, 'condições do contrato atualizadas')
const adRow = (await gerente.from('contrato_aditivos').select('*').eq('id', ad1).single()).data
ok(adRow?.numero === 1 && adRow?.tipo === 'renegociacao', `aditivo nº ${adRow?.numero}: ${adRow?.descricao}`)

await semErro(gerente.rpc('contrato_suspender', { p_id: ct, p_motivo: 'Moto em sinistro' }), 'contrato suspenso')
ctr = (await gerente.from('contratos').select('status').eq('id', ct).single()).data
ok(ctr.status === 'suspenso', 'status suspenso')
parcelas = (await gerente.from('cobrancas').select('id').eq('contrato_id', ct).eq('tipo', 'parcela').eq('status', 'pendente')).data ?? []
ok(parcelas.length === 0, 'cobranças futuras pausadas')
await semErro(atend.rpc('contrato_reativar', { p_id: ct, p_proximo_vencimento: dias(20) }), 'contrato reativado')
parcelas = (await gerente.from('cobrancas').select('*').eq('contrato_id', ct).eq('tipo', 'parcela').eq('status', 'pendente').order('vencimento')).data ?? []
ok(parcelas.length === 4 && parcelas[0].vencimento === dias(20), `parcelas retomadas a partir de ${parcelas[0]?.vencimento}`)

const m3 = await novaMoto(100)
await espera(atend.rpc('contrato_trocar_moto', { p_id: ct, p: { nova_moto_id: m1.id, motivo: 'x' } }), 'motivo', 'troca exige motivo')
await semErro(atend.rpc('contrato_trocar_moto', { p_id: ct, p: { nova_moto_id: m3.id, km_devolvida: 900, motivo: 'Moto com defeito no motor', status_antiga: 'parada' } }), 'moto trocada')
ctr = (await gerente.from('contratos').select('moto_id').eq('id', ct).single()).data
ok(ctr.moto_id === m3.id, 'contrato agora com a moto nova')
const [a2, a3] = [await statusMoto(m2.id), await statusMoto(m3.id)]
ok(a2.status === 'parada' && a2.km_atual === 900 && a3.status === 'alugada', `antiga: ${a2.status} (${a2.km_atual} km) · nova: ${a3.status}`)
const nAd = (await gerente.from('contrato_aditivos').select('numero').eq('contrato_id', ct)).data ?? []
ok(nAd.length === 4, `${nAd.length} aditivos registrados (renegociação, suspensão, reativação, troca)`)

console.log('\n— Devolução com patrimônio')
const vd = (await gerente.from('vistorias').insert({ contrato_id: ct, moto_id: m3.id, tipo: 'devolucao', km: 150, assinatura_path: 'x.png' }).select().single()).data
for (const posicao of ['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel'])
  await gerente.from('vistoria_fotos').insert({ vistoria_id: vd.id, posicao, arquivo_path: `vistorias/${vd.id}/${posicao}.webp` })
await gerente.rpc('vistoria_concluir', { p_id: vd.id })
await espera(gerente.rpc('contrato_encerrar', { p_id: ct, p_tipo: 'encerrado', p_motivo: 'Fim do contrato' }), cap.numero, 'encerrar exige conferir o patrimônio')
await semErro(atend.rpc('patrimonio_acao', { p_id: cap.id, p_acao: 'devolver', p: { estado: 'regular', observacao: 'Riscado' } }), 'capacete devolvido (regular)')
await semErro(gerente.rpc('contrato_encerrar', { p_id: ct, p_tipo: 'encerrado', p_motivo: 'Fim do contrato' }), 'contrato encerrado')
const movs = (await gerente.from('patrimonio_movimentos').select('tipo').eq('patrimonio_id', cap.id).order('criado_em')).data ?? []
ok(movs.map((m) => m.tipo).join(',') === 'cadastro,emprestimo,devolucao', `movimentações: ${movs.map((m) => m.tipo).join(', ')}`)
await espera(atend.rpc('patrimonio_acao', { p_id: cap.id, p_acao: 'baixar', p: { observacao: 'Quebrado' } }), 'gerente', 'atendimento não dá baixa')
await semErro(gerente.rpc('patrimonio_acao', { p_id: cap.id, p_acao: 'baixar', p: { observacao: 'Casco trincado' } }), 'baixa pelo gerente')
const vb = (await gerente.from('v_patrimonio').select('valor_atual,estado').eq('id', cap.id).single()).data
ok(vb.estado === 'baixado' && Number(vb.valor_atual) === 0, 'item baixado sai do valor do patrimônio')

// ---------------------------------------------------------------------
console.log('\n— Garantias')
await espera(atend.from('garantias').insert({ tipo: 'recebida', descricao: 'Bateria', prazo_dias: 90 }), '', 'atendimento não cadastra garantia')
const gar = await semErro(mec.from('garantias').insert({ tipo: 'recebida', descricao: 'Bateria Moura 5Ah', fornecedor: 'Auto Peças X', nota_fiscal: '123',
  data_inicio: dias(-70), prazo_dias: 90, prazo_km: 5000, km_inicial: 2605, moto_id: m1.id, os_id: os1 }).select().single(), 'mecânico registra garantia recebida')
let vg = (await mec.from('v_garantias').select('*').eq('id', gar.id).single()).data
ok(vg?.situacao === 'vencendo' && vg?.dias_restantes === 20 && vg?.km_limite === 7605, `situação: ${vg?.situacao}, ${vg?.dias_restantes} dias, até ${vg?.km_limite} km`)
const acio = await semErro(mec.rpc('garantia_acionar', { p_id: gar.id, p: { descricao: 'Bateria não segura carga', km: 3000 } }), 'garantia acionada')
vg = (await mec.from('v_garantias').select('status').eq('id', gar.id).single()).data
ok(vg?.status === 'acionada', 'status acionada')
await espera(mec.rpc('garantia_resultado', { p_acionamento: acio, p_status: 'resolvido', p_resultado: '' }), 'Descreva', 'resultado exige descrição')
await semErro(mec.rpc('garantia_resultado', { p_acionamento: acio, p_status: 'resolvido', p_resultado: 'Fornecedor trocou a bateria' }), 'resultado registrado')
vg = (await mec.from('v_garantias').select('status').eq('id', gar.id).single()).data
ok(vg?.status === 'ativa', 'garantia volta a ativa')
await espera(gerente.from('garantias').insert({ tipo: 'concedida', descricao: 'Motor e câmbio', prazo_dias: 90 }), 'check', 'garantia concedida exige cliente')
await semErro(gerente.from('garantias').insert({ tipo: 'concedida', descricao: 'Motor e câmbio', cobertura: ['Motor', 'Câmbio'], prazo_dias: 90, cliente_id: cli.id, moto_id: m3.id }), 'garantia concedida ao cliente')
const termo = (await mec.from('modelos_documento').select('tipo').eq('tipo', 'termo_garantia')).data ?? []
ok(termo.length === 1, 'modelo do termo de garantia disponível')

// ---------------------------------------------------------------------
console.log('\n— Relatórios')
const ini = dias(-60)
const fim = dias(0)
const fat = await semErro(atend.rpc('rel_faturamento', { p_ini: ini, p_fim: fim }), 'faturamento (atendimento)')
ok(Array.isArray(fat?.meses) && fat.meses.length >= 2, `faturamento por mês: ${fat?.meses?.length} meses`)
await espera(mec.rpc('rel_faturamento', { p_ini: ini, p_fim: fim }), 'permissão', 'mecânico não vê relatórios financeiros')
await espera(atend.rpc('rel_faturamento', { p_ini: fim, p_fim: ini }), 'Período', 'período invertido é recusado')
const inad = await semErro(atend.rpc('rel_inadimplencia', {}), 'aging de inadimplência')
ok(Array.isArray(inad), `aging: ${inad?.length} cliente(s) com saldo`)
const ocup = await semErro(gerente.rpc('rel_ocupacao', { p_ini: ini, p_fim: fim }), 'ocupação da frota')
ok(ocup?.meses?.length >= 2 && ocup.meses.every((m) => m.ocupacao >= 0 && m.ocupacao <= 100), `ocupação: ${ocup?.meses?.map((m) => `${m.mes} ${m.ocupacao}%`).join(', ')}`)
const rent = await semErro(gerente.rpc('rel_rentabilidade', { p_ini: ini, p_fim: fim }), 'rentabilidade por moto')
const r1 = rent?.find((r) => r.moto_id === m1.id)
ok(r1 && Number(r1.custos_total) === 0 && Number(r1.km_periodo) >= 1605, `moto 1: custos pagos ${r1?.custos_total}, ${r1?.km_periodo} km rodados`)
const man = await semErro(mec.rpc('rel_manutencao', { p_ini: ini, p_fim: fim }), 'custos de manutenção (mecânico)')
ok(Number(man?.total) >= 230 && man?.por_tipo?.length >= 2 && man?.por_moto?.some((x) => x.moto_id === m1.id), `manutenção: total ${man?.total}, ${man?.quantidade} OS`)
const rc = await semErro(gerente.rpc('rel_contratos', { p_ini: ini, p_fim: fim }), 'contratos')
ok(rc?.encerrados >= 1 && rc?.lista?.some((x) => x.id === ct), `contratos: ${rc?.novos} novos, ${rc?.encerrados} encerrados`)
const rcl = await semErro(gerente.rpc('rel_clientes', { p_ini: ini, p_fim: fim }), 'clientes')
ok(rcl?.novos >= 1, `clientes novos: ${rcl?.novos}`)
const rp = await semErro(gerente.rpc('rel_patrimonio'), 'patrimônio e depreciação')
ok(rp?.lista?.some((x) => x.numero === cap.numero), 'item no relatório de patrimônio')

// Pagamento e conta paga para a DRE
const cobAberta = (await gerente.from('cobrancas').select('*').eq('id', fim3.cobranca_id).single()).data
await semErro(atend.rpc('registrar_pagamento', { p_cobranca: cobAberta.id, p_valor: 90, p_forma: 'pix' }), 'cliente paga a avaria')
await semErro(gerente.rpc('pagar_conta', { p_id: fim1.conta_pagar_id, p_data: dias(0), p_valor: 140, p_forma: 'pix' }), 'oficina paga')
const dre = await semErro(atend.rpc('rel_dre', { p_ini: ini, p_fim: fim }), 'DRE simplificada')
const mesAtual = fim.slice(0, 7)
const soma = (g) => (dre?.linhas ?? []).filter((l) => l.grupo === g && l.mes === mesAtual).reduce((s, l) => s + Number(l.valor), 0)
ok(soma('receita') >= 90 && soma('despesa') >= 140, `DRE do mês: receitas ${soma('receita')}, despesas ${soma('despesa')}`)
await espera(mec.rpc('rel_dre', { p_ini: ini, p_fim: fim }), '', 'mecânico não vê a DRE')
const fluxo = await semErro(atend.rpc('fluxo_caixa', { p_dias: 90 }), 'fluxo de caixa projetado')
ok(fluxo?.semanas?.filter((s) => s.tipo === 'realizado').length === 4 && fluxo?.semanas?.filter((s) => s.tipo === 'projetado').length === 13 && fluxo?.janelas?.length === 3,
  `fluxo: ${fluxo?.semanas?.length} semanas, janelas ${fluxo?.janelas?.map((j) => j.dias).join('/')}`)
const rent2 = await semErro(gerente.rpc('rel_rentabilidade', { p_ini: ini, p_fim: fim }), 'rentabilidade depois dos pagamentos')
ok(Number(rent2?.find((r) => r.moto_id === m1.id)?.custos_total) === 140, 'custo da OS entra na rentabilidade da moto')

// ---------------------------------------------------------------------
console.log('\n— Rotina diária, resumo e dashboard')
await admin.from('motos').update({ status_desde: new Date(Date.now() - 10 * 86400000).toISOString() }).eq('id', m2.id)
await mec.rpc('registrar_km', { p_moto: m1.id, p_km: 3900 })
await semErro(admin.rpc('rotina_diaria'), 'rotina diária executada')
const notifs = (await admin.from('notificacoes').select('tipo,mensagem').in('tipo', ['revisao', 'garantia', 'parada'])).data ?? []
ok(notifs.some((n) => n.tipo === 'revisao'), 'alerta de revisão próxima')
ok(notifs.some((n) => n.tipo === 'garantia' && n.mensagem.includes('Bateria')), 'alerta de garantia vencendo')
ok(notifs.some((n) => n.tipo === 'parada' && n.mensagem.includes(m2.placa)), 'alerta de moto parada há mais de 7 dias')
const notMec = (await mec.from('notificacoes').select('modulo')).data ?? []
ok(notMec.length > 0 && notMec.every((n) => ['manutencao', 'garantias', 'frota', 'dashboard'].includes(n.modulo)), 'mecânico só vê alertas dos módulos dele')
const res = await semErro(admin.rpc('resumo_diario'), 'resumo diário (chamada do servidor)')
ok(Array.isArray(res?.revisoes) && Array.isArray(res?.motos_paradas) && 'vencidas_total' in (res ?? {}), `resumo: ${res?.revisoes?.length} revisões, ${res?.motos_paradas?.length} motos paradas`)
await semErro(gerente.rpc('resumo_diario'), 'gerente vê o resumo')
await espera(atend.rpc('resumo_diario'), 'permissão', 'atendimento não vê o resumo')
const disp = await semErro(admin.rpc('disparar_resumo_email'), 'disparo do e-mail sem segredos configurados não quebra')
ok(typeof disp === 'string', `disparo: ${disp}`)
const dMec = await semErro(mec.rpc('dashboard_resumo'), 'dashboard do mecânico')
ok(Array.isArray(dMec?.revisoes) && !('receita_recebida_mes' in dMec) && dMec.garantias_vencendo >= 1, 'mecânico vê revisões e garantias, sem financeiro')
const dGer = await semErro(gerente.rpc('dashboard_resumo'), 'dashboard do gerente')
ok(Array.isArray(dGer?.ranking) && dGer?.ocupacao_serie?.length === 6, `ranking (${dGer?.ranking?.length}) e ocupação de 6 meses`)
const busca = await semErro(mec.rpc('busca_global', { p_q: os1row.numero }), 'busca global por nº da OS')
ok(busca?.some((b) => b.tipo === 'os' && b.id === os1), 'OS encontrada na busca')
await semErro(atend.rpc('minhas_preferencias', { p_receber_resumo: false }), 'usuário desliga o e-mail diário')

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
