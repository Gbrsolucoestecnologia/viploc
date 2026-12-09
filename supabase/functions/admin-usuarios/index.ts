// Gestão de usuários do painel (só administradores).
// Ações: listar, criar, atualizar (nome/perfil/ativo/telefone), redefinir_senha.
// Sem dependências: fala direto com as APIs de Auth e REST do Supabase usando a
// chave de serviço, que só existe aqui no servidor.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const PERFIS = ['administrador', 'gerente', 'atendimento', 'mecanico']

const URL_BASE = Deno.env.get('SUPABASE_URL')!
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

class ErroApi extends Error {
  constructor(message: string, public status = 400) {
    super(message)
  }
}

async function api(caminho: string, init: RequestInit & { token?: string; chave?: string } = {}) {
  const { token = SERVICO, chave = SERVICO, ...resto } = init
  const r = await fetch(`${URL_BASE}${caminho}`, {
    ...resto,
    headers: {
      apikey: chave,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(resto.headers ?? {}),
    },
  })
  const texto = await r.text()
  const dados = texto ? JSON.parse(texto) : null
  if (!r.ok) throw new ErroApi(dados?.msg ?? dados?.message ?? dados?.error_description ?? `Erro ${r.status}`, r.status)
  return dados
}

const senhaForte = (s: string) => s.length >= 10 && /[A-Za-z]/.test(s) && s.length <= 72 && /\d/.test(s)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ erro: 'Método não permitido.' }, 405)

  try {
    // Quem chama precisa ser administrador ativo (e com 2FA validado, se tiver).
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const pode = await api('/rest/v1/rpc/pode', {
      method: 'POST', token, chave: ANON, body: JSON.stringify({ p_modulo: 'usuarios', p_acao: 'editar' }),
    }).catch(() => false)
    if (pode !== true) return json({ erro: 'Só administradores gerenciam usuários.' }, 403)
    const eu = await api('/auth/v1/user', { token, chave: ANON })

    const corpo = await req.json().catch(() => ({}))
    const acao = String(corpo.acao ?? '')

    if (acao === 'listar') {
      const perfis = await api('/rest/v1/profiles?select=*&order=nome')
      const auth = await api('/auth/v1/admin/users?per_page=1000')
      const porId = new Map((auth.users ?? []).map((u: Record<string, unknown>) => [u.id, u]))
      return json({
        usuarios: perfis.map((p: Record<string, unknown>) => {
          const u = porId.get(p.id) as { last_sign_in_at?: string; factors?: { status: string }[] } | undefined
          return { ...p, ultimo_acesso: u?.last_sign_in_at ?? null, tem_2fa: (u?.factors ?? []).some((f) => f.status === 'verified') }
        }),
      })
    }

    if (acao === 'criar') {
      const email = String(corpo.email ?? '').trim().toLowerCase()
      const nome = String(corpo.nome ?? '').trim()
      const perfil = String(corpo.perfil ?? '')
      const senha = String(corpo.senha ?? '')
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return json({ erro: 'E-mail inválido.' }, 400)
      if (nome.length < 3) return json({ erro: 'Informe o nome completo.' }, 400)
      if (!PERFIS.includes(perfil)) return json({ erro: 'Perfil inválido.' }, 400)
      if (!senhaForte(senha)) return json({ erro: 'A senha provisória precisa ter 10 caracteres, com letras e números.' }, 400)
      let novo
      try {
        novo = await api('/auth/v1/admin/users', {
          method: 'POST', body: JSON.stringify({ email, password: senha, email_confirm: true, user_metadata: { nome } }),
        })
      } catch (e) {
        const msg = e instanceof Error ? e.message : ''
        return json({ erro: /already|registered|exists/i.test(msg) ? 'Já existe um usuário com este e-mail.' : msg }, 400)
      }
      try {
        await api('/rest/v1/profiles', {
          method: 'POST', body: JSON.stringify({ id: novo.id, nome, email, perfil, telefone: String(corpo.telefone ?? '') }),
        })
      } catch (e) {
        await api(`/auth/v1/admin/users/${novo.id}`, { method: 'DELETE' }).catch(() => null)
        throw e
      }
      return json({ ok: true, id: novo.id })
    }

    if (acao === 'atualizar') {
      const id = String(corpo.id ?? '')
      if (!/^[0-9a-f-]{36}$/.test(id)) return json({ erro: 'Usuário inválido.' }, 400)
      const mudancas: Record<string, unknown> = {}
      if (typeof corpo.nome === 'string' && corpo.nome.trim().length >= 3) mudancas.nome = corpo.nome.trim()
      if (typeof corpo.perfil === 'string') {
        if (!PERFIS.includes(corpo.perfil)) return json({ erro: 'Perfil inválido.' }, 400)
        mudancas.perfil = corpo.perfil
      }
      if (typeof corpo.ativo === 'boolean') mudancas.ativo = corpo.ativo
      if (typeof corpo.telefone === 'string') mudancas.telefone = corpo.telefone
      if (id === eu.id && (mudancas.ativo === false || (mudancas.perfil && mudancas.perfil !== 'administrador')))
        return json({ erro: 'Você não pode desativar nem rebaixar o seu próprio usuário.' }, 400)
      await api(`/rest/v1/profiles?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(mudancas) })
      if (typeof corpo.ativo === 'boolean') {
        // Usuário desativado perde o acesso (não consegue mais renovar a sessão).
        await api(`/auth/v1/admin/users/${id}`, {
          method: 'PUT', body: JSON.stringify({ ban_duration: corpo.ativo ? 'none' : '876000h' }),
        })
      }
      return json({ ok: true })
    }

    if (acao === 'redefinir_senha') {
      const id = String(corpo.id ?? '')
      const senha = String(corpo.senha ?? '')
      if (!/^[0-9a-f-]{36}$/.test(id)) return json({ erro: 'Usuário inválido.' }, 400)
      if (!senhaForte(senha)) return json({ erro: 'A nova senha precisa ter 10 caracteres, com letras e números.' }, 400)
      const u = await api(`/auth/v1/admin/users/${id}`, { method: 'PUT', body: JSON.stringify({ password: senha }) })
      await api(`/rest/v1/login_tentativas?email=eq.${encodeURIComponent(u.email ?? '')}`, { method: 'DELETE' }).catch(() => null)
      return json({ ok: true })
    }

    return json({ erro: 'Ação desconhecida.' }, 400)
  } catch (e) {
    const status = e instanceof ErroApi ? (e.status >= 500 ? 500 : e.status) : 500
    return json({ erro: e instanceof Error ? e.message : 'Erro inesperado.' }, status)
  }
})
