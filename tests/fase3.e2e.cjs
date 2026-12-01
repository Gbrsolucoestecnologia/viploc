// Teste de ponta a ponta da FASE 3 pela interface (Playwright), usando o
// simulador de provedores (tests/mock-provedores.mjs) e a função
// "integracoes" servida localmente com os segredos de teste (veja o README).
// Uso: node tests/fase3.e2e.cjs   (com ANON_KEY, SERVICE_ROLE_KEY e API_URL no ambiente)
const { chromium } = require('playwright');
const { createClient } = require('@supabase/supabase-js');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const API = process.env.API_URL ?? 'http://127.0.0.1:54321';
const MOCK = process.env.MOCK_URL ?? 'http://127.0.0.1:54399';
const { ANON_KEY: ANON, SERVICE_ROLE_KEY: SERVICE } = process.env;
if (!ANON || !SERVICE) throw new Error('Rode antes: eval "$(npx supabase status -o env)"');
let falhas = 0;
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };
const L = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
const placa = () => `${L()}${L()}${L()}${Math.floor(Math.random() * 10)}${L()}${String(Math.floor(Math.random() * 100)).padStart(2, '0')}`;
function cpf() {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  for (const n of [9, 10]) { const s = d.reduce((t, x, i) => t + x * (n + 1 - i), 0); d.push(s % 11 < 2 ? 0 : 11 - (s % 11)); }
  return d.join('');
}
const dia = (n) => new Date(Date.now() - 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
const post = (url, corpo, headers = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(corpo) }).then((r) => r.json());

