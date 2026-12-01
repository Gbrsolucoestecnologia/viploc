// Teste de ponta a ponta da Fase 3 (integrações) contra o simulador de provedores.
// Pré-requisitos:
//   1. node tests/mock-provedores.mjs                     (simulador na porta 54399)
//   2. npx supabase functions serve --env-file <arquivo>  (segredos apontando para o simulador; veja o README)
//   3. eval "$(npx supabase status -o env)"
// Uso: node supabase/tests/fase3.test.mjs
import { createClient } from '@supabase/supabase-js'
import crypto from 'node:crypto'

const URL = process.env.API_URL ?? 'http://127.0.0.1:54321'
const ANON = process.env.ANON_KEY
const SERVICE = process.env.SERVICE_ROLE_KEY
const MOCK = process.env.MOCK_URL ?? 'http://127.0.0.1:54399'
const FN = `${URL}/functions/v1/integracoes`
const CRON = process.env.CRON_SECRET_TESTE ?? 'segredo-teste-123'
if (!ANON || !SERVICE) throw new Error('Defina ANON_KEY e SERVICE_ROLE_KEY (rode: eval "$(npx supabase status -o env)")')

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(URL, SERVICE, opts)
let falhas = 0
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++ }
const entrar = async (email) => {
  const c = createClient(URL, ANON, opts)
  const { data, error } = await c.auth.signInWithPassword({ email, password: 'Teste12345' })
  if (error) throw error
  return { c, token: data.session.access_token }
}
const chamar = async (rota, corpo = {}, { token, headers = {}, metodo = 'POST' } = {}) => {
  const r = await fetch(`${FN}/${rota}`, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }, body: metodo === 'GET' ? undefined : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) })
  const t = await r.text()
  let d
  try { d = JSON.parse(t) } catch { d = t }
  return { status: r.status, d }
}
const mock = async (c, corpo) => (await fetch(`${MOCK}${c}`, { method: corpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined })).json()
const r = (x) => { if (x.error) throw x.error; return x.data }

function cpf() {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))
  for (const n of [9, 10]) { const s = d.reduce((t, x, i) => t + x * (n + 1 - i), 0); d.push(s % 11 < 2 ? 0 : 11 - (s % 11)) }
  return d.join('')
}
const L = () => String.fromCharCode(65 + Math.floor(Math.random() * 26))
const placa = () => `${L()}${L()}${L()}${Math.floor(Math.random() * 10)}${L()}${String(Math.floor(Math.random() * 100)).padStart(2, '0')}`
const hoje = new Date(Date.now() - 3 * 3600_000)
const dia = (n) => new Date(hoje.getTime() + n * 86400_000).toISOString().slice(0, 10)

const ger = await entrar('gerente@viploc.test')
const atd = await entrar('atendimento@viploc.test')
const mec = await entrar('mecanico@viploc.test')
const adm = await entrar('admin@viploc.test')
const g = ger.c
await mock('/__mock/limpar', {})
const integracoesOriginais = r(await admin.from('configuracoes').select('integracoes').eq('id', 1).single()).integracoes

// Fixtures: cliente, moto com rastreador e contrato ativo (parcelas semanais a partir de amanhã).
const imei = `86${Date.now().toString().slice(-13)}`
const cli = r(await g.from('clientes').insert({ nome: 'Carla Integração Teste', cpf: cpf(), telefone: '85988881234', email: 'carla@teste.com', cnh_categoria: 'A', cnh_validade: '2031-01-01' }).select().single())
const moto = r(await g.from('motos').insert({ placa: placa(), marca: 'Honda', modelo: 'CG 160 Fan', km_atual: 1000, rastreador_id: imei }).select().single())
const ct = r(await g.rpc('contrato_criar', { p: { cliente_id: cli.id, moto_id: moto.id, modalidade: 'locacao_semanal', caucao: 0, valor_periodo: 300, periodicidade: 'semanal', num_periodos: 4, data_inicio: dia(-1), primeiro_vencimento: dia(1) } }))
r(await g.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'enviar_aprovacao' }))
r(await g.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'aprovar' }))
const pdfMin = new Blob(['%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\ntrailer<< /Root 1 0 R >>\n%%EOF\n'], { type: 'application/pdf' })
r(await g.storage.from('documentos').upload(`contratos/${ct}/v1.pdf`, pdfMin, { contentType: 'application/pdf' }))
const versao = r(await g.rpc('contrato_registrar_versao', { p_id: ct, p_arquivo: `contratos/${ct}/v1.pdf` }))

