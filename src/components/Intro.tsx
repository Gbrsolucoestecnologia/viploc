import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { config } from '../config'

const CHAVE = 'viploc-intro'
const DURACAO = 3400 // ms até sair sozinha

function jaViuNaSessao() {
  // Com ?intro no endereço, a abertura aparece sempre (útil pra revisar).
  if (new URLSearchParams(window.location.search).has('intro')) return false
  try {
    return sessionStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

// Abertura cinematográfica: logo surge, um feixe de luz percorre a logomarca,
// a foto da loja entra com profundidade e aparece a frase. Uma vez por sessão.
// O site já está carregado por baixo, então a abertura não atrasa nada.
// Se o aparelho pede menos movimento, a abertura continua aparecendo, mas só
// com transições de opacidade (o MotionConfig do App desliga zoom e deslocamento).
export function Intro() {
  const [aberta, setAberta] = useState(() => !jaViuNaSessao())

  const fechar = useCallback((irParaMotos = false) => {
    try {
      sessionStorage.setItem(CHAVE, '1')
    } catch {
      /* sem armazenamento: a abertura só reaparece numa nova visita */
    }
    setAberta(false)
    if (irParaMotos) document.getElementById('motos')?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    if (!aberta) return
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => fechar(), DURACAO)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [aberta, fechar])

  return (
    <AnimatePresence>
      {aberta && (
        <motion.div
          key="intro"
          role="dialog"
          aria-label="Abertura VIPLOC Motos"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-ink"
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.6, ease: [0.7, 0, 0.3, 1] }}
        >
          {/* foto entrando com profundidade */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ transformOrigin: '50% 100%' }}
            initial={{ opacity: 0, scale: 1.75, x: '6%', filter: 'blur(10px)' }}
            animate={{ opacity: 0.38, scale: 1.45, x: '0%', filter: 'blur(1px)' }}
            transition={{ duration: 2.2, delay: 0.3, ease: [0.16, 0.8, 0.3, 1] }}
          >
            <img src={config.hero.imagem} alt="" className="h-full w-full object-cover object-[50%_100%]" />
          </motion.div>
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,transparent,#050505_85%)]" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink to-transparent" />

          <div className="relative flex w-[min(640px,86vw)] flex-col items-center gap-7 text-center">
            <motion.div
              className="relative w-full"
              initial={{ opacity: 0, scale: 0.9, filter: 'blur(12px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.9, delay: 0.15, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <img src="img/logo-viploc.webp" alt="VIPLOC — Locação de Motos" width={1118} height={360} className="w-full drop-shadow-[0_0_40px_rgba(227,168,43,0.35)]" />
              {/* feixe de luz recortado no formato da logo */}
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 [mask-image:url(img/logo-viploc.webp)] [mask-size:100%_100%] [mask-repeat:no-repeat] bg-[linear-gradient(105deg,transparent_38%,rgba(255,255,255,0.95)_50%,transparent_62%)] bg-[length:260%_100%] bg-no-repeat"
                initial={{ backgroundPosition: '160% 0' }}
                animate={{ backgroundPosition: '-60% 0' }}
                transition={{ duration: 0.9, delay: 0.95, ease: 'easeInOut' }}
              />
            </motion.div>

            <motion.div
              aria-hidden="true"
              className="h-px w-2/3 origin-center bg-gradient-to-r from-transparent via-gold to-transparent"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 1.2, ease: [0.2, 0.7, 0.2, 1] }}
            />

            <motion.p
              className="display text-[clamp(22px,4.2vw,38px)] text-text"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.45 }}
            >
              {config.intro.frase}
            </motion.p>

            <motion.button
              type="button"
              onClick={() => fechar(true)}
              className="btn-gold"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 1.75 }}
            >
              Conheça nossas motos <ArrowRight size={18} />
            </motion.button>
          </div>

          <button
            type="button"
            onClick={() => fechar()}
            className="absolute right-[max(16px,env(safe-area-inset-right))] bottom-[max(16px,env(safe-area-inset-bottom))] min-h-11 rounded-full border border-line-2 bg-ink/50 px-5 text-sm font-bold text-text-2 backdrop-blur transition hover:border-gold hover:text-text"
          >
            Pular
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
