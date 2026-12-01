import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Gauge } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { brl } from '../config'
import { disponivel, motos } from '../data/motos'
import { planosDaMoto } from '../data/planos'
import { useAcoes } from './acoes'
import { fadeUp, inView, stagger } from './motion'
import { GaleriaFrota } from './GaleriaFrota'
import { MotoFoto } from './MotoFoto'
import { SectionHeading } from './SectionHeading'
import { StatusMoto } from './StatusMoto'

// Carrossel da frota: rolagem com encaixe (toque e arraste), setas e indicadores.
export function Frota() {
  const { alugar, verMoto } = useAcoes()
  const trilho = useRef<HTMLDivElement>(null)
  const [ativo, setAtivo] = useState(0)
  const [inicio, setInicio] = useState(true)
  const [fim, setFim] = useState(false)
  const arrasto = useRef<{ x: number; scroll: number; moveu: boolean } | null>(null)

  useEffect(() => {
    const el = trilho.current
    if (!el) return
    const onScroll = () => {
      const cards = Array.from(el.children) as HTMLElement[]
      const centro = el.scrollLeft + 24
      let idx = 0
      cards.forEach((c, k) => {
        if (c.offsetLeft - el.offsetLeft <= centro) idx = k
      })
      setAtivo(idx)
      setInicio(el.scrollLeft < 8)
      setFim(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8)
    }
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const irPara = (k: number) => {
    const el = trilho.current
    const card = el?.children[k] as HTMLElement | undefined
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: 'smooth' })
  }

  // Arrastar com o mouse no desktop (no toque, a rolagem nativa já resolve).
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !trilho.current) return
    arrasto.current = { x: e.clientX, scroll: trilho.current.scrollLeft, moveu: false }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current
    if (!a || !trilho.current) return
    const dx = e.clientX - a.x
    if (Math.abs(dx) > 5) {
      a.moveu = true
      trilho.current.style.scrollSnapType = 'none'
      trilho.current.scrollLeft = a.scroll - dx
    }
  }
  const onUp = () => {
    const a = arrasto.current
    arrasto.current = null
    if (!a || !trilho.current) return
    trilho.current.style.scrollSnapType = ''
    if (a.moveu) {
      irPara(ativo + (trilho.current.scrollLeft > a.scroll ? 1 : 0))
      // evita que o clique de fim de arrasto abra o card
      const bloquear = (ev: Event) => (ev.stopPropagation(), ev.preventDefault())
      window.addEventListener('click', bloquear, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', bloquear, { capture: true }), 50)
    }
  }

  return (
    <section id="motos" aria-labelledby="motos-titulo" className="relative py-20 lg:py-28">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 sm:px-6">
        <SectionHeading
          id="motos-titulo"
          eyebrow="Nossa frota"
          title={
            <>
              Escolha a <span className="gold-text pr-1">sua moto</span>
            </>
          }
          text="Veja os modelos, a disponibilidade de cada um e o valor semanal. Toque no card pra ver os detalhes."
        />

        <div className="flex items-center justify-between gap-4">
          <div className="flex gap-1.5" role="tablist" aria-label="Posição no carrossel">
            {motos.map((m, k) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={k === ativo}
                aria-label={`Ir para a moto ${k + 1}`}
                onClick={() => irPara(k)}
                className="flex h-11 items-center"
              >
                <span className={`block h-1.5 rounded-full transition-all duration-300 ${k === ativo ? 'w-8 bg-gold' : 'w-3 bg-line-2 hover:bg-muted'}`} />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => irPara(Math.max(0, ativo - 1))}
              disabled={inicio}
              aria-label="Motos anteriores"
              className="flex size-12 items-center justify-center rounded-full border border-line-2 text-text transition hover:border-gold disabled:opacity-35"
            >
              <ArrowLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => irPara(Math.min(motos.length - 1, ativo + 1))}
              disabled={fim}
              aria-label="Próximas motos"
              className="flex size-12 items-center justify-center rounded-full border border-line-2 text-text transition hover:border-gold disabled:opacity-35"
            >
              <ArrowRight size={20} />
            </button>
          </div>
        </div>
      </div>

      <motion.div
        ref={trilho}
        {...inView}
        variants={stagger(0.05, 0.1)}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
        className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-4 pb-6 sm:px-6 lg:px-[max(24px,calc((100vw-80rem)/2+24px))] [scroll-padding-inline:16px] sm:[scroll-padding-inline:24px] lg:[scroll-padding-inline:max(24px,calc((100vw-80rem)/2+24px))]"
      >
        {motos.map((m) => {
          const ok = disponivel(m)
          const planos = planosDaMoto(m.id)
          return (
            <motion.article
              key={m.id}
              variants={fadeUp}
              className="card glint group flex w-[min(86vw,360px)] shrink-0 snap-start flex-col transition-[border-color,box-shadow] duration-300 hover:border-gold/50 hover:shadow-[0_30px_70px_-30px_rgba(227,168,43,0.45)]"
            >
              <button
                type="button"
                onClick={() => verMoto(m.id)}
                className="relative block overflow-hidden rounded-t-[26px] text-left"
                aria-label={`Ver detalhes: ${m.marca} ${m.modelo}`}
              >
                <MotoFoto moto={m} controles={false} className="aspect-[4/3] transition-transform duration-700 group-hover:scale-[1.04]" />
                <span className="absolute top-3 left-3">
                  <StatusMoto moto={m} />
                </span>
              </button>
              <div className="flex flex-1 flex-col gap-4 p-6">
                <div>
                  <p className="text-[13px] font-bold uppercase tracking-wider text-muted">{m.marca}</p>
                  <h3 className="display mt-1 text-[24px] not-italic">{m.modelo}</h3>
                </div>
                <div className="flex flex-wrap gap-2 text-[13px] font-semibold text-text-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-panel-2 px-3 py-1.5">
                    <Gauge size={14} className="text-gold" /> {m.cilindrada ? `${m.cilindrada} cc` : '[cilindrada]'}
                  </span>
                  {m.caracteristicas.slice(0, 2).map((c, k) => (
                    <span key={k} className="rounded-full bg-panel-2 px-3 py-1.5">
                      {c}
                    </span>
                  ))}
                </div>
                <p className="line-clamp-2 text-[15px] leading-relaxed text-muted">{m.descricao}</p>
                <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-wider text-muted">Semanal, a partir de</p>
                    <p className="display mt-1 text-[24px] not-italic text-gold">{brl(m.precoSemanal)}</p>
                  </div>
                  <p className="text-right text-[12px] font-semibold text-muted">
                    {planos.length} {planos.length === 1 ? 'plano' : 'planos'}
                  </p>
                </div>
                <div className="grid grid-cols-[auto_1fr] gap-2">
                  <button type="button" onClick={() => verMoto(m.id)} className="btn-ghost min-h-12 px-4 text-[12px]">
                    Detalhes
                  </button>
                  <button
                    type="button"
                    onClick={() => alugar({ motoId: m.id })}
                    disabled={!ok}
                    className="btn-gold min-h-12 px-4 text-[12px] disabled:cursor-not-allowed disabled:bg-panel-2 disabled:text-muted disabled:shadow-none"
                  >
                    {ok ? 'Alugar esta moto' : 'Indisponível'}
                  </button>
                </div>
              </div>
            </motion.article>
          )
        })}
      </motion.div>
      <GaleriaFrota />
    </section>
  )
}