console.log('\n— Assinatura digital (ZapSign)')
let x = await chamar('assinatura/enviar', { versao_id: versao }, { token: mec.token })
ok(x.status === 403, `mecânico não envia para assinatura (${x.status})`)
x = await chamar('assinatura/enviar', { versao_id: versao }, { token: ger.token })
ok(x.status === 200 && x.d.links?.[0]?.url?.includes('zapsign'), `contrato enviado para assinatura: ${x.d.links?.[0]?.url ?? JSON.stringify(x.d)}`)
const reqZap = (await mock('/__mock/requisicoes')).find((q) => q.caminho === '/zapsign/docs/')
ok(reqZap?.corpo?.signers?.[0]?.phone_number === '85988881234' && reqZap.corpo.external_id === versao, 'PDF e dados do cliente enviados à ZapSign')
let v = r(await g.from('contrato_versoes').select('*').eq('id', versao).single())
ok(v.assinatura_status === 'enviado' && v.assinatura_externo_id, 'versão marcada como enviada')
x = await chamar('webhook/zapsign?token=errado', { token: v.assinatura_externo_id, status: 'signed' })
ok(x.status === 401, 'webhook da ZapSign com token errado é recusado')
x = await chamar('webhook/zapsign?token=webhook-zapsign-teste', { event_type: 'doc_signed', token: v.assinatura_externo_id, status: 'signed' })
ok(x.status === 200 && x.d.ok, `webhook de documento assinado (${JSON.stringify(x.d)})`)
v = r(await g.from('contrato_versoes').select('*').eq('id', versao).single())
ok(v.assinado && v.arquivo_assinado_path?.includes('assinado-digital'), 'versão assinada com o PDF devolvido pela ZapSign')
const baixado = await g.storage.from('documentos').download(v.arquivo_assinado_path)
ok(!baixado.error && (await baixado.data.text()).startsWith('%PDF'), 'PDF assinado guardado no Storage')
x = await chamar('webhook/zapsign?token=webhook-zapsign-teste', { event_type: 'doc_signed', token: v.assinatura_externo_id, status: 'signed' })
ok(x.d.repetido === true, 'webhook repetido não duplica')

// Ativa o contrato (vistoria) para gerar as parcelas
const vi = r(await g.from('vistorias').insert({ contrato_id: ct, moto_id: moto.id, tipo: 'entrega', km: 1000, assinatura_path: 'x.png' }).select().single())
for (const posicao of ['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel'])
  r(await g.from('vistoria_fotos').insert({ vistoria_id: vi.id, posicao, arquivo_path: `vistorias/${vi.id}/${posicao}.webp` }))
r(await g.rpc('vistoria_concluir', { p_id: vi.id }))
r(await g.rpc('contrato_ativar', { p_id: ct }))
const parcelas = r(await g.from('cobrancas').select('*').eq('contrato_id', ct).order('vencimento'))

