import { AnimatePresence, motion } from 'framer-motion'
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { Moto } from '../data/motos'
import { nomeMoto } from '../data/motos'

// Fotos de uma moto com troca suave. Sem fotos, mostra o espaço reservado.
export function MotoFoto({ moto, className = '', controles = true }: { moto: Moto; className?: string; controles?: boolean }) {
  const [i, setI] = useState(0)
  const total = moto.fotos.length

  if (!total) {
    return (
      <div className={`relative flex items-center justify-center bg-[radial-gradient(70%_60%_at_50%_100%,rgba(227,168,43,0.18),transparent),linear-gradient(180deg,#1c1c20,#111113)] ${className}`}>
        <div className="flex flex-col items-center gap-2 text-muted">
          <span className="flex size-14 items-center justify-center rounded-full border border-dashed border-line-2 text-gold">
            <Camera size={24} />
          </span>
          <span className="text-sm font-semibold">Foto da moto</span>
        </div>
      </div>
    )
  }

  const ir = (d: number) => setI((v) => (v + d + total) % total)

  return (
    <div className={`group/foto relative overflow-hidden bg-graphite ${className}`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.img
          key={moto.fotos[i]}
          src={moto.fotos[i]}
          alt={`${nomeMoto(moto)} — foto ${i + 1} de ${total}`}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        />
      </AnimatePresence>
      {controles && total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => (e.stopPropagation(), ir(-1))}
            aria-label="Foto anterior"
            className="absolute top-1/2 left-2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-ink/70 text-text opacity-100 backdrop-blur transition sm:opacity-0 sm:group-hover/foto:opacity-100"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={(e) => (e.stopPropagation(), ir(1))}
            aria-label="Próxima foto"
            className="absolute top-1/2 right-2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-ink/70 text-text opacity-100 backdrop-blur transition sm:opacity-0 sm:group-hover/foto:opacity-100"
          >
            <ChevronRight size={20} />
          </button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
            {moto.fotos.map((f, k) => (
              <span key={f} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-5 bg-gold' : 'w-1.5 bg-white/50'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
