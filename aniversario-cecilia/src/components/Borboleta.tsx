// Borboleta em SVG com asas batendo em 3D (rotateY via CSS)
const ASA = (
  <svg viewBox="0 0 50 80" className="h-full w-full overflow-visible">
    <defs>
      <linearGradient id="asaA" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#C8A2D8" /><stop offset="1" stopColor="#9B72CF" />
      </linearGradient>
      <linearGradient id="asaB" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F9D5E5" /><stop offset="1" stopColor="#F4A6C8" />
      </linearGradient>
    </defs>
    <path d="M50 36C40 6 4-6 2 18c-1 14 18 22 48 20z" fill="url(#asaA)" />
    <path d="M47 33C38 14 14 6 11 20c-2 9 13 14 36 13z" fill="url(#asaB)" opacity=".85" />
    <path d="M50 42C30 42 8 56 16 72c6 10 26-4 34-28z" fill="url(#asaB)" />
    <path d="M48 46C34 48 20 58 24 66c4 6 18-4 24-20z" fill="#C8A2D8" opacity=".6" />
    <circle cx="20" cy="18" r="3" fill="#fff" opacity=".8" /><circle cx="26" cy="60" r="2.4" fill="#fff" opacity=".8" />
    <circle cx="12" cy="26" r="1.8" fill="#E8C27A" />
  </svg>
)

export function Borboleta({ tamanho = 60, velocidade = 0.28, className = '' }: { tamanho?: number; velocidade?: number; className?: string }) {
  return (
    <div className={`borboleta ${className}`} style={{ width: tamanho, height: tamanho * 0.8, ['--bater' as string]: `${velocidade}s` }} aria-hidden>
      <div className="asa asa-e">{ASA}</div>
      <div className="asa asa-d">{ASA}</div>
      <svg viewBox="0 0 100 80" className="absolute inset-0 h-full w-full overflow-visible">
        <ellipse cx="50" cy="42" rx="3.2" ry="20" fill="#7A52B3" />
        <circle cx="50" cy="20" r="4.5" fill="#7A52B3" />
        <path d="M49 17C45 8 40 4 36 3M51 17c4-9 9-13 13-14" stroke="#7A52B3" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <circle cx="36" cy="3" r="2" fill="#F4A6C8" /><circle cx="64" cy="3" r="2" fill="#F4A6C8" />
      </svg>
    </div>
  )
}