console.log('\n— Pix e boleto (Asaas)')
x = await chamar('pagamentos/gerar', { cobranca_id: parcelas[0].id }, { token: mec.token })
ok(x.status === 403, 'mecânico não gera cobrança')
x = await chamar('pagamentos/gerar', { cobranca_id: parcelas[0].id }, { token: atd.token })
ok(x.status === 200 && x.d.pix_copia_cola?.startsWith('000201') && x.d.pix_qrcode?.startsWith('data:image/png') && x.d.linha_digitavel, 'atendimento gera Pix (QR + copia e cola) e boleto')
const ext1 = x.d.externo_id
const x2 = await chamar('pagamentos/gerar', { cobranca_id: parcelas[0].id }, { token: atd.token })
ok(x2.d.externo_id === ext1, 'gerar de novo devolve a mesma cobrança (sem duplicar)')
const reqPg = (await mock('/__mock/requisicoes')).filter((q) => q.caminho === '/asaas/v3/payments' && q.metodo === 'POST')
ok(reqPg.length === 1 && reqPg[0].corpo.value === 300 && reqPg[0].corpo.externalReference === parcelas[0].id, 'cobrança enviada ao Asaas com valor e referência')
const cliG = r(await g.from('clientes').select('gateway_cliente_id').eq('id', cli.id).single())
ok(cliG.gateway_cliente_id?.startsWith('cus_'), 'cliente cadastrado no Asaas e guardado')
x = await chamar('webhook/asaas', { event: 'PAYMENT_RECEIVED', payment: { id: ext1, status: 'RECEIVED', value: 300, billingType: 'PIX', paymentDate: dia(0) } }, { headers: { 'asaas-access-token': 'errado' } })
ok(x.status === 401, 'webhook do Asaas com token errado é recusado')
x = await chamar('webhook/asaas', { event: 'PAYMENT_RECEIVED', payment: { id: ext1, status: 'RECEIVED', value: 300, billingType: 'PIX', paymentDate: dia(0) } }, { headers: { 'asaas-access-token': 'webhook-asaas-teste' } })
ok(x.status === 200 && x.d.ok, 'webhook de pagamento recebido')
let c0 = r(await g.from('cobrancas').select('status,valor_pago').eq('id', parcelas[0].id).single())
ok(c0.status === 'paga' && Number(c0.valor_pago) === 300, 'parcela baixada automaticamente')
const pg = r(await g.from('pagamentos').select('forma,gateway_id,recibo_numero').eq('cobranca_id', parcelas[0].id))
ok(pg.length === 1 && pg[0].forma === 'pix' && pg[0].gateway_id === ext1, `pagamento com recibo ${pg[0]?.recibo_numero} (Pix)`)
x = await chamar('webhook/asaas', { event: 'PAYMENT_CONFIRMED', payment: { id: ext1, status: 'CONFIRMED', value: 300, billingType: 'PIX' } }, { headers: { 'asaas-access-token': 'webhook-asaas-teste' } })
ok(x.d.repetido === true && r(await g.from('pagamentos').select('id').eq('cobranca_id', parcelas[0].id)).length === 1, 'webhook repetido não paga duas vezes')

// Rotina: gera para as próximas parcelas, baixa pagamento perdido e cancela a de parcela paga no balcão
await admin.from('configuracoes').update({ integracoes: { ...(r(await admin.from('configuracoes').select('integracoes').eq('id', 1).single())).integracoes, pagamentos: { ativo: true, forma: 'UNDEFINED', gerar_dias_antes: 20 } } }).eq('id', 1)
x = await chamar('cron/pagamentos', {}, { headers: { 'x-cron-secret': CRON } })
ok(x.status === 200 && x.d.gerados >= 2, `rotina gerou Pix das próximas parcelas (${JSON.stringify(x.d)})`)
const abertos = r(await g.from('cobranca_gateway').select('*').in('cobranca_id', [parcelas[1].id, parcelas[2].id]).eq('status', 'pendente'))
await mock(`/__mock/pagar/${abertos.find((a) => a.cobranca_id === parcelas[1].id).externo_id}`, { data: dia(0) })
r(await atd.c.rpc('registrar_pagamento', { p_cobranca: parcelas[2].id, p_valor: 300, p_forma: 'dinheiro' }))
x = await chamar('cron/pagamentos', {}, { headers: { 'x-cron-secret': CRON } })
ok(x.d.baixados === 1 && x.d.cancelados === 1, `rotina: pagamento perdido baixado e Pix da parcela paga no balcão cancelado (${JSON.stringify(x.d)})`)
const del = (await mock('/__mock/requisicoes')).filter((q) => q.metodo === 'DELETE')
ok(del.length === 1, 'cancelamento enviado ao Asaas')
ok(r(await g.from('cobrancas').select('status').eq('id', parcelas[1].id).single()).status === 'paga', 'parcela 2 paga pela conferência')

const avulsa = r(await g.rpc('cobranca_avulsa', { p: { contrato_id: ct, cliente_id: cli.id, descricao: 'Avulsa concorrência', valor: 40, vencimento: dia(3) } }))
await mock('/__mock/limpar', {})
const [ca, cb] = await Promise.all([chamar('pagamentos/gerar', { cobranca_id: avulsa }, { token: atd.token }), chamar('pagamentos/gerar', { cobranca_id: avulsa }, { token: ger.token })])
const criados = (await mock('/__mock/requisicoes')).filter((q) => q.caminho === '/asaas/v3/payments' && q.metodo === 'POST').length
const apagados = (await mock('/__mock/requisicoes')).filter((q) => q.metodo === 'DELETE').length
ok(ca.status === 200 && cb.status === 200 && ca.d.externo_id === cb.d.externo_id && criados - apagados === 1, `dois cliques ao mesmo tempo: uma cobrança só (criadas ${criados}, canceladas ${apagados})`)

