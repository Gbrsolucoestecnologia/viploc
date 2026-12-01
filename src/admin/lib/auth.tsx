import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase, supabaseConfigurado } from './supabase'

export type Modulo =
  | 'dashboard' | 'clientes' | 'frota' | 'contratos' | 'financeiro' | 'manutencao' | 'garantias'
  | 'patrimonio' | 'relatorios' | 'site' | 'configuracoes' | 'usuarios'
export type Acao = 'ver' | 'criar' | 'editar' | 'excluir'
export type Perfil = { id: string; nome: string; email: string; perfil: string; ativo: boolean }

type Estado = {
  carregando: boolean
  sessao: Session | null
  perfil: Perfil | null
  precisa2fa: boolean
  pode: (m: Modulo, a?: Acao) => boolean
  gerencia: boolean
  sair: (motivo?: string) => Promise<void>
  recarregar: () => Promise<void>
}

const Ctx = createContext<Estado | null>(null)
export const useAuth = () => useContext(Ctx)!

const INATIVIDADE_MS = 30 * 60 * 1000 // sessão expira após 30 min sem uso

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [permissoes, setPermissoes] = useState<Record<string, Record<Acao, boolean>>>({})
  const [precisa2fa, setPrecisa2fa] = useState(false)
  const [carregando, setCarregando] = useState(supabaseConfigurado)

  const carregar = useCallback(async (s: Session | null) => {
    setSessao(s)
    if (!s) {
      setPerfil(null)
      setPermissoes({})
      setPrecisa2fa(false)
      setCarregando(false)
      return
    }
    // Se o usuário tem 2FA, a sessão só vale depois do código (aal2).
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    const falta2fa = aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2'
    setPrecisa2fa(falta2fa)
    if (falta2fa) {
      setPerfil(null)
      setCarregando(false)
      return
    }
    const { data: p } = await supabase.from('profiles').select('id,nome,email,perfil,ativo').eq('id', s.user.id).maybeSingle()
    if (p && p.ativo) {
      const { data: perms } = await supabase.from('permissoes').select('*').eq('perfil', p.perfil)
      const mapa: Record<string, Record<Acao, boolean>> = {}
      for (const r of perms ?? []) mapa[r.modulo] = { ver: r.ver, criar: r.criar, editar: r.editar, excluir: r.excluir }
      setPermissoes(mapa)
      setPerfil(p as Perfil)
    } else {
      setPerfil(null)
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    if (!supabaseConfigurado) return
    supabase.auth.getSession().then(({ data }) => carregar(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'TOKEN_REFRESHED') {
        setSessao(s)
        return
      }
      // Evita chamar o Supabase dentro do callback (recomendação da biblioteca).
      setTimeout(() => carregar(s), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [carregar])

  const sair = useCallback(async (motivo?: string) => {
    if (motivo) sessionStorage.setItem('viploc-admin-aviso', motivo)
    await supabase.auth.signOut()
  }, [])

  // Expira a sessão por inatividade.
  const ultimo = useRef(0)
  useEffect(() => {
    if (!perfil) return
    ultimo.current = Date.now()
    const mexeu = () => (ultimo.current = Date.now())
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    eventos.forEach((e) => window.addEventListener(e, mexeu, { passive: true }))
    const t = setInterval(() => {
      if (Date.now() - ultimo.current > INATIVIDADE_MS) sair('Sua sessão expirou por inatividade. Entre de novo.')
    }, 30_000)
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, mexeu))
      clearInterval(t)
    }
  }, [perfil, sair])

  const pode = useCallback((m: Modulo, a: Acao = 'ver') => Boolean(permissoes[m]?.[a]), [permissoes])

  const valor = useMemo<Estado>(
    () => ({
      carregando, sessao, perfil, precisa2fa, pode, sair,
      gerencia: perfil?.perfil === 'administrador' || perfil?.perfil === 'gerente',
      recarregar: async () => carregar((await supabase.auth.getSession()).data.session),
    }),
    [carregando, sessao, perfil, precisa2fa, pode, sair, carregar],
  )
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}
