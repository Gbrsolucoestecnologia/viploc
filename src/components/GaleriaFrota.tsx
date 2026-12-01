import { motion } from 'framer-motion'
import { Camera, Play } from 'lucide-react'
import { useState } from 'react'
import { midiasFrota, type MidiaFrota } from '../data/motos'
import { Modal } from './Modal'
import { fadeUp, inView, stagger } from './motion'

// Fotos e vídeos reais da frota, com ampliação em tela cheia.
export function GaleriaFrota() {
  const [aberta, setAberta] = useState<MidiaFrota | null>(null)
  if (!midiasFrota.length) return null
  return (
    <div id="frota-galeria" className="mx-auto mt-14 max-w-7xl scroll-mt-24 px-4 sm:px-6">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h3 className="display text-[26px] not-italic sm:text-[30px]">
          Nossa <span className="gold-text pr-1">frota</span>
        </h3>
        <p className="text-[14px] text-muted">Fotos e vídeos reais das motos da nossa loja. Toque para ampliar.</p>
      </div>
      <motion.ul {...inView} variants={stagger(0.05, 0.06)} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
        {midiasFrota.map((m) => (
          <motion.li key={m.src} variants={fadeUp}>
            <button
              type="button"
              onClick={() => setAberta(m)}
              aria-label={`${m.tipo === 'video' ? 'Assistir ao vídeo' : 'Ampliar foto'}: ${m.legenda}`}
              className="glint group relative block aspect-[9/14] w-full overflow-hidden rounded-[22px] border border-line bg-panel text-left"
            >
              <img src={m.capa ?? m.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-night/90 via-transparent to-transparent" />
              <span className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gold/90 text-night shadow-[0_10px_30px_-8px_rgba(227,168,43,.7)] transition group-hover:scale-110">
                {m.tipo === 'video' ? <Play size={22} className="translate-x-0.5" fill="currentColor" /> : <Camera size={22} />}
              </span>
              <span className="absolute inset-x-3 bottom-3 text-[13px] font-semibold leading-snug text-text">{m.legenda}</span>
            </button>
          </motion.li>
        ))}
      </motion.ul>
      <Modal open={!!aberta} onClose={() => setAberta(null)} label={aberta?.legenda ?? 'Mídia da frota'} size="lg">
        {aberta && (
          <figure className="flex flex-col gap-3">
            {aberta.tipo === 'video' ? (
              <video src={aberta.src} poster={aberta.capa} controls autoPlay muted playsInline className="max-h-[75vh] w-full rounded-2xl bg-black object-contain" />
            ) : (
              <img src={aberta.src} alt={aberta.legenda} className="max-h-[75vh] w-full rounded-2xl object-contain" />
            )}
            <figcaption className="text-[15px] text-muted">{aberta.legenda}</figcaption>
          </figure>
        )}
      </Modal>
    </div>
  )
}
