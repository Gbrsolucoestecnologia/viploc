// E-mail diário de resumo (Fase 2).
// Chamada todo dia às 06h30 (Fortaleza) pelo pg_cron do próprio banco, com o
// cabeçalho x-cron-secret. Um gerente/administrador logado também pode chamar
// (botão "Enviar teste" em Configurações), e aí o e-mail vai só para ele.
//
// Variáveis (supabase secrets set ...):
//   CRON_SECRET        mesmo valor do segredo viploc_cron_secret no Vault
//   RESEND_API_KEY     chave da Resend (sem ela, a função só monta o e-mail e não envia)
//   RESUMO_REMETENTE   ex.: "VIP LOC <painel@viplocmotos.com.br>" (domínio verificado na Resend)
//   PAINEL_URL         ex.: https://viplocmotos.com.br/admin
// SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY são injetadas pelo Supabase.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const URL_BASE = Deno.env.get('SUPABASE_URL')!
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? ''
const RESEND = Deno.env.get('RESEND_API_KEY') ?? ''
const REMETENTE = Deno.env.get('RESUMO_REMETENTE') ?? 'VIP LOC <onboarding@resend.dev>'
const PAINEL = (Deno.env.get('PAINEL_URL') ?? 'https://viplocmotos.com.br/admin').replace(/\/$/, '')

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function api(caminho: string, init: RequestInit & { token?: string; chave?: string } = {}) {
  const { token = SERVICO, chave = SERVICO, ...resto } = init
  const r = await fetch(`${URL_BASE}${caminho}`, {
    ...resto,
    headers: { apikey: chave, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(resto.headers ?? {}) },
  })
  const texto = await r.text()
  const dados = texto ? JSON.parse(texto) : null
  if (!r.ok) throw new Error(dados?.message ?? dados?.msg ?? `Erro ${r.status}`)
  return dados
}

