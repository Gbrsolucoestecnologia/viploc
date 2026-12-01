// Simulador local dos provedores da Fase 3 (Asaas, WhatsApp Cloud API, ZapSign,
// Traccar e Resend), só para testes. Responde no formato das APIs reais e
// guarda as requisições recebidas em /__mock/requisicoes.
// Uso: node tests/mock-provedores.mjs [porta]   (padrão 54399)
import http from 'node:http'
import QRCode from 'qrcode'

const PORTA = Number(process.argv[2] ?? 54399)
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/axh6WkAAAAASUVORK5CYII='
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [] /Count 0 >>endobj\ntrailer<< /Root 1 0 R >>\n%%EOF\n')
let n = 0
const estado = { requisicoes: [], pagamentos: {}, docs: {}, dispositivos: [], posicoes: [] }

const servidor = http.createServer(async (req, res) => {
  let corpo = ''
  for await (const c of req) corpo += c
  const url = new URL(req.url, `http://${req.headers.host}`)
  const p = url.pathname
  const json = (d, s = 200) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)) }
  let dados = null
  try { dados = corpo ? JSON.parse(corpo) : null } catch { dados = corpo }
  if (!p.startsWith('/__mock')) estado.requisicoes.push({ metodo: req.method, caminho: p + url.search, headers: req.headers, corpo: dados })

  // ---------- controle do teste ----------
  if (p === '/__mock/requisicoes') return json(estado.requisicoes)
  if (p === '/__mock/limpar') { estado.requisicoes = []; return json({ ok: true }) }
  if (p.startsWith('/__mock/pagar/')) { const id = p.split('/').pop(); estado.pagamentos[id].status = 'RECEIVED'; estado.pagamentos[id].paymentDate = dados?.data; return json(estado.pagamentos[id]) }
  if (p === '/__mock/traccar') { estado.dispositivos = dados.dispositivos; estado.posicoes = dados.posicoes; return json({ ok: true }) }

  // ---------- Asaas ----------
  if (p.startsWith('/asaas/v3/')) {
    if (!req.headers.access_token) return json({ errors: [{ description: 'access_token ausente' }] }, 401)
    const r = p.slice('/asaas/v3'.length)
    if (r === '/customers' && req.method === 'GET') return json({ totalCount: 0, data: [] })
    if (r === '/customers' && req.method === 'POST') return json({ id: `cus_${++n}`, ...dados })
    if (r === '/payments' && req.method === 'POST') {
      const id = `pay_${++n}`
      estado.pagamentos[id] = { id, status: 'PENDING', value: dados.value, billingType: dados.billingType, dueDate: dados.dueDate, invoiceUrl: `https://sandbox.asaas.com/i/${id}`, bankSlipUrl: `https://sandbox.asaas.com/b/pdf/${id}` }
      return json(estado.pagamentos[id])
    }
    const m = r.match(/^\/payments\/([\w]+)(\/\w+)?$/)
    if (m) {
      const pg = estado.pagamentos[m[1]]
      if (!pg) return json({ errors: [{ description: 'não encontrado' }] }, 404)
      if (m[2] === '/pixQrCode') {
        const payload = `00020126580014BR.GOV.BCB.PIX0136${m[1]}5204000053039865802BR5907VIP LOC6009FORTALEZA`
        const img = (await QRCode.toDataURL(payload, { margin: 1, width: 360 }).catch(() => `data:image/png;base64,${PNG}`)).split(',')[1]
        return json({ encodedImage: img, payload, expirationDate: '2030-01-01' })
      }
      if (m[2] === '/identificationField') return json({ identificationField: '23793.38128 60000.000003 00000.000400 1 999900000' + String(Math.round(pg.value * 100)).padStart(5, '0') })
      if (req.method === 'DELETE') { pg.status = 'DELETED'; return json({ deleted: true, id: pg.id }) }
      return json(pg)
    }
  }

  // ---------- WhatsApp Cloud API ----------
  if (p.startsWith('/meta/')) {
    if (req.headers.authorization !== 'Bearer token-meta-teste') return json({ error: { message: 'Invalid OAuth access token' } }, 401)
    if (p.endsWith('/messages')) {
      if (!/^55\d{10,11}$/.test(dados.to)) return json({ error: { message: 'número inválido' } }, 400)
      return json({ messaging_product: 'whatsapp', contacts: [{ wa_id: dados.to }], messages: [{ id: `wamid.${++n}` }] })
    }
    return json({ display_phone_number: '+55 85 99271-8458', verified_name: 'VIP LOC' })
  }

  // ---------- ZapSign ----------
  if (p === '/zapsign/arquivo-assinado.pdf') { res.writeHead(200, { 'Content-Type': 'application/pdf' }); return res.end(PDF) }
  if (p.startsWith('/zapsign/')) {
    if (req.headers.authorization !== 'Bearer token-zapsign-teste') return json({ detail: 'Token inválido' }, 401)
    if (p === '/zapsign/docs/' && req.method === 'POST') {
      if (!dados.base64_pdf || !Buffer.from(dados.base64_pdf, 'base64').subarray(0, 5).toString().startsWith('%PDF')) return json({ detail: 'PDF inválido' }, 400)
      const token = `doc_${++n}`
      estado.docs[token] = dados
      return json({ token, status: 'pending', name: dados.name, signers: dados.signers.map((s, i) => ({ token: `${token}_s${i}`, name: s.name, sign_url: `https://app.zapsign.com.br/verificar/${token}_s${i}`, status: 'new' })) })
    }
    const d = p.match(/^\/zapsign\/docs\/(\w+)\/$/)
    if (d) return json({ token: d[1], status: 'signed', signed_file: `http://${req.headers.host}/zapsign/arquivo-assinado.pdf` })
    if (p.startsWith('/zapsign/docs/')) return json({ results: [] })
  }

  // ---------- Traccar ----------
  if (p.startsWith('/traccar/api/')) {
    if (!req.headers.authorization) return json({ message: 'Unauthorized' }, 401)
    if (p === '/traccar/api/devices') return json(estado.dispositivos)
    if (p === '/traccar/api/positions') return json(estado.posicoes)
  }

  // ---------- Resend ----------
  if (p === '/resend/emails') {
    if (!req.headers.authorization?.startsWith('Bearer ')) return json({ message: 'Missing API key' }, 401)
    return json({ id: `email_${++n}` })
  }
  json({ erro: `rota simulada não existe: ${req.method} ${p}` }, 404)
})
servidor.listen(PORTA, '0.0.0.0', () => console.log(`Simulador de provedores em http://0.0.0.0:${PORTA}`))
