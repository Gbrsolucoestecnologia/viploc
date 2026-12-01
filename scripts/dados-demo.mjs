// Cria o administrador de demonstração e alguns dados de exemplo no Supabase LOCAL.
// Uso (feito automaticamente pelo iniciar-windows.bat / iniciar-mac-linux.sh):
//   node scripts/dados-demo.mjs
// Lê API_URL e SERVICE_ROLE_KEY de `npx supabase status -o env`. Pode rodar várias vezes.
import { createClient } from '@supabase/supabase-js'
import { execSync } from 'node:child_process'

const env = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split('\n').map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]),
)
const URL = env.API_URL
const SERVICE = env.SERVICE_ROLE_KEY
if (!URL || !SERVICE) throw new Error('Supabase local não está rodando (npx supabase start).')
const db = createClient(URL, SERVICE, { auth: { persistSession: false } })

const EMAIL = 'admin@viploc.local'
const SENHA = 'VipLoc2026'
const r = (x) => { if (x.error) throw x.error; return x.data }

// Administrador
const { data: lista } = await db.auth.admin.listUsers()
let admin = lista.users.find((u) => u.email === EMAIL)
if (!admin) admin = r(await db.auth.admin.createUser({ email: EMAIL, password: SENHA, email_confirm: true })).user
r(await db.from('profiles').upsert({ id: admin.id, nome: 'Administrador Demo', email: EMAIL, perfil: 'administrador', ativo: true }))

// Usa a sessão do administrador para que tudo fique registrado como em uso real.
const anon = createClient(URL, env.ANON_KEY, { auth: { persistSession: false } })
r(await anon.auth.signInWithPassword({ email: EMAIL, password: SENHA }))

const ja = r(await anon.from('motos').select('id').limit(1))
if (ja.length) {
  console.log('Dados de demonstração já existem.')
} else {
  const motos = r(await anon.from('motos').insert([
    { placa: 'VIP1A23', marca: 'Honda', modelo: 'CG 160 Start', ano_fabricacao: 2025, ano_modelo: 2026, cor: 'Vermelha', km_atual: 3200, finalidade: 'locacao_compra', valor_aquisicao: 16500, exibir_no_site: true, valor_semanal_site: 380 },
    { placa: 'VIP2B34', marca: 'Honda', modelo: 'CG 160 Start', ano_fabricacao: 2025, ano_modelo: 2026, cor: 'Preta', km_atual: 1450, finalidade: 'locacao_compra', valor_aquisicao: 16500, exibir_no_site: true, valor_semanal_site: 380 },
    { placa: 'VIP3C45', marca: 'Honda', modelo: 'Pop 110i', ano_fabricacao: 2024, ano_modelo: 2025, cor: 'Branca', km_atual: 8900, finalidade: 'locacao', valor_aquisicao: 11200 },
    { placa: 'VIP4D56', marca: 'Yamaha', modelo: 'Factor 150', ano_fabricacao: 2024, ano_modelo: 2024, cor: 'Azul', km_atual: 12300, finalidade: 'venda', valor_aquisicao: 13000, preco_venda: 15900 },
  ]).select())
  const clientes = r(await anon.from('clientes').insert([
    { nome: 'João Pereira da Silva', cpf: '52998224725', telefone: '85999990001', cnh_categoria: 'A', cnh_validade: '2030-05-10', aplicativos: ['iFood', '99'], consentimento_lgpd_em: new Date().toISOString() },
    { nome: 'Maria Oliveira Santos', cpf: '11144477735', telefone: '85999990002', cnh_categoria: 'AB', cnh_validade: '2029-08-20', aplicativos: ['Uber'], consentimento_lgpd_em: new Date().toISOString() },
  ]).select())
  const hoje = new Date(Date.now() - 3 * 3600_000)
  const dia = (n) => new Date(hoje.getTime() + n * 86400_000).toISOString().slice(0, 10)
  // Contrato ativo com histórico: começou há 3 semanas.
  const ct = r(await anon.rpc('contrato_criar', { p: { cliente_id: clientes[0].id, moto_id: motos[0].id, modalidade: 'locacao_compra', caucao: 800, valor_periodo: 380, periodicidade: 'semanal', num_periodos: 104, data_inicio: dia(-21), primeiro_vencimento: dia(-14), valor_residual: 1000 } }))
  r(await anon.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'enviar_aprovacao' }))
  r(await anon.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'aprovar' }))
  const v = r(await anon.rpc('contrato_registrar_versao', { p_id: ct, p_arquivo: `contratos/${ct}/demo.pdf` }))
  r(await anon.rpc('contrato_marcar_assinado', { p_versao: v, p_arquivo_assinado: `contratos/${ct}/demo-assinado.pdf` }))
  const vi = r(await anon.from('vistorias').insert({ contrato_id: ct, moto_id: motos[0].id, tipo: 'entrega', km: 3200, combustivel: 'cheio', assinatura_path: 'demo.png' }).select().single())
  for (const posicao of ['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel'])
    r(await anon.from('vistoria_fotos').insert({ vistoria_id: vi.id, posicao, arquivo_path: `vistorias/${vi.id}/${posicao}.webp` }))
  r(await anon.rpc('vistoria_concluir', { p_id: vi.id }))
  r(await anon.rpc('contrato_ativar', { p_id: ct }))
  // Caução e 2 parcelas pagas; a 3ª fica vencida (aparece na inadimplência).
  const cobs = r(await anon.from('cobrancas').select('*').eq('contrato_id', ct).order('vencimento').limit(3))
  for (const [c, forma] of [[cobs[0], 'pix'], [cobs[1], 'dinheiro'], [cobs[2], 'pix']])
    r(await anon.rpc('registrar_pagamento', { p_cobranca: c.id, p_valor: Number(c.valor), p_forma: forma }))
  await anon.from('leads').insert({ nome: 'Carlos (site)', telefone: '85988887777', interesse: 'alugar', mensagem: 'Quero alugar para trabalhar no iFood.' })
  await db.rpc('rotina_diaria')
  console.log('Dados de demonstração criados: 4 motos, 2 clientes, 1 contrato ativo com pagamentos.')
}
console.log(`\nPainel: http://localhost:5173/admin\nE-mail: ${EMAIL}\nSenha:  ${SENHA}\n`)
