import { GraduationCap, Lightbulb } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { DICAS } from '../lib/ajuda'
import { useAuth } from '../lib/auth'

// Dicas de uso do painel (lâmpada no topo). As da tela atual vêm primeiro;
// o número mostra as que a pessoa ainda não leu (guardado neste aparelho).
export function Dicas() {
  const { perfil, pode } = useAuth()
  const local = useLocation()
  const chave = `viploc-dicas-${perfil?.id ?? ''}`
  const [aberto, setAberto] = useState(false)
  const [lidas, setLidas] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(chave) ?? '[]') as string[])
    } catch {
      return new Set()
    }
  })
  const caixa = useRef<HTMLDivElement>(null)

  const dicas = useMemo(() => {
    const minhas = DICAS.filter((d) => !d.modulo || pode(d.modulo))
    const daTela = (d: (typeof DICAS)[number]) => !!d.rota && (d.rota === '/admin' ? local.pathname === '/admin' : local.pathname.startsWith(d.rota))
    return [...minhas.filter(daTela), ...minhas.filter((d) => !daTela(d))]
  }, [pode, local.pathname])
  const naoLidas = dicas.filter((d) => !lidas.has(d.id))

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('mousedown', fora)
    window.addEventListener('keydown', esc)
    // Abriu o painel: as dicas mostradas contam como lidas.
    const t = setTimeout(() => {
      const todas = new Set([...lidas, ...dicas.map((d) => d.id)])
      setLidas(todas)
      try {
        localStorage.setItem(chave, JSON.stringify([...todas]))
      } catch {
        /* sem armazenamento */
      }
    }, 1200)
    return () => {
      document.removeEventListener('mousedown', fora)
      window.removeEventListener('keydown', esc)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  return (
    <div ref={caixa} className="relative" data-tour="dicas">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-label={`Dicas de uso${naoLidas.length ? ` (${naoLidas.length} novas)` : ''}`}
        aria-expanded={aberto}
        title="Dicas de uso"
        className="relative flex size-11 items-center justify-center rounded-xl text-cinza hover:bg-white/5 hover:text-branco"
      >
        <Lightbulb size={19} />
        {naoLidas.length > 0 && (
          <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-info px-1 text-[10px] font-bold text-white">
            {naoLidas.length > 9 ? '9+' : naoLidas.length}
          </span>
        )}
      </button>
      {aberto && (
        <div className="fixed inset-x-3 top-[72px] z-50 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[400px] overflow-hidden rounded-2xl border border-borda-2 bg-painel shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-borda px-4 py-3">
            <span className="font-titulo font-bold">Dicas para usar melhor</span>
            <button
              type="button"
              onClick={() => {
                setAberto(false)
                window.dispatchEvent(new Event('viploc:tutorial'))
              }}
              className="flex min-h-9 items-center gap-1 text-[13px] text-ouro hover:underline"
            >
              <GraduationCap size={15} /> Rever o tutorial
            </button>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {dicas.map((d) => (
              <li key={d.id} className="flex gap-3 border-b border-borda px-4 py-3">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${lidas.has(d.id) ? 'bg-transparent' : 'bg-info'}`} />
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold">{d.titulo}</span>
                  <span className="block text-[13px] leading-relaxed text-cinza">{d.texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
