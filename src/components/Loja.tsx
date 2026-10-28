import { AnimatePresence, motion } from 'framer-motion'
import { Camera, ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { galeria } from '../config'
import { fadeUp, inView, stagger } from './motion'
import { SectionHeading } from './SectionHeading'

const comFoto = galeria.filter((g) => g.foto)

export function Loja() {
  const [aberta, setAberta] = useState<number | null>(null)

  return (
    <section id="a-loja" aria-labelledby="loja-titulo" className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6 lg:py-28">
      <SectionHeading
        eyebrow="A loja"
        title={
          <span id="loja-titulo">
            Chegou, assinou, <span className="gold-text pr-1">saiu rodando</span>
          </span>
        }
        text="Atendimento presencial, motos revisadas à pronta-entrega e a chave na sua mão no mesmo dia."
      />

      <motion.div {...inView} variants={stagger(0.05, 0.1)} className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:auto-rows-[250px]">
        {galeria.map((g, i) => {
          const grande = i === 0
          const cls = `shine group relative overflow-hidden rounded-2xl border border-gold-line bg-coal sm:rounded-3xl ${
            grande ? 'aspect-[16/10] lg:aspect-auto' : i === 3 ? 'aspect-[2/1] lg:aspect-auto' : 'aspect-square lg:aspect-auto'
          }`
          return (
            <motion.figure key={g.titulo} variants={fadeUp} className={`m-0 ${grande ? 'col-span-2 lg:row-span-2' : ''} ${i === 3 ? 'col-span-2' : ''}`}>
              {g.foto ? (
                <button
                  type="button"
                  onClick={() => setAberta(comFoto.indexOf(g))}
                  aria-label={`Ampliar foto: ${g.titulo}`}
                  className={`${cls} block h-full w-full cursor-zoom-in`}
                >
                  <img src={g.foto} alt={g.alt} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <span className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
                  <span className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 text-left text-sm font-bold sm:text-base">
                    {g.titulo}
                    <Expand size={18} className="shrink-0 text-gold opacity-0 transition group-hover:opacity-100" />
                  </span>
                </button>
              ) : (
                <div className={`${cls} h-full w-full`}>
                  <div className="absolute inset-3 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-2 p-2 text-center text-muted">
                    <Camera size={26} className="text-gold" />
                    <span className="text-sm font-semibold">{g.titulo}</span>
                    <span className="text-xs">[Foto em breve]</span>
                  </div>
                </div>
              )}
            </motion.figure>
          )
        })}
      </motion.div>

      <AnimatePresence>{aberta !== null && <Lightbox inicio={aberta} onClose={() => setAberta(null)} />}</AnimatePresence>
    </section>
  )
}

function Lightbox({ inicio, onClose }: { inicio: number; onClose: () => void }) {
  const [i, setI] = useState(inicio)
  const fechar = useRef<HTMLButtonElement>(null)
  const total = comFoto.length
  const ir = useCallback((d: number) => setI((v) => (v + d + total) % total), [total])
  const foto = comFoto[i]

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    fechar.current?.focus()
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') ir(1)
      if (e.key === 'ArrowLeft') ir(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      anterior?.focus()
    }
  }, [onClose, ir])

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto: ${foto.titulo}`}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/95 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <AnimatePresence mode="wait">
        <motion.figure
          key={foto.foto}
          className="m-0 flex max-h-full max-w-5xl flex-col items-center gap-3"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.25 }}
          onClick={(e) => e.stopPropagation()}
        >
          <img src={foto.foto} alt={foto.alt} className="max-h-[78vh] w-auto rounded-2xl border border-gold-line object-contain" />
          <figcaption className="text-center font-semibold text-text-2">
            {foto.titulo} <span className="text-muted">· {i + 1}/{total}</span>
          </figcaption>
        </motion.figure>
      </AnimatePresence>

      <button
        ref={fechar}
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="absolute top-4 right-4 flex size-12 items-center justify-center rounded-full border border-line-2 bg-ink text-text transition hover:border-gold"
      >
        <X size={22} />
      </button>
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => (e.stopPropagation(), ir(-1))}
            aria-label="Foto anterior"
            className="absolute left-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-line-2 bg-ink text-text transition hover:border-gold"
          >
            <ChevronLeft size={24} />
          </button>
          <button
            type="button"
            onClick={(e) => (e.stopPropagation(), ir(1))}
            aria-label="Próxima foto"
            className="absolute right-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-line-2 bg-ink text-text transition hover:border-gold"
          >
            <ChevronRight size={24} />
          </button>
        </>
      )}
    </motion.div>
  )
}
