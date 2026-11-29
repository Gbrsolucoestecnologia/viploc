import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { config, dataDaFesta, linkWhats, alvoLink, preenchido } from '../config'
import { baixarAgenda } from '../lib/ics'
import { Borboleta } from './Borboleta'

export function Secao({ id, titulo, children }: { id?: string; titulo?: ReactNode; children: ReactNode }) {
  return (
    <motion.section id={id} className="mx-auto w-full max-w-md px-4 py-7"
      initial={{ opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: .7, ease: 'easeOut' }}>
      {titulo && <h2 className="mb-4 text-center font-script text-5xl leading-tight text-lilas-escuro">{titulo}</h2>}
      {children}
    </motion.section>
  )
}

// ---------------- CABEÇALHO ----------------
export function Cabecalho() {
  return (
    <header className="mx-auto flex max-w-md flex-col items-center px-4 pb-4 pt-10 text-center">
      <div className="relative">
        <div className="pulsar relative h-56 w-56 overflow-hidden rounded-full border-[6px] border-white">
          <img src={config.fotoCabecalho} alt={`Foto da ${config.crianca}`} className="h-full w-full object-cover object-[50%_35%]" fetchPriority="high" />
        </div>
        {/* moldura de flores e borboletas */}
        {[['-left-3 top-6', '🌸', 'text-4xl'], ['-right-2 bottom-4', '🌷', 'text-4xl'], ['left-2 -bottom-2', '🌺', 'text-3xl'], ['right-6 -top-2', '🌸', 'text-2xl']].map(([pos, e, t]) => (
          <span key={pos} className={`absolute ${pos} ${t} drop-shadow`} aria-hidden>{e}</span>
        ))}
        <div className="absolute -right-8 top-10"><Borboleta tamanho={44} /></div>
        <div className="absolute -left-9 bottom-14"><Borboleta tamanho={34} velocidade={0.34} /></div>
      </div>
      <h1 className="texto-degrade mt-2 px-4 pt-6 pb-2 font-script text-8xl leading-[1.15]">{config.crianca}</h1>
      <p className="text-sm font-semibold tracking-widest text-lilas-escuro/80 uppercase">{config.nomeCompleto}</p>
      <p className="mt-1 text-2xl font-bold tracking-wide text-rosa-forte">{config.idade}</p>
      <p className="mt-4 text-[17px] leading-relaxed text-uva/90">
        Uma pequena borboleta está completando seu primeiro voo! Venha celebrar comigo no <strong>Jardim das Borboletas</strong> 🌸
      </p>
    </header>
  )
}

// ---------------- CONTAGEM ----------------
export function Contagem() {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => { const i = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(i) }, [])
  const festa = dataDaFesta()
  const diff = festa.getTime() - agora
  const mesmoDia = new Date(agora).toDateString() === festa.toDateString()

  if (diff <= 0 || mesmoDia) {
    return (
      <Secao>
        <div className="vidro rounded-3xl p-6 text-center">
          <p className="font-script text-6xl text-rosa-forte">{diff > -12 * 3600_000 ? 'É hoje! 🎉' : 'Foi lindo! 💜'}</p>
        </div>
      </Secao>
    )
  }
  const s = Math.floor(diff / 1000)
  const itens = [[Math.floor(s / 86400), 'dias'], [Math.floor(s / 3600) % 24, 'horas'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'seg']] as const
  return (
    <Secao titulo="Falta pouquinho">
      <div className="grid grid-cols-4 gap-2">
        {itens.map(([v, l], i) => (
          <div key={l} className="vidro relative rounded-2xl px-1 pb-3 pt-4 text-center">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-lg" aria-hidden>{i % 2 ? '🌸' : '🦋'}</span>
            <div className="text-3xl font-bold tabular-nums text-lilas-escuro">{String(v).padStart(2, '0')}</div>
            <div className="text-xs font-semibold uppercase tracking-wider text-rosa-forte">{l}</div>
          </div>
        ))}
      </div>
    </Secao>
  )
}

