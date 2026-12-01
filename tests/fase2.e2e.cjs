// Teste de ponta a ponta da FASE 2 pela interface (Playwright).
// Fluxo: OS de avaria pela ficha da moto → itens → conclusão (cobra o cliente)
// → garantia a partir da OS → acionamento; patrimônio entregue no contrato;
// renegociação com aditivo em PDF; troca de moto; relatórios e DRE.
//
// Pré-requisitos: Supabase local (npx supabase start), usuários de teste
// criados por supabase/tests/fluxo.test.mjs, o site em `npm run dev` e as
// variáveis de `npx supabase status -o env` (ANON_KEY, API_URL).
// Uso: node tests/fase2.e2e.cjs
const { chromium } = require('playwright');
const { createClient } = require('@supabase/supabase-js');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const API = process.env.API_URL ?? 'http://127.0.0.1:54321';
const ANON = process.env.ANON_KEY;
if (!ANON) throw new Error('Rode antes: eval "$(npx supabase status -o env)"');
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };
const rot = (t) => new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s|$)');

function cpf() {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  for (const n of [9, 10]) { const s = d.reduce((t, x, i) => t + x * (n + 1 - i), 0); d.push(s % 11 < 2 ? 0 : 11 - (s % 11)); }
  return d.join('');
}
const L = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
const placa = () => `${L()}${L()}${L()}${Math.floor(Math.random() * 10)}${L()}${String(Math.floor(Math.random() * 100)).padStart(2, '0')}`;
const iso = (n) => { const d = new Date(Date.now() + n * 86400000); return d.toISOString().slice(0, 10); };

