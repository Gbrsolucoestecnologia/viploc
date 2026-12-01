import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { conteudo } from '../lib/conteudo'

const CHAVE = 'viploc-intro'
const OURO = 'linear-gradient(135deg, #f5d97a, #d4af37 50%, #a8841f)'

// Robôs de busca e pré-visualizadores de link não veem a intro.
const ROBO = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|lighthouse|pagespeed|preview|embed/i

function deveMostrar() {
  if (location.pathname.startsWith(`${import.meta.env.BASE_URL}admin`) || location.hash.startsWith('#/admin')) return false
  if (ROBO.test(navigator.userAgent)) return false
  // Com ?intro no endereço, a abertura aparece sempre (útil pra revisar).
  if (new URLSearchParams(location.search).has('intro')) return true
  if (!conteudo.introAtiva) return false
  try {
    return sessionStorage.getItem(CHAVE) !== '1'
  } catch {
    return true
  }
}

// Partículas douradas deixadas pelo feixe (posições fixas = sem custo de cálculo).
const PARTICULAS = Array.from({ length: 26 }, (_, i) => ({
  x: 4 + i * 3.7 + ((i * 37) % 7) / 2,
  y: ((i * 53) % 21) - 10,
  t: ((i * 29) % 10) / 10,
  s: 2 + ((i * 17) % 3),
}))