console.log('\n— WhatsApp API oficial')
x = await chamar('whatsapp/enviar', { cobranca_id: parcelas[3].id }, { token: atd.token })
ok(x.status === 200 && x.d.enviada, `mensagem enviada pelo painel (${JSON.stringify(x.d)})`)
const reqW = (await mock('/__mock/requisicoes')).filter((q) => q.caminho.endsWith('/messages'))
const params = reqW.at(-1)?.corpo?.template?.components?.[0]?.parameters?.map((p) => p.text) ?? []
ok(reqW.at(-1)?.corpo?.template?.name === 'lembrete_vencimento' && params[0] === 'Carla' && params[2].includes('300') && params[4].includes('asaas'), `modelo "lembrete_vencimento" com nome, valor e link de pagamento: ${params.join(' | ').slice(0, 120)}…`)
let msgs = r(await g.from('whatsapp_mensagens').select('*').eq('cobranca_id', parcelas[3].id))
ok(msgs.length === 1 && msgs[0].status === 'enviada' && msgs[0].externo_id, 'mensagem registrada')
const corpoW = JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: msgs[0].externo_id, status: 'read' }] } }] }] })
x = await chamar('webhook/whatsapp', corpoW, { headers: { 'x-hub-signature-256': 'sha256=000' } })
ok(x.status === 401, 'webhook da Meta com assinatura inválida é recusado')
x = await chamar('webhook/whatsapp', corpoW, { headers: { 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 'app-secret-teste').update(corpoW).digest('hex') } })
ok(x.status === 200 && x.d.atualizadas === 1, 'webhook assinado atualiza o status')
ok(r(await g.from('whatsapp_mensagens').select('status').eq('id', msgs[0].id).single()).status === 'lida', 'mensagem marcada como lida')
x = await chamar('webhook/whatsapp?hub.mode=subscribe&hub.verify_token=verifica-teste&hub.challenge=777', {}, { metodo: 'GET' })
ok(x.d === 777, 'verificação do webhook da Meta')
await admin.from('configuracoes').update({ integracoes: { ...(r(await admin.from('configuracoes').select('integracoes').eq('id', 1).single())).integracoes, whatsapp: { ativo: true, idioma: 'pt_BR', dias_antes: 1, dias_depois: [1, 3, 7], modelos: { lembrete: 'lembrete_vencimento', hoje: 'vencimento_hoje', vencida: 'cobranca_vencida' } } } }).eq('id', 1)
// Parcela com vencimento amanhã continua aberta? (a 1ª foi paga) — cria uma avulsa para amanhã
r(await g.rpc('cobranca_avulsa', { p: { contrato_id: ct, cliente_id: cli.id, descricao: 'Multa repassada teste', valor: 50, vencimento: dia(1) } }))
x = await chamar('cron/whatsapp', {}, { headers: { 'x-cron-secret': CRON } })
ok(x.status === 200 && x.d.enviadas >= 1, `rotina diária mandou lembretes (${JSON.stringify(x.d)})`)
x = await chamar('cron/whatsapp', {}, { headers: { 'x-cron-secret': CRON } })
ok(x.d.enviadas === 0 && x.d.repetidas >= 1, 'rodar de novo no mesmo dia não repete mensagens')

console.log('\n— Rastreador (Traccar)')
await mock('/__mock/traccar', { dispositivos: [{ id: 7, uniqueId: imei, name: moto.placa, status: 'online', lastUpdate: new Date().toISOString() }],
  posicoes: [{ deviceId: 7, latitude: -3.7319, longitude: -38.5267, speed: 20, fixTime: new Date().toISOString(), attributes: { odometer: 52_300_000, ignition: true, motion: true } }] })
x = await chamar('traccar/sincronizar', {}, { token: mec.token })
ok(x.status === 200 && x.d.atualizadas >= 1, `sincronização manual (${JSON.stringify(x.d).slice(0, 80)})`)
let rast = r(await g.from('moto_rastreio').select('*').eq('moto_id', moto.id).single())
ok(Number(rast.velocidade_kmh) === 37 && rast.online, `posição gravada: ${rast.latitude}, ${rast.longitude} a ${rast.velocidade_kmh} km/h`)
ok(r(await g.from('motos').select('km_atual').eq('id', moto.id).single()).km_atual === 1000, '1ª leitura só calibra (km da moto mantido)')
await admin.from('configuracoes').update({ integracoes: { ...(r(await admin.from('configuracoes').select('integracoes').eq('id', 1).single())).integracoes, traccar: { ativo: true, km_origem: 'odometro', parada_horas: 48, area_lat: -3.7319, area_lon: -38.5267, area_raio_km: 30 } } }).eq('id', 1)
await mock('/__mock/traccar', { dispositivos: [{ id: 7, uniqueId: imei, name: moto.placa, status: 'online' }],
  posicoes: [{ deviceId: 7, latitude: -3.2, longitude: -39.1, speed: 0, fixTime: new Date().toISOString(), attributes: { odometer: 52_550_000 } }] })
