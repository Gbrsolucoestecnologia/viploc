import { Star } from 'lucide-react'

const frases = ['Liberdade sobre duas rodas', 'Mais mobilidade para o seu dia a dia', 'Moto rastreada 24h', 'Retire no mesmo dia']

// Faixa dourada correndo com os slogans.
export function Marquee({ reverse = false }: { reverse?: boolean }) {
  const linha = [...frases, ...frases]
  return (
    <div aria-hidden="true" className="relative z-10 overflow-hidden py-4">
      <div className={`overflow-hidden border-y border-gold-dark bg-gold py-3.5 text-ink ${reverse ? '-rotate-1' : 'rotate-1'} scale-x-105`}>
      <div className={`flex w-max animate-marquee ${reverse ? '[animation-direction:reverse]' : ''}`}>
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 items-center">
            {linha.map((f, i) => (
              <span key={i} className="flex items-center gap-6 px-6 font-display text-lg font-black uppercase italic whitespace-nowrap sm:text-xl">
                {f}
                <Star size={16} fill="currentColor" />
              </span>
            ))}
          </div>
        ))}
      </div>
      </div>
    </div>
  )
}