(async () => {
  // Fixtures pela API (como gerente): cliente, duas motos e um contrato ativo.
  const sb = createClient(API, ANON, { auth: { persistSession: false } });
  await sb.auth.signInWithPassword({ email: 'gerente@viploc.test', password: 'Teste12345' });
  const r = (x) => { if (x.error) throw x.error; return x.data; };
  const cli = r(await sb.from('clientes').insert({ nome: 'Bruno E2E Fase Dois', cpf: cpf(), telefone: '85977776666', cnh_categoria: 'A', cnh_validade: '2031-01-01' }).select().single());
  const moto = r(await sb.from('motos').insert({ placa: placa(), marca: 'Honda', modelo: 'Pop 110i', km_atual: 3000 }).select().single());
  const reserva = r(await sb.from('motos').insert({ placa: placa(), marca: 'Honda', modelo: 'Pop 110i', km_atual: 800 }).select().single());
  const ct = r(await sb.rpc('contrato_criar', { p: { cliente_id: cli.id, moto_id: moto.id, modalidade: 'locacao_semanal', caucao: 0, valor_periodo: 300, periodicidade: 'semanal', num_periodos: 6, data_inicio: iso(-1), primeiro_vencimento: iso(6) } }));
  r(await sb.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'enviar_aprovacao' }));
  r(await sb.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'aprovar' }));
  const v = r(await sb.rpc('contrato_registrar_versao', { p_id: ct, p_arquivo: `contratos/${ct}/v.pdf` }));
  r(await sb.rpc('contrato_marcar_assinado', { p_versao: v, p_arquivo_assinado: `contratos/${ct}/a.pdf` }));
  const vi = r(await sb.from('vistorias').insert({ contrato_id: ct, moto_id: moto.id, tipo: 'entrega', km: 3000, assinatura_path: 'x.png' }).select().single());
  for (const posicao of ['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel'])
    r(await sb.from('vistoria_fotos').insert({ vistoria_id: vi.id, posicao, arquivo_path: `vistorias/${vi.id}/${posicao}.webp` }));
  r(await sb.rpc('vistoria_concluir', { p_id: vi.id }));
  r(await sb.rpc('contrato_ativar', { p_id: ct }));
  ok(true, `fixtures: contrato ativo com a moto ${moto.placa}`);

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('response', async (x) => { if (x.status() >= 400 && !x.url().includes('/auth/v1/token')) erros.push(`HTTP ${x.status()} ${x.url().slice(0, 140)} ${(await x.text().catch(() => '')).slice(0, 160)}`); });
  const aviso = async () => (await p.$$eval('[role=status],[role=alert]', (els) => els.map((e) => e.textContent.trim()).filter(Boolean))).join(' | ');
  const dlg = () => p.locator('[role=dialog]').last();

  await p.goto(`${BASE}/admin/login`);
  await p.fill('input[type=email]', 'gerente@viploc.test');
  await p.fill('input[type=password]', 'Teste12345');
  await p.click('button:has-text("Entrar")');
  await p.waitForURL(`${BASE}/admin`);
  // Primeiro acesso abre o tutorial do painel: pula (fica registrado no cadastro).
  if (await p.locator('#tutorial-titulo').waitFor({ timeout: 4000 }).then(() => true, () => false)) {
    await Promise.all([p.waitForResponse((r) => r.url().includes('tutorial_concluido')), p.click('[aria-label="Pular o tutorial"]')]);
  }

  // ---------- OS de avaria pela ficha da moto ----------
  await p.goto(`${BASE}/admin/frota/${moto.id}`);
  await p.locator('[role=tab]', { hasText: 'Revisões/OS' }).click();
  await p.locator('button:has-text("Abrir OS")').first().click();
  await dlg().getByLabel(rot('Tipo')).selectOption('corretiva');
  await dlg().getByLabel(rot('Defeito relatado')).fill('Pedaleira quebrada em queda');
  await dlg().getByLabel(rot('Oficina')).fill('Oficina Parceira');
  await dlg().getByLabel(rot('Quem paga o conserto')).selectOption('cliente');
  await dlg().locator('button:has-text("Abrir OS")').click();
  await p.waitForURL(/\/admin\/manutencao\/os\//);
  await p.waitForTimeout(1200);
  ok(await p.locator('text=Em andamento').first().isVisible(), 'OS aberta pela ficha da moto (em andamento)');
  const numeroOS = (await p.locator('h1').textContent()).trim();
  await p.getByLabel(rot('Descrição')).fill('Pedaleira dianteira');
  await p.getByLabel(rot('Valor unit. (R$)')).fill('85,50');
  await p.locator('button:has-text("Lançar")').click();
  await p.waitForTimeout(1000);
  ok(await p.locator('text=Pedaleira dianteira').isVisible(), 'peça lançada na OS');
  await p.getByLabel(rot('Mão de obra (R$)')).fill('30');
  await p.locator('button:has-text("Concluir OS")').click();
  await p.waitForTimeout(900);
  ok((await dlg().textContent()).includes('115,50'), 'total da OS no fechamento: R$ 115,50');
  await dlg().locator('button:has-text("Concluir")').click();
  await p.waitForTimeout(1500);
  ok(await p.locator('text=Concluída').first().isVisible(), `${numeroOS} concluída`);
  const { data: cobAv } = await sb.from('cobrancas').select('valor,descricao').eq('contrato_id', ct).eq('tipo', 'avaria');
  ok(cobAv?.length === 1 && Number(cobAv[0].valor) === 115.5, 'avaria cobrada do cliente no contrato');
  const { data: mst } = await sb.from('motos').select('status').eq('id', moto.id).single();
  ok(mst.status === 'alugada', 'moto voltou para alugada');

  // ---------- Garantia a partir da OS ----------
  await p.locator('button:has-text("Registrar garantia")').click();
  await p.waitForURL(/\/admin\/garantias/);
  await p.waitForTimeout(1200);
  await dlg().getByLabel(rot('Peça ou serviço')).fill('Pedaleira dianteira');
  await dlg().getByLabel(rot('Prazo (dias)')).fill('90');
  ok((await dlg().getByLabel(rot('Fornecedor / oficina')).inputValue()) === 'Oficina Parceira', 'fornecedor preenchido a partir da OS');
  await dlg().locator('button:has-text("Salvar")').click();
  await p.waitForTimeout(1500);
  await p.locator('button:has-text("Acionar garantia")').click();
  await dlg().getByLabel(rot('Problema')).fill('Quebrou de novo sem queda');
  await dlg().locator('button:has-text("Registrar acionamento")').click();
  await p.waitForTimeout(1200);
  ok(await dlg().locator('text=Em análise').isVisible(), 'garantia acionada (em análise)');
  await p.keyboard.press('Escape');

  // ---------- Patrimônio entregue no contrato ----------
  await p.goto(`${BASE}/admin/patrimonio?novo=1`);
  await dlg().getByLabel(rot('Descrição')).fill('Capacete E2E 60');
  await dlg().getByLabel(rot('Valor de compra (R$)')).fill('250');
  await dlg().locator('button:has-text("Salvar")').click();
  await p.waitForURL(/\/admin\/patrimonio\/[0-9a-f-]{36}/);
  await p.waitForTimeout(1000);
  const pt = (await p.locator('h1').textContent()).trim();
  ok(/^PT-\d{4}$/.test(pt), `item cadastrado com número ${pt}`);
  await p.goto(`${BASE}/admin/contratos/${ct}`);
  await p.locator('[role=tab]', { hasText: 'Condições' }).click();
  await p.locator('button:has-text("Entregar item")').click();
  await dlg().locator('button', { hasText: pt }).click();
  await dlg().locator('button:has-text("Confirmar")').click();
  await p.waitForTimeout(1200);
  ok(await p.locator(`a:has-text("${pt}")`).isVisible(), `${pt} aparece com o cliente no contrato`);

  // ---------- Renegociação com aditivo ----------
  await p.locator('button:has-text("Renegociar")').click();
  await dlg().getByLabel(rot('Nº de parcelas')).fill('3');
  await dlg().getByLabel(rot('Novo valor por período (R$)')).fill('350');
  await dlg().getByLabel(rot('Motivo (obrigatório)')).fill('Cliente pediu prazo menor');
  await dlg().locator('button:has-text("Renegociar")').click();
  await p.locator('text=Aditivo nº 1 · Renegociação').waitFor({ timeout: 10000 }).catch(() => {});
  ok(await p.locator('text=Aditivo nº 1 · Renegociação').isVisible(), 'aditivo de renegociação registrado');
  await p.locator('button:has-text("Gerar aditivo (PDF)")').click();
  await p.waitForTimeout(3000);
  ok(await p.locator('text=PDF gerado').isVisible(), 'aditivo gerado em PDF e ligado à versão');
  const { data: parc } = await sb.from('cobrancas').select('valor').eq('contrato_id', ct).eq('tipo', 'parcela').eq('status', 'pendente');
  ok(parc.length === 3 && parc.every((x) => Number(x.valor) === 350), 'novo cronograma: 3 × R$ 350');

  // ---------- Troca de moto ----------
  await p.locator('button:has-text("Trocar moto")').click();
  await dlg().getByLabel(rot('Moto nova (disponível)')).selectOption(reserva.id);
  await dlg().getByLabel(rot('Motivo (obrigatório)')).fill('Moto reserva enquanto a outra revisa');
  await dlg().locator('button:has-text("Trocar moto")').click();
  await p.waitForTimeout(1800);
  ok((await p.locator('main, body').first().textContent()).includes(reserva.placa), `contrato agora com a moto ${reserva.placa}`);

  // ---------- Relatórios e DRE ----------
  await p.goto(`${BASE}/admin/relatorios`);
  await p.waitForTimeout(1500);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.getByRole('button', { name: 'Excel', exact: true }).first().click()]);
  ok(dl.suggestedFilename().endsWith('.xlsx'), `faturamento exportado (${dl.suggestedFilename()})`);
  await p.locator('nav[aria-label="Relatórios"] button', { hasText: 'Custos de manutenção' }).click();
  await p.waitForTimeout(1500);
  ok(await p.locator(`text=${numeroOS}`).first().isVisible(), 'OS aparece no relatório de manutenção');
  const [pdf] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.getByRole('button', { name: 'PDF', exact: true }).first().click()]);
  ok(pdf.suggestedFilename().endsWith('.pdf'), `relatório em PDF (${pdf.suggestedFilename()})`);
  await p.goto(`${BASE}/admin/financeiro`);
  await p.locator('[role=tab]', { hasText: 'DRE' }).click();
  await p.waitForTimeout(1500);
  ok(await p.locator('text=Resultado').first().isVisible(), 'DRE no Financeiro');

  ok(erros.length === 0, `sem erros no navegador${erros.length ? ': ' + erros.join(' || ') : ''}`);
  await b.close();
  console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
