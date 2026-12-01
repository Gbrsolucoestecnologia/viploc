// Teste de ponta a ponta do PAINEL pela interface (Playwright).
// Fluxo: cliente → moto com foto → contrato → aprovação → PDF → assinatura →
// vistoria (5 fotos + assinatura) → liberação → pagamento → recibo; depois
// vitrine e pré-visualização do site e lead do formulário de contato.
//
// Pré-requisitos: Supabase local rodando (npx supabase start), os usuários de
// teste criados por supabase/tests/fluxo.test.mjs e o site em `npm run dev`.
// Uso: node tests/painel.e2e.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'viploc-e2e-'));
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
let falhas = 0;
const rot = (t) => new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s|$)');
const ok = (c, m) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) falhas++; };

(async () => {
  const b = await chromium.launch();
  // Arquivos de teste: 6 fotos (capturas de tela coloridas) e um PDF mínimo.
  const gerador = await b.newPage({ viewport: { width: 800, height: 600 } });
  for (const [i, cor] of ['#a33', '#3a5', '#35a', '#ca3', '#83a', '#222'].entries()) {
    await gerador.setContent(`<body style="margin:0;background:${cor}"></body>`);
    await gerador.screenshot({ path: `${D}/foto${i}.jpg`, type: 'jpeg' });
  }
  await gerador.close();
  fs.writeFileSync(`${D}/assinado.pdf`, '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('response', async (r) => { if (r.status() >= 400 && !r.url().includes('/auth/v1/token')) erros.push(`HTTP ${r.status()} ${r.url().slice(0, 140)} ${(await r.text().catch(() => '')).slice(0, 160)}`); });
  const aviso = async () => (await p.$$eval('[role=status],[role=alert]', (els) => els.map((e) => e.textContent.trim()).filter(Boolean))).join(' | ');
  const confirmarModal = async (motivo) => {
    const dlg = p.locator('[role=dialog]').last();
    if (motivo) await dlg.locator('textarea').fill(motivo);
    await dlg.locator('button.botao-ouro, button.botao-perigo').last().click();
  };

  await p.goto(`${BASE}/admin/login`);
  await p.fill('input[type=email]', 'gerente@viploc.test');
  await p.fill('input[type=password]', 'Teste12345');
  await p.click('button:has-text("Entrar")');
  await p.waitForURL(`${BASE}/admin`);
  // Primeiro acesso abre o tutorial do painel: pula (fica registrado no cadastro).
  if (await p.locator('#tutorial-titulo').waitFor({ timeout: 4000 }).then(() => true, () => false)) {
    await Promise.all([p.waitForResponse((r) => r.url().includes('tutorial_concluido')), p.click('[aria-label="Pular o tutorial"]')]);
  }
  ok(true, 'gerente entrou no painel');

  // Cliente
  await p.goto(`${BASE}/admin/clientes?novo=1`);
  const dlg = p.locator('[role=dialog]');
  await dlg.getByLabel(rot('Nome completo')).fill('Ana Paula Ferreira');
  await dlg.getByLabel(rot('CPF')).fill('15350946056');
  await dlg.getByLabel(rot('Telefone / WhatsApp')).fill('85988776655');
  await dlg.getByLabel(rot('Categoria')).fill('A');
  await dlg.locator('button:has-text("Uber")').click();
  await dlg.locator('button:has-text("Salvar")').click();
  await p.waitForTimeout(800);
  ok((await aviso()).includes('Confira os campos') && await dlg.isVisible(), 'exige consentimento LGPD antes de salvar');
  await dlg.locator('input[type=checkbox]').check();
  await dlg.locator('button:has-text("Salvar")').click();
  await p.waitForURL(/\/admin\/clientes\/[0-9a-f-]{36}/);
  const clienteId = p.url().split('/').pop();
  ok(await p.waitForSelector('h1:has-text("Ana Paula Ferreira")').then(() => true, () => false), 'cliente cadastrado e ficha aberta');

  // Moto com foto
  const placa = `VPL${Math.floor(Math.random() * 9)}A${String(Math.floor(Math.random() * 90) + 10)}`;
  await p.goto(`${BASE}/admin/frota?novo=1`);
  const dm = p.locator('[role=dialog]');
  await dm.getByLabel(rot('Placa')).fill(placa);
  await dm.getByLabel(rot('Modelo')).fill('CG 160 Start');
  await dm.getByLabel(rot('Cor')).fill('Preta');
  await dm.getByLabel(rot('Ano do modelo')).fill('2026');
  await dm.locator('input[type=file]').setInputFiles(`${D}/foto0.jpg`);
  await p.waitForSelector('[role=dialog] img[alt="Foto 1"]', { timeout: 15000 });
  await dm.locator('input[type=checkbox]').check();
  await dm.getByLabel(rot('Título no site')).fill('CG 160 Start Preta (teste)');
  await dm.getByLabel(rot('Valor semanal no site')).fill('400');
  await dm.locator('button:has-text("Salvar")').click();
  await p.waitForURL(/\/admin\/frota\/[0-9a-f-]{36}/);
  const motoId = p.url().split('/').pop();
  ok(await p.waitForSelector(`h1:has-text("${placa.slice(0, 3)}")`).then(() => true, () => false), `moto ${placa} cadastrada com foto`);

  // Contrato pelo assistente
  await p.goto(`${BASE}/admin/contratos/novo?cliente=${clienteId}`);
  await p.waitForSelector('text=Ana Paula Ferreira');
  await p.click('button:has-text("Continuar")');
  await p.click(`button:has-text("${placa}")`);
  await p.click('button:has-text("Continuar")');
  await p.click('button:has-text("Locação com opção de compra")');
  await p.click('button:has-text("Continuar")');
  await p.getByLabel(rot('Caução (R$)')).first().fill('800');
  await p.getByLabel(rot('Valor por período (R$)')).first().fill('380');
  await p.getByLabel(rot('Duração (nº de períodos)')).first().fill('4');
  await p.getByLabel(rot('Valor residual para compra (R$)')).first().fill('1000');
  await p.click('button:has-text("Continuar")');
  await p.waitForSelector('text=Parcela 4/4');
  ok(await p.isVisible('text=Parcela 4/4'), 'prévia do cronograma com 4 parcelas + caução');
  await p.click('button:has-text("Criar e enviar para aprovação")');
  await p.waitForURL(/\/admin\/contratos\/[0-9a-f-]{36}$/);
  await p.waitForSelector('h1:has-text("CT-")');
  const numero = await p.textContent('h1');
  ok(/CT-\d{4}-\d{4}/.test(numero), `contrato ${numero} aguardando aprovação`);

  await p.click('button:has-text("Aprovar")');
  await p.waitForSelector('text=Gerar contrato (PDF)');
  ok(true, 'aprovado pelo gerente');
  await p.click('button:has-text("Gerar contrato (PDF)")');
  await p.waitForSelector('text=Nova versão do PDF', { timeout: 20000 });
  await p.click('button[role=tab]:has-text("Documentos")');
  await p.waitForSelector('text=Assinatura pendente');
  ok(true, 'PDF do contrato gerado (assinatura pendente)');
  // O botão escolhe a versão e abre o seletor de arquivo.
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('button:has-text("Marcar como assinado")')]);
  await chooser.setFiles(`${D}/assinado.pdf`);
  await p.waitForSelector('text=Assinado', { timeout: 15000 });
  ok(true, 'versão marcada como assinada');

  // Vistoria de entrega
  await p.click('button:has-text("Vistoria de entrega")');
  const dv = p.locator('[role=dialog]');
  await dv.getByLabel(rot('Km no painel')).fill('5');
  await dv.locator('button[role=radio]:has-text("OK")').first().click();
  await dv.locator('button:has-text("Capacete")').click();
  let i = 0;
  for (const nome of ['Frente', 'Traseira', 'Lateral esquerda', 'Lateral direita', 'Painel']) {
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), dv.locator('button:has-text("Tirar foto")').first().click()]);
    await fc.setFiles(`${D}/foto${(i++ % 5) + 1}.jpg`);
    await p.waitForSelector(`[role=dialog] img[alt="${nome}"]`, { timeout: 15000 });
  }
  await dv.locator('canvas').scrollIntoViewIfNeeded();
  const box = await dv.locator('canvas').boundingBox();
  await p.mouse.move(box.x + 30, box.y + 100); await p.mouse.down();
  for (let k = 0; k < 12; k++) await p.mouse.move(box.x + 40 + k * 20, box.y + 80 + (k % 2) * 40);
  await p.mouse.up();
  await p.waitForTimeout(300);
  await dv.locator('button:has-text("Concluir vistoria")').click();
  await p.waitForSelector('text=Vistoria concluída.', { timeout: 15000 }).catch(async () => { console.log('aviso na tela:', await aviso()); console.log('erros:', erros); await p.screenshot({ path: D + '/vistoria-erro.png' }); throw new Error('vistoria') });
  ok(true, 'vistoria de entrega com 5 fotos e assinatura');
  await p.waitForTimeout(500);

  await p.click('button:has-text("Liberar moto")');
  await confirmarModal();
  await p.waitForSelector('text=Moto liberada. Contrato ativo.', { timeout: 15000 });
  ok(true, 'moto liberada, contrato ativo');
  await p.click('button[role=tab]:has-text("Cobranças")');
  await p.waitForSelector('text=Parcela 1/4');
  ok((await p.$$('li:has-text("Parcela")')).length >= 4, 'cobranças geradas');

  // Pagamento + recibo
  await p.locator('li:has-text("Caução") button:has-text("Registrar pagamento")').click();
  const dp = p.locator('[role=dialog]');
  await dp.getByLabel(rot('Forma')).selectOption('pix');
  await dp.locator('button:has-text("Confirmar pagamento")').click();
  await p.waitForSelector('text=Pagamento registrado', { timeout: 15000 });
  const [download] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Baixar recibo (PDF)")')]);
  ok(/recibo-RC-\d{4}-\d{4}\.pdf/.test(download.suggestedFilename()), `recibo baixado: ${download.suggestedFilename()}`);
  await p.locator('[role=dialog] button:has-text("Fechar")').last().click();
  const motoStatus = await (await ctx.newPage()).goto(`${BASE}/admin/frota/${motoId}`).then(async (r) => r);
  ok(!!motoStatus, 'ficha da moto abre');

  // Site: vitrine sincronizada + rascunho/pré-visualização/publicação
  await p.goto(`${BASE}/admin/site`);
  await p.click('button[role=tab]:has-text("Vitrine de motos")');
  await p.waitForSelector('text=Vitrine sincronizada');
  const chk = p.locator('label:has-text("Desligada") input, label:has-text("Ligada") input').first();
  if (!(await chk.isChecked())) await chk.check();
  await p.waitForSelector('text=O site agora mostra a frota cadastrada', { timeout: 10000 }).catch(() => {});
  await p.click('button[role=tab]:has-text("Textos e banner")');
  await p.getByLabel(rot('Título')).first().fill('Rascunho de teste VIP.');
  await p.click('button:has-text("Salvar rascunho")');
  await p.waitForTimeout(700);
  const prev = await ctx.newPage();
  await prev.goto(`${BASE}/?preview=1`); await prev.waitForTimeout(2500);
  ok((await prev.textContent('h1')).replace(/\s/g, '').includes('Rascunhodeteste'), 'pré-visualização mostra o rascunho');
  const pub = await b.newPage();
  await pub.goto(`${BASE}/`); await pub.waitForTimeout(400);
  await pub.click('button:has-text("Pular")').catch(() => {});
  await pub.waitForTimeout(2500);
  ok(!(await pub.textContent('h1')).includes('Rascunho'), 'site público ainda não mostra o rascunho');
  ok((await pub.content()).includes('CG 160 Start Preta (teste)'), 'vitrine do site mostra a moto do painel');
  // Volta o título e publica
  await p.getByLabel(rot('Título')).first().fill('Sua próxima moto está aqui.');
  await p.click('button:has-text("Publicar")');
  await confirmarModal();
  await p.waitForSelector('text=Site publicado.', { timeout: 10000 });
  ok(true, 'site publicado');

  // Lead pelo formulário de contato
  await pub.goto(`${BASE}/#contato`); await pub.waitForTimeout(1500);
  await pub.evaluate(() => { window.open = () => null })
  await pub.fill('#contato-nome', 'Lead Teste E2E');
  await pub.fill('#contato-telefone', '85977001122');
  await pub.fill('#contato-mensagem', 'Quero saber dos planos.');
  await pub.click('#contato button[type=submit]');
  await pub.waitForTimeout(1500);
  await p.goto(`${BASE}/admin/clientes?aba=leads`);
  await p.waitForTimeout(2000);
  ok(await p.isVisible('text=Lead Teste E2E'), 'lead do formulário aparece no painel');

  // Histórico do contrato
  await p.goBack(); await p.goBack();
  console.log('erros:', JSON.stringify(erros.filter((e) => !/viacep|fonts|maps/.test(e)), null, 1));
  console.log(falhas ? `${falhas} falha(s)` : 'Tudo certo.');
  await b.close();
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.message); process.exit(2); });