x = await chamar('cron/traccar', {}, { headers: { 'x-cron-secret': CRON } })
ok(x.status === 200, 'rotina do rastreador')
const kmNovo = r(await g.from('motos').select('km_atual').eq('id', moto.id).single()).km_atual
ok(kmNovo === 1250, `km atualizado pelo rastreador: ${kmNovo} (+250)`)
const kmHist = r(await g.from('moto_km').select('origem').eq('moto_id', moto.id).order('criado_em', { ascending: false }).limit(1))
ok(kmHist[0]?.origem === 'rastreador', 'histórico de km com origem "rastreador"')
const fora = r(await admin.from('notificacoes').select('mensagem').eq('tipo', 'fora_area').like('mensagem', `${moto.placa}%`))
ok(fora.length === 1, `alerta de moto fora da área: ${fora[0]?.mensagem}`)

console.log('\n— Relatório mensal (PDF por e-mail)')
const mes = dia(0).slice(0, 7)
x = await chamar('relatorio/gerar', { mes, enviar: true }, { token: atd.token })
ok(x.status === 200 && x.d.envio === 'enviado' && x.d.destinatarios >= 1, `PDF de ${mes} gerado e enviado (${JSON.stringify(x.d)})`)
const email = (await mock('/__mock/requisicoes')).filter((q) => q.caminho === '/resend/emails').at(-1)
const anexo = Buffer.from(email?.corpo?.attachments?.[0]?.content ?? '', 'base64')
ok(anexo.subarray(0, 5).toString() === '%PDF-' && anexo.toString('latin1').includes('Relat\xF3rio mensal') && anexo.length > 2000, `anexo PDF válido (${anexo.length} bytes, com acentos)`)
ok(['DRE simplificada', 'Contratos e clientes', 'Frota e manuten', 'Inadimpl'].every((t) => anexo.toString('latin1').toUpperCase().includes(t.toUpperCase())), 'PDF com DRE, contratos, frota e inadimplência')
const rm = r(await g.from('relatorios_mensais').select('*').eq('mes', mes).single())
ok(rm.arquivo_path === `relatorios/${mes}.pdf` && rm.enviado_para.length >= 1, 'relatório guardado e registrado')
const arq = await g.storage.from('documentos').download(rm.arquivo_path)
ok(!arq.error, 'PDF disponível no Storage para baixar em Relatórios')
x = await chamar('relatorio/gerar', { mes }, { token: mec.token })
ok(x.status === 403, 'mecânico não gera relatório mensal')

console.log('\n— Status, teste de conexão e agendamento pelo banco')
x = await chamar('status', {}, { token: ger.token })
ok(x.status === 200 && x.d.segredos.pagamentos.ASAAS_API_KEY === true && x.d.segredos.traccar['TRACCAR_TOKEN|TRACCAR_USUARIO+TRACCAR_SENHA'] === true, 'status mostra quais segredos existem (sem expor valores)')
ok(!JSON.stringify(x.d).includes('chave-asaas-teste'), 'nenhum valor de segredo na resposta')
for (const i of ['pagamentos', 'whatsapp', 'assinatura', 'traccar']) {
  const t = await chamar('testar', { integracao: i }, { token: adm.token })
  ok(t.status === 200 && t.d.ok, `testar ${i}: ${t.d.detalhe ?? t.d.erro}`)
}
x = await chamar('testar', { integracao: 'pagamentos' }, { token: atd.token })
ok(x.status === 403, 'atendimento não testa integrações')
x = await chamar('testar', { integracao: 'pagamentos' }, { token: ger.token })
ok(x.status === 403, 'gerente (configurações só leitura) não testa integrações')
const logs = r(await g.from('integracao_log').select('integracao').limit(50))
ok(logs.length > 0, 'registro das integrações visível para a gerência')
x = await chamar('cron/pagamentos', {}, { headers: { 'x-cron-secret': 'errado' } })
ok(x.status === 403, 'rotina com senha errada é recusada')

await admin.from('configuracoes').update({ integracoes: integracoesOriginais }).eq('id', 1)
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