// "A Chegada VIP" (≈3,2 s): farol no escuro → feixe de luz cruzando a tela →
// moldura se desenha → piloto aparece → VIP/LOC sobem → brilho metálico →
// subtítulo abre → barra completa → logo vai para o cabeçalho e a cortina abre.
// O site já está carregado por baixo, então a intro não atrasa nada.
export function Intro() {
  const reduce = useReducedMotion()
  const [aberta, setAberta] = useState(deveMostrar)
  const [saindo, setSaindo] = useState(false)
  const grupo = useRef<HTMLDivElement>(null)
  const [destino, setDestino] = useState({ x: 0, y: -40, scale: 0.6 })
  // Tamanho real da logo, para a moldura ser desenhada sem distorção.
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = grupo.current
    if (!el) return
    const medir = () => setTam({ w: el.offsetWidth, h: el.offsetHeight })
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [aberta])

  const marcarVista = () => {
    try {
      sessionStorage.setItem(CHAVE, '1')
    } catch {
      /* sem armazenamento: a intro só reaparece numa nova visita */
    }
  }

  // Saída: a logo encolhe em direção à logo do cabeçalho e a cortina abre.
  const sair = useCallback(() => {
    if (saindo) return
    marcarVista()
    const alvo = document.querySelector<HTMLImageElement>('header img')?.getBoundingClientRect()
    const atual = grupo.current?.getBoundingClientRect()
    if (alvo && atual && alvo.width > 0) {
      setDestino({
        x: alvo.left + alvo.width / 2 - (atual.left + atual.width / 2),
        y: alvo.top + alvo.height / 2 - (atual.top + atual.height / 2),
        scale: Math.max(0.15, alvo.width / atual.width),
      })
    }
    setSaindo(true)
    setTimeout(() => setAberta(false), reduce ? 350 : 500)
  }, [saindo, reduce])

  useEffect(() => {
    if (!aberta) return
    document.body.style.overflow = 'hidden'
    const t = setTimeout(sair, reduce ? 1600 : 2800)
    const onKey = (e: KeyboardEvent) => (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') && sair()
    // Se o painel desligou a intro, ela fecha assim que o conteúdo chega.
    const onConteudo = () => !conteudo.introAtiva && !new URLSearchParams(location.search).has('intro') && sair()
    window.addEventListener('keydown', onKey)
    window.addEventListener('viploc:conteudo', onConteudo)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('viploc:conteudo', onConteudo)
      document.body.style.overflow = ''
    }
  }, [aberta, sair, reduce])

  const curva = [0.2, 0.7, 0.2, 1] as const

  return (
    <AnimatePresence>
      {aberta && (
        <motion.div
          key="intro"
          role="dialog"
          aria-label="Abertura VIPLOC Motos. Toque para pular."
          onClick={sair}
          className="fixed inset-0 z-[100] cursor-pointer overflow-hidden"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          {/* Cortina: duas metades pretas que se abrem ao meio */}
          {(['esq', 'dir'] as const).map((lado) => (
            <motion.div
              key={lado}
              aria-hidden="true"
              className={`absolute inset-y-0 w-1/2 bg-[#080808] ${lado === 'esq' ? 'left-0' : 'right-0'}`}
              animate={saindo ? { x: lado === 'esq' ? '-100%' : '100%' } : { x: 0 }}
              transition={{ duration: reduce ? 0.3 : 0.45, ease: [0.7, 0, 0.3, 1] }}
            />
          ))}

          {!reduce && (
            <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0" animate={{ opacity: saindo ? 0 : 1 }} transition={{ duration: 0.2 }}>
              {/* 0,0–0,4 s: farol se aproximando no canto esquerdo */}
              <motion.div
                className="absolute top-1/2 -left-40 size-[420px] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(212,175,55,0.45),transparent)]"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: [0, 1, 0.25], scale: [0.6, 1, 1.2] }}
                transition={{ duration: 1.1, times: [0, 0.36, 1] }}
              />
              {/* 0,4–1,1 s: feixe de luz com rastro (motion blur) cruzando a tela */}
              <motion.div
                className="absolute top-1/2 left-0 h-[3px] w-[55vw] -translate-y-1/2"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(212,175,55,0.15) 40%, #f5d97a 92%, #fff)', boxShadow: '0 0 18px 4px rgba(212,175,55,0.55)', filter: 'blur(0.4px)' }}
                initial={{ x: '-60vw', opacity: 0 }}
                animate={{ x: '110vw', opacity: [0, 1, 1, 0] }}
                transition={{ delay: 0.4, duration: 0.7, ease: [0.55, 0, 0.45, 1], opacity: { delay: 0.4, duration: 0.7, times: [0, 0.1, 0.85, 1] } }}
              />
              {/* rastro que se dissolve em partículas finas */}
              {PARTICULAS.map((p, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full bg-[#f5d97a]"
                  style={{ left: `${p.x}%`, top: `calc(50% + ${p.y}px)`, width: p.s, height: p.s, boxShadow: '0 0 6px rgba(245,217,122,0.9)' }}
                  initial={{ opacity: 0, y: 0 }}
                  animate={{ opacity: [0, 1, 0], y: [0, -14 - p.s * 4] }}
                  transition={{ delay: 0.45 + (p.x / 100) * 0.62, duration: 0.7 + p.t * 0.5, ease: 'easeOut' }}
                />
              ))}
            </motion.div>
          )}

          {/* Logo */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
            <motion.div
              ref={grupo}
              className="relative w-[min(70vw,420px)]"
              animate={saindo ? { x: destino.x, y: destino.y, scale: destino.scale, opacity: 0 } : { x: 0, y: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.45, ease: [0.6, 0, 0.3, 1], opacity: { duration: 0.45, ease: [0.9, 0, 1, 1] } }}
            >
              {reduce ? (
                <motion.img src="/img/logo-viploc.webp" alt="VIPLOC — Locação de Motos" className="w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
              ) : (
                <>
                  {/* 1,1–1,8 s: moldura dourada se desenhando */}
                  {tam && (() => {
                    const m = Math.round(tam.w * 0.06)
                    return (
                      <svg className="pointer-events-none absolute overflow-visible" style={{ left: -m, top: -m }} width={tam.w + m * 2} height={tam.h + m * 2} aria-hidden="true">
                        <defs>
                          <linearGradient id="intro-ouro" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0" stopColor="#f5d97a" />
                            <stop offset="0.5" stopColor="#d4af37" />
                            <stop offset="1" stopColor="#a8841f" />
                          </linearGradient>
                        </defs>
                        <motion.rect
                          x="1" y="1" width={tam.w + m * 2 - 2} height={tam.h + m * 2 - 2} rx="16"
                          fill="none" stroke="url(#intro-ouro)" strokeWidth="1.6"
                          style={{ filter: 'drop-shadow(0 0 6px rgba(212,175,55,0.6))' }}
                          initial={{ pathLength: 0, opacity: 0 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{ delay: 1.1, duration: 0.7, ease: [0.45, 0, 0.25, 1], opacity: { delay: 1.1, duration: 0.1 } }}
                        />
                      </svg>
                    )
                  })()}

                  <div className="relative flex items-center gap-[4%]">
                    {/* Piloto/emblema: fade + escala 0,9 → 1 */}
                    <motion.img
                      src="/img/intro-emblema.webp"
                      alt=""
                      width={300}
                      height={260}
                      className="w-[34%] drop-shadow-[0_0_22px_rgba(212,175,55,0.4)]"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 1.15, duration: 0.65, ease: curva }}
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-[6%]">
                      {/* 1,8–2,4 s: VIP (dourado) e LOC (branco) sobem com máscara */}
                      <div className="flex items-end gap-[5%]">
                        <span className="relative block w-[52%] overflow-hidden">
                          <motion.img src="/img/intro-vip.webp" alt="VIP" width={340} height={157} className="block w-full" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ delay: 1.8, duration: 0.5, ease: curva }} />
                          {/* brilho metálico atravessando o VIP na diagonal */}
                          <motion.span
                            aria-hidden="true"
                            className="absolute inset-0 [mask-image:url(/img/intro-vip.webp)] [mask-size:100%_100%] [mask-repeat:no-repeat]"
                            style={{ background: 'linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.95) 50%, transparent 65%) no-repeat', backgroundSize: '250% 100%' }}
                            initial={{ backgroundPosition: '150% 0' }}
                            animate={{ backgroundPosition: '-60% 0' }}
                            transition={{ delay: 2.15, duration: 0.55, ease: 'easeInOut' }}
                          />
                        </span>
                        <span className="block w-[48%] overflow-hidden">
                          <motion.img src="/img/intro-loc.webp" alt="LOC" width={320} height={156} className="block w-full" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ delay: 1.95, duration: 0.5, ease: curva }} />
                        </span>
                      </div>
                      {/* 2,4–2,8 s: subtítulo com espaçamento abrindo */}
                      <motion.p
                        className="font-display text-[clamp(9px,2.6vw,13px)] font-extrabold whitespace-nowrap text-[#d4af37] uppercase italic [font-stretch:110%]"
                        initial={{ opacity: 0, letterSpacing: '0.1em' }}
                        animate={{ opacity: 1, letterSpacing: '0.35em' }}
                        transition={{ delay: 2.4, duration: 0.45, ease: 'easeOut' }}
                      >
                        Locação de motos
                      </motion.p>
                    </div>
                  </div>
                  {/* linha fina que se completa como uma barra de carregamento */}
                  <motion.div className="relative mt-[7%] h-px w-full overflow-hidden bg-white/10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.35, duration: 0.2 }}>
                    <motion.div className="h-full origin-left" style={{ background: OURO }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 2.45, duration: 0.4, ease: 'easeInOut' }} />
                  </motion.div>
                </>
              )}
            </motion.div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              sair()
            }}
            className="absolute right-[max(16px,env(safe-area-inset-right))] bottom-[max(16px,env(safe-area-inset-bottom))] min-h-11 rounded-full px-5 text-sm font-semibold text-[#bdbdbd] transition hover:text-[#f5d97a]"
          >
            Pular ›
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