(async () => {
  const adm = createClient(API, SERVICE, { auth: { persistSession: false } });
  const sb = createClient(API, ANON, { auth: { persistSession: false } });
  await sb.auth.signInWithPassword({ email: 'gerente@viploc.test', password: 'Teste12345' });
  const r = (x) => { if (x.error) throw x.error; return x.data; };
  const { data: cfg } = await adm.from('configuracoes').select('integracoes').eq('id', 1).single();
  await adm.from('configuracoes').update({ integracoes: { ...cfg.integracoes, assinatura: { ...cfg.integracoes.assinatura, ativo: true }, pagamentos: { ...cfg.integracoes.pagamentos, ativo: true } } }).eq('id', 1);
  const imei = `35${Date.now().toString().slice(-13)}`;
  const cli = r(await sb.from('clientes').insert({ nome: 'Diego Tela Integração', cpf: cpf(), telefone: '85987654321', cnh_categoria: 'A', cnh_validade: '2031-01-01' }).select().single());
  const moto = r(await sb.from('motos').insert({ placa: placa(), marca: 'Yamaha', modelo: 'Factor 150', km_atual: 500, rastreador_id: imei }).select().single());
  const ct = r(await sb.rpc('contrato_criar', { p: { cliente_id: cli.id, moto_id: moto.id, modalidade: 'locacao_semanal', caucao: 0, valor_periodo: 320, periodicidade: 'semanal', num_periodos: 3, data_inicio: dia(-1), primeiro_vencimento: dia(2) } }));
  r(await sb.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'enviar_aprovacao' }));
  r(await sb.rpc('contrato_mudar_status', { p_id: ct, p_acao: 'aprovar' }));
  r(await sb.storage.from('documentos').upload(`contratos/${ct}/v.pdf`, new Blob(['%PDF-1.4\n%%EOF\n'], { type: 'application/pdf' }), { contentType: 'application/pdf' }));
  r(await sb.rpc('contrato_registrar_versao', { p_id: ct, p_arquivo: `contratos/${ct}/v.pdf` }));

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('response', async (x) => { if (x.status() >= 400 && !x.url().includes('/auth/v1/token') && !x.url().includes('tile.openstreetmap')) erros.push(`HTTP ${x.status()} ${x.url().slice(0, 140)} ${(await x.text().catch(() => '')).slice(0, 160)}`); });
  const dlg = () => p.locator('[role=dialog]').last();
  const entrar = async (email) => {
    await p.goto(`${BASE}/admin/login`);
    await p.fill('input[type=email]', email);
    await p.fill('input[type=password]', 'Teste12345');
    await p.click('button:has-text("Entrar")');
    await p.waitForURL(`${BASE}/admin`);
    // Primeiro acesso abre o tutorial do painel: pula (fica registrado no cadastro).
    if (await p.locator('#tutorial-titulo').waitFor({ timeout: 4000 }).then(() => true, () => false)) {
      await Promise.all([p.waitForResponse((r) => r.url().includes('tutorial_concluido')), p.click('[aria-label="Pular o tutorial"]')]);
    }
  };
  await entrar('gerente@viploc.test');

  // ---------- Assinatura digital ----------
  await p.goto(`${BASE}/admin/contratos/${ct}`);
  await p.locator('[role=tab]', { hasText: 'Documentos' }).click();
  await p.locator('button:has-text("Assinar digitalmente")').click();
  await p.waitForTimeout(2500);
  ok(await dlg().locator('button:has-text("Enviar no WhatsApp")').isVisible(), 'link de assinatura do cliente com envio pelo WhatsApp');
  await p.keyboard.press('Escape');
  ok(await p.locator('text=Aguardando assinatura digital').isVisible(), 'versão aguardando assinatura digital');
  const { data: v } = await sb.from('contrato_versoes').select('assinatura_externo_id').eq('contrato_id', ct).single();
  await post(`${API}/functions/v1/integracoes/webhook/zapsign?token=webhook-zapsign-teste`, { event_type: 'doc_signed', token: v.assinatura_externo_id, status: 'signed' });
  await p.reload();
  await p.locator('[role=tab]', { hasText: 'Documentos' }).click();
  await p.waitForTimeout(1200);
  ok(await p.locator('text=Assinado').first().isVisible(), 'assinatura digital concluída volta para o contrato');

  // Ativa o contrato (vistoria pela API) para gerar as parcelas
  const vi = r(await sb.from('vistorias').insert({ contrato_id: ct, moto_id: moto.id, tipo: 'entrega', km: 500, assinatura_path: 'x.png' }).select().single());
  for (const posicao of ['frente', 'traseira', 'lateral_esquerda', 'lateral_direita', 'painel'])
    r(await sb.from('vistoria_fotos').insert({ vistoria_id: vi.id, posicao, arquivo_path: `vistorias/${vi.id}/${posicao}.webp` }));
  r(await sb.rpc('vistoria_concluir', { p_id: vi.id }));
  r(await sb.rpc('contrato_ativar', { p_id: ct }));

  // ---------- Pix e boleto ----------
  await p.reload();
  await p.waitForTimeout(1200);
  await p.locator('button:has-text("Pix/boleto")').first().click();
  await p.waitForTimeout(2500);
  ok(await dlg().locator('img[alt="QR Code do Pix"]').isVisible(), 'QR Code do Pix na tela');
  ok((await dlg().locator('code').first().textContent()).startsWith('000201'), 'Pix copia e cola');
  await dlg().locator('button:has-text("Copiar")').first().click();
  ok((await p.evaluate(() => navigator.clipboard.readText())).startsWith('000201'), 'copiar o Pix funciona');
  await dlg().locator('button:has-text("Enviar pelo WhatsApp oficial")').click();
  await p.waitForTimeout(2500);
  ok(await dlg().locator('text=lembrete_vencimento').isVisible(), 'mensagem enviada pelo WhatsApp oficial aparece no histórico');
  await p.keyboard.press('Escape');
  const { data: gw } = await sb.from('cobranca_gateway').select('externo_id,cobranca_id').eq('status', 'pendente').order('criado_em', { ascending: false }).limit(1).single();
  await post(`${API}/functions/v1/integracoes/webhook/asaas`, { event: 'PAYMENT_RECEIVED', payment: { id: gw.externo_id, status: 'RECEIVED', value: 320, billingType: 'PIX' } }, { 'asaas-access-token': 'webhook-asaas-teste' });
  await p.reload();
  await p.locator('[role=tab]', { hasText: 'Pagamentos' }).click();
  await p.waitForTimeout(1200);
  ok(await p.locator('text=Confirmado').first().isVisible() && (await p.locator('main, body').first().textContent()).includes('Pix'), 'pagamento recebido pelo Pix aparece no contrato (baixa automática)');

  // ---------- Rastreador ----------
  await post(`${MOCK}/__mock/traccar`, { dispositivos: [{ id: 9, uniqueId: imei, name: moto.placa, status: 'online' }],
    posicoes: [{ deviceId: 9, latitude: -3.74, longitude: -38.52, speed: 10, fixTime: new Date().toISOString(), attributes: { odometer: 1_000_000, ignition: true } }] });
  await p.goto(`${BASE}/admin/frota/${moto.id}`);
  await p.locator('button:has-text("Atualizar")').first().click();
  await p.waitForTimeout(3000);
  ok(await p.locator('.leaflet-container').first().isVisible(), 'localização da moto no mapa');
  ok(await p.locator('text=Online').first().isVisible(), 'rastreador online');
  await p.goto(`${BASE}/admin/frota`);
  await p.locator('button:has-text("Mapa da frota")').click();
  await p.waitForTimeout(2500);
  ok((await dlg().locator('path.leaflet-interactive').count()) >= 1, 'mapa da frota com as motos');
  await p.keyboard.press('Escape');

  // ---------- Relatório mensal ----------
  await p.goto(`${BASE}/admin/relatorios`);
  await p.locator('nav[aria-label="Relatórios"] button', { hasText: 'Relatórios mensais' }).click();
  await p.locator('button:has-text("Gerar agora")').click();
  await p.waitForTimeout(3000);
  ok(await p.locator('button:has-text("Abrir PDF")').first().isVisible(), 'relatório listado em Relatórios mensais');
  // Sem tela, o Chromium baixa o PDF em vez de abrir: confere o pedido do arquivo assinado.
  const [pedido] = await Promise.all([
    ctx.waitForEvent('request', { predicate: (q) => q.url().includes('/storage/v1/object/sign/documentos/relatorios/'), timeout: 20000 }),
    p.locator('button:has-text("Abrir PDF")').first().click(),
  ]);
  ok(!!pedido, 'PDF do relatório mensal aberto (link assinado)');

  // ---------- Configurações → Integrações (administrador) ----------
  await p.evaluate(() => localStorage.clear());
  await entrar('admin@viploc.test');
  await p.goto(`${BASE}/admin/configuracoes`);
  await p.locator('[role=tab]', { hasText: 'Integrações' }).click();
  await p.waitForTimeout(2500);
  ok((await p.locator('text=Chaves configuradas').count()) === 5, 'as 5 integrações com chaves configuradas');
  await p.locator('button:has-text("Testar conexão")').first().click();
  await p.waitForTimeout(2500);
  ok((await p.locator('[role=status]').allTextContents()).join(' ').includes('Asaas'), 'teste de conexão do Asaas');
  ok(await p.locator('code', { hasText: '/integracoes/webhook/asaas' }).isVisible(), 'URL do webhook para copiar');

  ok(erros.length === 0, `sem erros no navegador${erros.length ? ': ' + erros.join(' || ') : ''}`);
  await adm.from('configuracoes').update({ integracoes: cfg.integracoes }).eq('id', 1);
  await b.close();
  console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