// ---------------- INFORMAÇÕES ----------------
export function Informacoes() {
  const festa = dataDaFesta()
  const semana = festa.toLocaleDateString('pt-BR', { weekday: 'long' })
  const cards = [
    { icone: '📅', titulo: 'Data', texto: config.data, sub: semana },
    { icone: '⏰', titulo: 'Horário', texto: `A partir das ${config.horario.replace(':', 'h')}`, sub: 'chegue com calma 💕' },
    { icone: '📍', titulo: 'Local', texto: config.local, sub: config.endereco },
    { icone: '🦋', titulo: 'Tema', texto: 'Jardim das Borboletas', sub: 'rosa e lilás 💜' },
  ]
  return (
    <Secao titulo="Onde e quando">
      <div className="grid gap-3">
        {cards.map((c) => (
          <div key={c.titulo} className="vidro flex items-center gap-4 rounded-3xl p-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-rosa-claro to-lilas/60 text-2xl">{c.icone}</span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-rosa-forte">{c.titulo}</p>
              <p className="text-lg font-bold">{c.texto}</p>
              <p className="text-sm text-uva/75 first-letter:uppercase">{c.sub}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <a className="botao-claro" href={preenchido(config.googleMaps) ? config.googleMaps : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(config.endereco + ', Fortaleza - CE')}`} target="_blank" rel="noreferrer">🗺️ Google Maps</a>
        <a className="botao-claro" href={preenchido(config.waze) ? config.waze : `https://waze.com/ul?q=${encodeURIComponent(config.endereco + ', Fortaleza - CE')}&navigate=yes`} target="_blank" rel="noreferrer">🚗 Waze</a>
      </div>
      <button className="botao mt-3 w-full" onClick={baixarAgenda}>📆 Adicionar à agenda</button>
    </Secao>
  )
}

// ---------------- PISCINA ----------------
export function Piscina() {
  const itens = ['Traje de banho 👙🩳', 'Toalha 🧺', 'Protetor solar ☀️', 'Boia ou colete para os pequenos 🛟', 'Uma muda de roupa extra 👕']
  return (
    <Secao>
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#CDEBFA] via-[#E9DAF3] to-rosa-claro p-6 shadow-lg shadow-lilas/30">
        <div className="absolute -right-4 -top-4 text-7xl opacity-30" aria-hidden>🏊</div>
        <p className="text-sm font-bold uppercase tracking-wider text-sky-600">Espaço com piscina</p>
        <h3 className="mt-1 text-2xl font-bold">Vai ter piscina! 💦</h3>
        <p className="mt-1 font-semibold text-uva/85">Não esqueça de levar:</p>
        <ul className="mt-3 space-y-2">
          {itens.map((i) => (
            <li key={i} className="flex items-center gap-2 rounded-2xl bg-white/70 px-3 py-2 font-semibold">
              <span className="text-rosa-forte">✓</span>{i}
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-2xl border-2 border-dashed border-rosa bg-white/60 p-3 text-center text-sm font-bold text-rosa-forte">
          Crianças na piscina somente acompanhadas de um adulto 💕
        </p>
      </div>
    </Secao>
  )
}

// ---------------- LIGHTBOX ----------------
function Lightbox({ fotos, inicio, fechar }: { fotos: { src: string; alt: string }[]; inicio: number; fechar: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollTo({ left: inicio * ref.current.clientWidth })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('keydown', esc); document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [inicio, fechar])
  return (
    <motion.div className="fixed inset-0 z-[90] bg-uva/95" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div ref={ref} className="sem-scroll flex h-full snap-x snap-mandatory overflow-x-auto">
        {fotos.map((f) => (
          <div key={f.src} className="grid h-full w-full shrink-0 snap-center place-items-center p-3" onClick={fechar}>
            <img src={f.src} alt={f.alt} className="max-h-full max-w-full rounded-2xl object-contain" />
          </div>
        ))}
      </div>
      <button onClick={fechar} className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/90 text-xl font-bold text-uva" aria-label="Fechar">✕</button>
    </motion.div>
  )
}

export function Galeria() {
  const [aberta, setAberta] = useState<number | null>(null)
  const fotos = config.galeriaLocal
  if (!fotos.length) return null
  return (
    <Secao titulo="O nosso jardim">
      <div className="sem-scroll -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
        {fotos.map((f, i) => (
          <button key={f.src} onClick={() => setAberta(i)} className={`${fotos.length > 1 ? 'w-[85%]' : 'w-full'} shrink-0 snap-center overflow-hidden rounded-3xl border-4 border-white shadow-lg shadow-lilas/30`}>
            <img src={f.src} alt={f.alt} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
          </button>
        ))}
      </div>
      <p className="mt-2 text-center text-sm text-uva/70">{fotos.length > 1 ? 'Arraste para o lado · toque para ampliar' : 'Toque para ampliar'}</p>
      <AnimatePresence>{aberta !== null && <Lightbox fotos={fotos} inicio={aberta} fechar={() => setAberta(null)} />}</AnimatePresence>
    </Secao>
  )
}

// ---------------- MEU PRIMEIRO ANO ----------------
export function PrimeiroAno() {
  if (!config.primeiroAno.ativo) return null
  return (
    <Secao titulo="Meu primeiro ano">
      <ol className="relative space-y-6 before:absolute before:left-1/2 before:top-0 before:h-full before:w-0.5 before:-translate-x-1/2 before:bg-[repeating-linear-gradient(#C8A2D8_0_6px,transparent_6px_12px)]">
        {config.primeiroAno.fotos.map((f, i) => (
          <motion.li key={f.mes} initial={{ opacity: 0, x: i % 2 ? 30 : -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
            className={`relative flex items-center gap-3 ${i % 2 ? 'flex-row-reverse text-right' : ''}`}>
            <div className="w-[calc(50%-1.5rem)]">
              <div className="aspect-square overflow-hidden rounded-[45%_55%_50%_50%/55%_45%_55%_45%] border-4 border-white shadow-md shadow-lilas/40">
                <img src={f.src} alt={`${f.mes} ${f.mes === 1 ? 'mês' : 'meses'}`} loading="lazy" className="h-full w-full object-cover" />
              </div>
            </div>
            <span className="z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-rosa to-lilas-escuro text-sm font-bold text-white">{f.mes}</span>
            <div className="w-[calc(50%-1.5rem)]">
              <p className="font-script text-3xl text-rosa-forte">{f.mes} {f.mes === 1 ? 'mês' : 'meses'}</p>
              {f.legenda && <p className="text-sm">{f.legenda}</p>}
            </div>
          </motion.li>
        ))}
      </ol>
    </Secao>
  )
}

// ---------------- RODAPÉ ----------------
export function Rodape() {
  return (
    <footer className="mx-auto max-w-md px-4 pb-28 pt-6 text-center">
      <Borboleta tamanho={50} className="mx-auto" />
      <p className="mt-3 font-script text-4xl text-lilas-escuro">Esperamos você para voar com a gente! 🦋💕</p>
      <p className="mt-3 font-semibold text-rosa-forte">{preenchido(config.confirmarAte) ? `Por favor, confirme até ${config.confirmarAte}` : 'Por favor, confirme sua presença 💜'}</p>
    </footer>
  )
}

export function BotoesFlutuantes({ som, alternarSom }: { som: boolean; alternarSom: () => void }) {
  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-50 flex flex-col gap-3">
      {config.musica && (
        <button onClick={alternarSom} aria-label={som ? 'Desligar música' : 'Ligar música'}
          className="grid h-12 w-12 place-items-center rounded-full bg-white/90 text-xl shadow-lg shadow-lilas/40 backdrop-blur">
          {som ? '🔊' : '🔇'}
        </button>
      )}
      <a href={linkWhats(`🦋 Oiê! Tenho uma dúvida sobre o aniversário da ${config.crianca} 🌸`)} target={alvoLink} rel="noreferrer" aria-label="Tirar dúvidas no WhatsApp"
        className="grid h-14 w-14 place-items-center rounded-full bg-[#25D366] shadow-lg shadow-green-700/30">
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-white"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1l-.9 1.2c-.2.2-.3.2-.6.1-1.6-.8-2.7-1.4-3.8-3.2-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4C7 7.5 6.3 8.2 6.3 9.6s1 2.8 1.2 3c.1.2 2 3.1 5 4.4 1.8.8 2.6.9 3.5.7.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.2-.3-.3-.7-.5zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" /></svg>
      </a>
    </div>
  )
}