// Comparação em tempo constante do segredo do cron.
function mesmoSegredo(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const brl = (v: unknown) => Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const data = (v: unknown) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—')

type Resumo = {
  data: string; empresa: string | null; ativo: boolean
  vencendo: { cliente: string; contrato: string; descricao: string; valor: number; vencimento: string }[]
  vencidas_qtd: number; vencidas_total: number
  vencidas: { cliente: string; contrato: string; descricao: string; valor: number; vencimento: string }[]
  recebido_ontem: number
  cnh: { nome: string; validade: string }[]
  documentos: { placa: string; tipo: string; validade: string }[]
  revisoes: { placa: string; item: string; situacao: string; km_restante: number | null; dias_restantes: number | null }[]
  garantias: { descricao: string; placa: string | null; vence_em: string }[]
  contratos_terminando: { numero: string; cliente: string; fim: string }[]
  motos_paradas: { placa: string; status: string; dias: number }[]
  os_abertas: number; aguardando_aprovacao: number
}

function secao(titulo: string, linhas: string[], vazio?: string) {
  if (!linhas.length && !vazio) return ''
  return `
    <tr><td style="padding:22px 0 8px;font:700 12px/1.2 Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#D4AF37">${esc(titulo)}</td></tr>
    <tr><td style="background:#121212;border:1px solid #2A2A2A;border-radius:12px;padding:6px 16px">
      ${linhas.length ? linhas.map((l) => `<div style="padding:10px 0;border-bottom:1px solid #1E1E1E;font:14px/1.45 Arial,sans-serif;color:#FFFFFF">${l}</div>`).join('') : `<div style="padding:10px 0;font:14px Arial,sans-serif;color:#BDBDBD">${esc(vazio)}</div>`}
    </td></tr>`
}

function montarEmail(r: Resumo) {
  const kpi = (rot: string, val: string, cor = '#FFFFFF') =>
    `<td width="33%" style="background:#121212;border:1px solid #2A2A2A;border-radius:12px;padding:14px">
       <div style="font:700 11px Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#BDBDBD">${rot}</div>
       <div style="font:800 20px Arial,sans-serif;color:${cor};margin-top:6px">${val}</div></td>`
  const corpo = `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#080808;padding:24px 12px">
   <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px">
     <tr><td style="padding-bottom:6px;font:800 22px Arial,sans-serif;color:#D4AF37">VIP <span style="color:#FFFFFF">LOC</span></td></tr>
     <tr><td style="padding-bottom:18px;font:14px Arial,sans-serif;color:#BDBDBD">Resumo do dia · ${data(r.data)}</td></tr>
     <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="6"><tr>
       ${kpi('Vencidas', `${r.vencidas_qtd} · ${brl(r.vencidas_total)}`, r.vencidas_qtd ? '#EF4444' : '#22C55E')}
       ${kpi('Recebido ontem', brl(r.recebido_ontem), '#22C55E')}
       ${kpi('OS abertas', String(r.os_abertas))}
     </tr></table></td></tr>
     ${secao('Vencem hoje e amanhã', r.vencendo.map((c) => `<strong>${esc(c.cliente)}</strong> — ${esc(c.descricao)} (${esc(c.contrato)})<br><span style="color:#BDBDBD">${brl(c.valor)} · ${data(c.vencimento)}</span>`), 'Nenhuma cobrança vencendo.')}
     ${secao('Cobranças vencidas (mais antigas)', r.vencidas.map((c) => `<strong>${esc(c.cliente)}</strong> — ${esc(c.descricao)} (${esc(c.contrato)})<br><span style="color:#EF4444">${brl(c.valor)} · venceu ${data(c.vencimento)}</span>`))}
     ${secao('Revisões', r.revisoes.map((v) => `<strong>${esc(v.placa)}</strong> — ${esc(v.item)}<br><span style="color:${v.situacao === 'vencida' ? '#EF4444' : '#F59E0B'}">${v.situacao === 'vencida' ? 'Vencida' : 'Próxima'}${v.km_restante != null ? ` · ${v.km_restante} km` : ''}${v.dias_restantes != null ? ` · ${v.dias_restantes} dia(s)` : ''}</span>`))}
     ${secao('Motos paradas', r.motos_paradas.map((m) => `<strong>${esc(m.placa)}</strong> — ${esc(m.status)} há ${m.dias} dias`))}
     ${secao('Contratos terminando', r.contratos_terminando.map((c) => `<strong>${esc(c.numero)}</strong> — ${esc(c.cliente)}, última parcela ${data(c.fim)}`))}
     ${secao('CNH de clientes vencendo', r.cnh.map((c) => `${esc(c.nome)} — ${data(c.validade)}`))}
     ${secao('Documentos das motos vencendo', r.documentos.map((d) => `<strong>${esc(d.placa)}</strong> — ${esc(d.tipo.toUpperCase())} ${data(d.validade)}`))}
     ${secao('Garantias vencendo', r.garantias.map((g) => `${esc(g.descricao)}${g.placa ? ` — ${esc(g.placa)}` : ''} · ${data(g.vence_em)}`))}
     ${r.aguardando_aprovacao ? secao('Aprovações', [`${r.aguardando_aprovacao} contrato(s) aguardando aprovação`]) : ''}
     <tr><td style="padding:26px 0 8px" align="center">
       <a href="${PAINEL}" style="display:inline-block;background:#D4AF37;color:#080808;font:700 14px Arial,sans-serif;text-decoration:none;padding:12px 22px;border-radius:10px">Abrir o painel</a>
     </td></tr>
     <tr><td style="padding-top:14px;font:12px Arial,sans-serif;color:#777" align="center">Você recebe este e-mail por ser gerente ou administrador. Para parar, desligue em Configurações → Minha conta.</td></tr>
    </table>
   </td></tr>
  </table>`
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#080808">${corpo}</body></html>`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ erro: 'Método não permitido.' }, 405)
  try {
    let destinatarios: string[] = []
    const viaCron = mesmoSegredo(req.headers.get('x-cron-secret') ?? '', CRON_SECRET)
    if (viaCron) {
      const perfis = await api('/rest/v1/profiles?select=email&ativo=eq.true&receber_resumo=eq.true&perfil=in.(administrador,gerente)')
      destinatarios = (perfis as { email: string }[]).map((p) => p.email).filter(Boolean)
    } else {
      // Teste manual: gerente/administrador logado recebe só para si.
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
      const gerencia = await api('/rest/v1/rpc/eh_gerencia', { method: 'POST', token, chave: ANON, body: '{}' }).catch(() => false)
      if (gerencia !== true) return json({ erro: 'Sem permissão.' }, 403)
      const eu = await api('/auth/v1/user', { token, chave: ANON })
      destinatarios = [eu.email]
    }

    const resumo = (await api('/rest/v1/rpc/resumo_diario', { method: 'POST', body: '{}' })) as Resumo
    if (viaCron && !resumo.ativo) return json({ enviado: false, motivo: 'E-mail diário desligado nas configurações.' })
    const html = montarEmail(resumo)
    const assunto = `${resumo.empresa || 'VIP LOC'} · Resumo de ${data(resumo.data)}${resumo.vencidas_qtd ? ` · ${resumo.vencidas_qtd} vencida(s)` : ''}`

    if (!RESEND) return json({ enviado: false, motivo: 'RESEND_API_KEY não configurada: e-mail montado, mas não enviado.', destinatarios, assunto, html })
    if (!destinatarios.length) return json({ enviado: false, motivo: 'Nenhum destinatário com o e-mail diário ligado.' })

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: REMETENTE, to: destinatarios, subject: assunto, html }),
    })
    const corpo = await r.json().catch(() => ({}))
    if (!r.ok) return json({ enviado: false, motivo: corpo?.message ?? `Resend respondeu ${r.status}` }, 502)
    return json({ enviado: true, destinatarios: destinatarios.length, id: corpo?.id })
  } catch (e) {
    return json({ erro: e instanceof Error ? e.message : 'Erro inesperado.' }, 400)
  }
})
