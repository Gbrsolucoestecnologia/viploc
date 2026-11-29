import { Borboleta } from './Borboleta'

// Flor em aquarela (SVG com desfoque leve)
function Flor({ cor, miolo = '#E8C27A', className = '' }: { cor: string; miolo?: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <g filter="url(#aquarela)" opacity=".75">
        {[0, 72, 144, 216, 288].map((r) => (
          <ellipse key={r} cx="50" cy="28" rx="15" ry="24" fill={cor} transform={`rotate(${r} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="9" fill={miolo} opacity=".9" />
    </svg>
  )
}

function Folha({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 120" className={className} aria-hidden>
      <path d="M30 118C30 80 30 40 30 4" stroke="#9CC5A1" strokeWidth="2" fill="none" opacity=".6" />
      {[20, 45, 70, 95].map((y, i) => (
        <ellipse key={y} cx={i % 2 ? 42 : 18} cy={y} rx="12" ry="6" fill="#B7D8B5" opacity=".55"
          transform={`rotate(${i % 2 ? -35 : 35} ${i % 2 ? 42 : 18} ${y})`} filter="url(#aquarela)" />
      ))}
    </svg>
  )
}

const VOOS = [
  { l: '8%', t: '18%', s: 26, d: 18 }, { l: '82%', t: '30%', s: 22, d: 22 },
  { l: '70%', t: '72%', s: 28, d: 20 }, { l: '14%', t: '64%', s: 20, d: 25 },
  { l: '50%', t: '92%', s: 18, d: 28 },
]

export function Fundo() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <svg width="0" height="0" className="absolute">
        <filter id="aquarela"><feGaussianBlur stdDeviation="1.6" /></filter>
      </svg>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,#F9D5E5_0,transparent_45%),radial-gradient(circle_at_90%_40%,#E9DAF3_0,transparent_45%),radial-gradient(circle_at_10%_90%,#F9E1EC_0,transparent_45%),linear-gradient(#FFF8FC,#FBF0F7)]" />
      <Flor cor="#F4A6C8" className="absolute -left-8 -top-6 w-32 opacity-60" />
      <Flor cor="#C8A2D8" className="absolute -right-6 top-[38%] w-24 opacity-50" />
      <Flor cor="#F9D5E5" miolo="#F4A6C8" className="absolute -left-6 top-[58%] w-20 opacity-60" />
      <Flor cor="#C8A2D8" className="absolute -bottom-8 -right-6 w-36 opacity-50" />
      <Folha className="absolute -left-2 top-24 w-10 -rotate-12" />
      <Folha className="absolute right-0 bottom-28 w-12 rotate-12" />
      {VOOS.map((v, i) => (
        <div key={i} className="voo opacity-70" style={{ left: v.l, top: v.t, ['--dur' as string]: `${v.d}s`, animationDelay: `-${i * 3}s` }}>
          <Borboleta tamanho={v.s} velocidade={0.35 + i * 0.05} />
        </div>
      ))}
    </div>
  )
}
