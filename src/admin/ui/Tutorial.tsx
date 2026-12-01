import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PASSOS } from '../lib/ajuda'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

type Caixa = { top: number; left: number; width: number; height: number }
const CHAVE = (id: string) => `viploc-tutorial-${id}`

// Primeiro elemento visível com data-tour="alvo".
function alvoVisivel(alvo?: string): HTMLElement | null {
  if (!alvo) return null
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${alvo}"]`))) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return el
  }
  return null
}

// Tutorial geral do painel: aparece sozinho no primeiro acesso de cada usuário
// e pode ser revisto pelo botão de dicas (evento "viploc:tutorial").
export function Tutorial() {
  const { perfil, pode } = useAuth()
  const [aberto, setAberto] = useState(false)
  const [i, setI] = useState(0)
  const [caixa, setCaixa] = useState<Caixa | null>(null)
  const [largura, setLargura] = useState(() => window.innerWidth)
  const cartao = useRef<HTMLDivElement>(null)
  const passos = useMemo(() => PASSOS.filter((p) => !p.modulo || pode(p.modulo)), [pode])
  const passo = passos[Math.min(i, passos.length - 1)]

  // Primeiro acesso: guardado no cadastro do usuário (vale em qualquer aparelho).
  useEffect(() => {
    if (!perfil) return
    let vivo = true
    supabase.from('profiles').select('tutorial_visto_em').eq('id', perfil.id).maybeSingle().then(({ data, error }) => {
      if (!vivo) return
      if (error) {
        // Banco ainda sem a coluna: usa a memória do navegador.
        try {
          if (!localStorage.getItem(CHAVE(perfil.id))) setAberto(true)
        } catch {
          /* sem armazenamento: não abre sozinho */
        }
        return
      }
      if (!data?.tutorial_visto_em) setAberto(true)
    })
    return () => {
      vivo = false
    }
  }, [perfil])

  useEffect(() => {
    const abrir = () => {
      setI(0)
      setAberto(true)
    }
    window.addEventListener('viploc:tutorial', abrir)
    return () => window.removeEventListener('viploc:tutorial', abrir)
  }, [])

  const concluir = useCallback(async () => {
    setAberto(false)
    if (!perfil) return
    try {
      localStorage.setItem(CHAVE(perfil.id), '1')
    } catch {
      /* sem armazenamento */
    }
    await supabase.rpc('tutorial_concluido', { p_visto: true })
  }, [perfil])

  // Posição do destaque (recalcula ao trocar de passo, redimensionar ou rolar).
  useLayoutEffect(() => {
    if (!aberto) return
    const medir = () => {
      setLargura(window.innerWidth)
      const el = alvoVisivel(passo?.alvo)
      if (!el) return setCaixa(null)
      const r = el.getBoundingClientRect()
      setCaixa({ top: r.top, left: r.left, width: r.width, height: r.height })
    }
    alvoVisivel(passo?.alvo)?.scrollIntoView({ block: 'nearest' })
    medir()
    window.addEventListener('resize', medir)
    window.addEventListener('scroll', medir, true)
    return () => {
      window.removeEventListener('resize', medir)
      window.removeEventListener('scroll', medir, true)
    }
  }, [aberto, passo])

  useEffect(() => {
    if (!aberto) return
    cartao.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') concluir()
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, passos.length - 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [aberto, concluir, passos.length, i])

  if (!aberto || !passo) return null
  const ultimo = i >= passos.length - 1
  const W = Math.min(420, largura - 32)
  // Ao lado do menu lateral, abaixo do topo ou, sem alvo/no celular, centralizado embaixo.
  let estilo: React.CSSProperties
  if (caixa && largura >= 1024) {
    if (caixa.left < 280) {
      estilo = { left: caixa.left + caixa.width + 18, top: Math.max(16, Math.min(caixa.top - 24, window.innerHeight - 440)), width: W }
    } else {
      estilo = { left: Math.max(16, Math.min(caixa.left + caixa.width - W, largura - W - 16)), top: caixa.top + caixa.height + 14, width: W }
    }
  } else {
    // Tablet/celular: o cartão fica na metade da tela oposta ao destaque, para não cobri-lo.
    const lateral: React.CSSProperties = largura >= 640 ? { left: (largura - W) / 2, width: W } : { left: 16, right: 16 }
    const alvoEmbaixo = !!caixa && caixa.top + caixa.height / 2 > window.innerHeight / 2
    if (alvoEmbaixo) estilo = { ...lateral, top: 16, maxHeight: Math.max(240, (caixa?.top ?? 0) - 32) }
    else if (caixa) estilo = { ...lateral, bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))', maxHeight: Math.max(240, window.innerHeight - caixa.top - caixa.height - 32) }
    else if (largura >= 640) estilo = { ...lateral, top: '50%', transform: 'translateY(-50%)' }
    else estilo = { ...lateral, bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' }
  }

  return (
    <div className="fixed inset-0 z-[80]" role="presentation">
      {caixa ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-ouro transition-all duration-300"
          style={{ top: caixa.top - 6, left: caixa.left - 6, width: caixa.width + 12, height: caixa.height + 12, boxShadow: '0 0 0 9999px rgba(0,0,0,.74)' }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-black/75" />
      )}
      <div
        ref={cartao}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-titulo"
        className="fixed max-h-[80dvh] overflow-y-auto rounded-2xl border border-ouro/40 bg-painel p-5 shadow-2xl outline-none"
        style={estilo}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-[12px] font-semibold text-ouro">Tutorial · {i + 1} de {passos.length}</span>
          <button type="button" onClick={concluir} className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-[13px] text-cinza-2 hover:text-branco" aria-label="Pular o tutorial">
            Pular <X size={15} />
          </button>
        </div>
        <h2 id="tutorial-titulo" className="font-titulo text-[20px] font-extrabold leading-tight">{passo.titulo}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-branco">{passo.oQue}</p>
        <p className="mt-3 text-[13px] font-semibold text-ouro-claro">Para que serve</p>
        <p className="text-[14px] leading-relaxed text-cinza">{passo.praQue}</p>
        <p className="mt-3 text-[13px] font-semibold text-ouro-claro">O que dá para fazer</p>
        <ul className="mt-1 flex flex-col gap-1 text-[14px] text-cinza">
          {passo.podeFazer.map((t) => (
            <li key={t} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-ouro" />{t}</li>
          ))}
        </ul>
        <div className="mt-4 flex gap-1" aria-hidden="true">
          {passos.map((p, k) => <span key={p.id} className={`h-1 flex-1 rounded-full ${k <= i ? 'bg-ouro' : 'bg-borda-2'}`} />)}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" disabled={i === 0} onClick={() => setI(i - 1)}><ArrowLeft size={15} /> Anterior</button>
          {ultimo ? (
            <button type="button" className="botao-ouro min-h-10 px-4 text-[13px]" onClick={concluir}><Check size={15} /> Concluir</button>
          ) : (
            <button type="button" className="botao-ouro min-h-10 px-4 text-[13px]" onClick={() => setI(i + 1)}>Próximo <ArrowRight size={15} /></button>
          )}
        </div>
      </div>
    </div>
  )
}
