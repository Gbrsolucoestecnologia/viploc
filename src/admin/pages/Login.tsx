import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { supabase } from '../lib/supabase'
import { emailValido } from '../lib/validacao'

function Moldura({ children }: { children: ReactNode }) {
  return (
    <div className="tema-escuro flex min-h-dvh flex-col items-center justify-center bg-fundo bg-[radial-gradient(60%_50%_at_50%_0%,rgba(212,175,55,0.12),transparent)] px-4 py-10">
      <img src="/img/logo-viploc.webp" alt="VIP LOC — Locação de Motos" width={1118} height={360} className="mb-8 w-[min(70vw,300px)]" />
      <div className="w-full max-w-sm rounded-2xl border border-ouro/30 bg-painel p-6 shadow-[0_30px_80px_-30px_rgba(212,175,55,0.35)] sm:p-8">{children}</div>
      <a href="/" className="mt-6 text-[13px] text-cinza-2 hover:text-ouro">← Voltar ao site</a>
    </div>
  )
}

export function Login() {
  const { perfil, precisa2fa, sessao, sair } = useAuth()
  const local = useLocation()
  const [modo, setModo] = useState<'entrar' | 'esqueci' | 'enviado'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [aviso] = useState(() => {
    const a = sessionStorage.getItem('viploc-admin-aviso')
    sessionStorage.removeItem('viploc-admin-aviso')
    return a
  })

  useEffect(() => setErro(''), [modo])

  if (perfil) {
    const destino = (local.state as { de?: string } | null)?.de ?? '/admin'
    return <Navigate to={destino} replace />
  }

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (!emailValido(email) || !senha) return setErro('Informe e-mail e senha.')
    setCarregando(true)
    try {
      const { data: st } = await supabase.rpc('login_status', { p_email: email })
      if (st?.bloqueado_ate) {
        const min = Math.ceil((new Date(st.bloqueado_ate).getTime() - Date.now()) / 60000)
        return setErro(`Acesso bloqueado por excesso de tentativas. Tente de novo em ${min} min.`)
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
      if (error) {
        const { data: f } = await supabase.rpc('login_falhou', { p_email: email })
        if (f?.bloqueado_ate) return setErro('Muitas tentativas erradas. O acesso foi bloqueado por 15 minutos.')
        const restam = 5 - (f?.falhas ?? 0)
        return setErro(`E-mail ou senha incorretos.${restam > 0 && restam < 3 ? ` Restam ${restam} tentativa(s).` : ''}`)
      }
      await supabase.rpc('login_ok')
      const { data: p } = await supabase.from('profiles').select('ativo').eq('id', data.user.id).maybeSingle()
      if (!p) {
        await sair()
        return setErro('Este usuário não tem acesso ao painel.')
      }
    } catch (e2) {
      setErro(mensagemErro(e2))
    } finally {
      setCarregando(false)
    }
  }

  async function verificar2fa(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setCarregando(true)
    try {
      const { data: fatores } = await supabase.auth.mfa.listFactors()
      const totp = fatores?.totp?.find((f) => f.status === 'verified')
      if (!totp) throw new Error('Nenhum autenticador encontrado.')
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: totp.id, code: codigo.replace(/\D/g, '') })
      if (error) throw new Error('Código inválido. Confira o app autenticador.')
      // A sessão agora é aal2; o AuthProvider recarrega o perfil.
      await supabase.auth.refreshSession()
    } catch (e2) {
      setErro(mensagemErro(e2))
    } finally {
      setCarregando(false)
    }
  }

  async function recuperar(e: FormEvent) {
    e.preventDefault()
    if (!emailValido(email)) return setErro('Informe um e-mail válido.')
    setCarregando(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}${import.meta.env.BASE_URL}admin/redefinir-senha` })
    setCarregando(false)
    if (error) return setErro(mensagemErro(error))
    setModo('enviado')
  }

  if (sessao && precisa2fa) {
    return (
      <Moldura>
        <form onSubmit={verificar2fa} className="flex flex-col gap-4" noValidate>
          <div className="flex items-center gap-2 text-ouro">
            <ShieldCheck size={20} /> <h1 className="font-titulo text-lg font-bold text-branco">Verificação em duas etapas</h1>
          </div>
          <p className="text-[14px] text-cinza">Digite o código de 6 dígitos do seu app autenticador.</p>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-cinza">
            Código
            <input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} className="campo text-center font-titulo text-2xl tracking-[0.4em]" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          </label>
          {erro && <p role="alert" className="text-[13px] font-medium text-erro">{erro}</p>}
          <button className="botao-ouro w-full" disabled={carregando || codigo.replace(/\D/g, '').length !== 6}>
            {carregando && <Loader2 size={16} className="animate-spin" />} Confirmar
          </button>
          <button type="button" className="text-[13px] text-cinza-2 hover:text-branco" onClick={() => sair()}>Entrar com outro usuário</button>
        </form>
      </Moldura>
    )
  }

  if (modo === 'esqueci' || modo === 'enviado') {
    return (
      <Moldura>
        {modo === 'enviado' ? (
          <div className="flex flex-col gap-4">
            <h1 className="font-titulo text-lg font-bold">Verifique seu e-mail</h1>
            <p className="text-[14px] leading-relaxed text-cinza">Se <strong className="text-branco">{email}</strong> tiver acesso ao painel, você vai receber um link para criar uma nova senha.</p>
            <button type="button" className="botao-sec" onClick={() => setModo('entrar')}><ArrowLeft size={16} /> Voltar ao login</button>
          </div>
        ) : (
          <form onSubmit={recuperar} className="flex flex-col gap-4" noValidate>
            <h1 className="font-titulo text-lg font-bold">Esqueci minha senha</h1>
            <p className="text-[14px] text-cinza">Enviaremos um link para você criar uma nova senha.</p>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-cinza">
              E-mail
              <input type="email" autoComplete="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {erro && <p role="alert" className="text-[13px] font-medium text-erro">{erro}</p>}
            <button className="botao-ouro w-full" disabled={carregando}>{carregando && <Loader2 size={16} className="animate-spin" />} Enviar link</button>
            <button type="button" className="text-[13px] text-cinza-2 hover:text-branco" onClick={() => setModo('entrar')}>Voltar ao login</button>
          </form>
        )}
      </Moldura>
    )
  }

  return (
    <Moldura>
      <form onSubmit={entrar} className="flex flex-col gap-4" noValidate>
        <div className="flex items-center gap-2">
          <Lock size={18} className="text-ouro" />
          <h1 className="font-titulo text-lg font-bold">Área restrita</h1>
        </div>
        {aviso && <p className="rounded-lg border border-alerta/30 bg-alerta/10 px-3 py-2 text-[13px] text-alerta">{aviso}</p>}
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-cinza">
          E-mail
          <input type="email" autoComplete="username" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-cinza">
          Senha
          <span className="relative">
            <input type={ver ? 'text' : 'password'} autoComplete="current-password" className="campo pr-12" value={senha} onChange={(e) => setSenha(e.target.value)} />
            <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} className="absolute top-0 right-0 flex size-11 items-center justify-center text-cinza-2 hover:text-branco">
              {ver ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        {erro && <p role="alert" className="text-[13px] font-medium text-erro">{erro}</p>}
        <button className="botao-ouro w-full" disabled={carregando}>{carregando && <Loader2 size={16} className="animate-spin" />} Entrar</button>
        <button type="button" className="text-[13px] text-ouro hover:underline" onClick={() => setModo('esqueci')}>Esqueci minha senha</button>
      </form>
    </Moldura>
  )
}

// Página aberta pelo link do e-mail de recuperação.
export function RedefinirSenha() {
  const [pronto, setPronto] = useState(false)
  const [senha, setSenha] = useState('')
  const [conf, setConf] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'PASSWORD_RECOVERY' || evento === 'SIGNED_IN') setPronto(true)
    })
    supabase.auth.getSession().then(({ data: d }) => d.session && setPronto(true))
    return () => data.subscription.unsubscribe()
  }, [])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (senha.length < 10 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return setErro('Use pelo menos 10 caracteres, com letras e números.')
    if (senha !== conf) return setErro('As senhas não conferem.')
    setCarregando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setCarregando(false)
    if (error) return setErro(mensagemErro(error))
    await supabase.auth.signOut()
    setOk(true)
  }

  return (
    <Moldura>
      {ok ? (
        <div className="flex flex-col gap-4">
          <h1 className="font-titulo text-lg font-bold">Senha alterada</h1>
          <p className="text-[14px] text-cinza">Agora é só entrar com a nova senha.</p>
          <a href="/admin/login" className="botao-ouro">Ir para o login</a>
        </div>
      ) : !pronto ? (
        <p className="text-[14px] text-cinza">Abra esta página pelo link enviado no seu e-mail. O link vale por 1 hora.</p>
      ) : (
        <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
          <h1 className="font-titulo text-lg font-bold">Criar nova senha</h1>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-cinza">
            Nova senha
            <input type="password" autoComplete="new-password" className="campo" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-cinza">
            Repita a senha
            <input type="password" autoComplete="new-password" className="campo" value={conf} onChange={(e) => setConf(e.target.value)} />
          </label>
          {erro && <p role="alert" className="text-[13px] font-medium text-erro">{erro}</p>}
          <button className="botao-ouro w-full" disabled={carregando}>Salvar senha</button>
        </form>
      )}
    </Moldura>
  )
}
