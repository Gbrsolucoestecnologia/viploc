// Integrações da Fase 3 numa só função (publicar com --no-verify-jwt: cada rota
// confere o próprio acesso).
//
//   Painel (usuário logado, conforme o perfil):
//     POST pagamentos/gerar {cobranca_id}      POST pagamentos/cancelar {cobranca_id}
//     POST whatsapp/enviar {cobranca_id}        POST assinatura/enviar {versao_id}
//     POST traccar/sincronizar                  POST relatorio/gerar {mes, enviar}
//     POST status                               POST testar {integracao}
//   Webhooks dos provedores:
//     POST webhook/asaas                        GET/POST webhook/whatsapp
//     POST webhook/zapsign?token=...
//   Agendamentos (pg_cron, cabeçalho x-cron-secret):
//     POST cron/pagamentos · cron/whatsapp · cron/traccar · cron/relatorio_mensal
import * as asaas from './asaas.ts'
import { cors, db, env, ErroApi, exigirUsuario, json, registrarLog, viaCron } from './comum.ts'
import * as relatorio from './relatorio.ts'
import * as traccar from './traccar.ts'
import * as whatsapp from './whatsapp.ts'
import * as zapsign from './zapsign.ts'

const SEGREDOS: Record<string, string[]> = {
  pagamentos: ['ASAAS_API_KEY', 'ASAAS_WEBHOOK_TOKEN'],
  whatsapp: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_ID', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_APP_SECRET'],
  assinatura: ['ZAPSIGN_TOKEN', 'ZAPSIGN_WEBHOOK_SECRET'],
  traccar: ['TRACCAR_URL', 'TRACCAR_TOKEN|TRACCAR_USUARIO+TRACCAR_SENHA'],
  relatorio_mensal: ['RESEND_API_KEY'],
  agendamentos: ['CRON_SECRET'],
}
const temSegredo = (s: string) => s.split('|').some((alt) => alt.split('+').every((k) => !!env(k)))

async function usuarioId(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const eu = await db<{ id: string }>('/auth/v1/user', { token, chave: env('SUPABASE_ANON_KEY') }).catch(() => null)
  return eu?.id ?? ''
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const url = new URL(req.url)
  const partes = url.pathname.split('/').filter(Boolean)
  const i = partes.indexOf('integracoes')
  const rota = partes.slice(i + 1).join('/')
  try {
    // ---------- Webhooks ----------
    if (rota === 'webhook/whatsapp' && req.method === 'GET') return whatsapp.verificar(url)
    if (req.method !== 'POST') return json({ erro: 'Método não permitido.' }, 405)
    if (rota === 'webhook/asaas') return json(await asaas.webhook(req))
    if (rota === 'webhook/whatsapp') return json(await whatsapp.webhook(req))
    if (rota === 'webhook/zapsign') return json(await zapsign.webhook(req, url))

    // ---------- Agendamentos ----------
    if (rota.startsWith('cron/')) {
      if (!viaCron(req)) return json({ erro: 'Sem permissão.' }, 403)
      const tarefa = rota.slice(5)
      try {
        if (tarefa === 'pagamentos') return json(await asaas.rotina())
        if (tarefa === 'whatsapp') return json(await whatsapp.rotina())
        if (tarefa === 'traccar') return json(await traccar.sincronizar())
        if (tarefa === 'relatorio_mensal') return json(await relatorio.rotina())
      } catch (e) {
        await registrarLog(tarefa, 'rotina', false, (e as Error).message)
        throw e
      }
      return json({ erro: 'Rotina desconhecida.' }, 404)
    }

    // ---------- Painel ----------
    const corpo = await req.json().catch(() => ({})) as Record<string, string | boolean>
    switch (rota) {
      case 'pagamentos/gerar':
        await exigirUsuario(req, 'financeiro', 'criar')
        return json(await asaas.gerar(String(corpo.cobranca_id)))
      case 'pagamentos/cancelar':
        await exigirUsuario(req, 'financeiro', 'editar')
        return json(await asaas.cancelar(String(corpo.cobranca_id)))
      case 'whatsapp/enviar':
        await exigirUsuario(req, 'financeiro', 'criar')
        return json(await whatsapp.enviarCobranca(String(corpo.cobranca_id), await usuarioId(req)))
      case 'assinatura/enviar':
        await exigirUsuario(req, 'contratos', 'editar')
        return json(await zapsign.enviar(String(corpo.versao_id)))
      case 'traccar/sincronizar':
        await exigirUsuario(req, 'frota', 'ver')
        return json(await traccar.sincronizar())
      case 'relatorio/gerar':
        await exigirUsuario(req, 'relatorios', 'ver')
        await exigirUsuario(req, 'financeiro', 'ver')
        return json(await relatorio.gerarESalvar(String(corpo.mes || relatorio.mesAnterior()), corpo.enviar === true))
      case 'status': {
        await exigirUsuario(req, 'configuracoes', 'ver')
        const status = Object.fromEntries(Object.entries(SEGREDOS).map(([k, lista]) => [k, Object.fromEntries(lista.map((s) => [s, temSegredo(s)]))]))
        return json({ segredos: status, webhooks: { asaas: 'integracoes/webhook/asaas', whatsapp: 'integracoes/webhook/whatsapp', zapsign: 'integracoes/webhook/zapsign?token=SEU_SEGREDO' } })
      }
      case 'testar': {
        await exigirUsuario(req, 'configuracoes', 'editar')
        const integ = String(corpo.integracao)
        const t = { pagamentos: asaas.testar, whatsapp: whatsapp.testar, assinatura: zapsign.testar, traccar: traccar.testar }[integ]
        if (!t) throw new ErroApi('Integração desconhecida.')
        try {
          const r = await t()
          await registrarLog(integ, 'teste', true, r.detalhe)
          return json(r)
        } catch (e) {
          await registrarLog(integ, 'teste', false, (e as Error).message)
          throw e
        }
      }
    }
    return json({ erro: 'Rota desconhecida.' }, 404)
  } catch (e) {
    const status = e instanceof ErroApi ? e.status : 500
    return json({ erro: e instanceof Error ? e.message : 'Erro inesperado.' }, status)
  }
})
