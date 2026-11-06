import type { Moto } from '../data/motos'

export function StatusMoto({ moto }: { moto: Moto }) {
  const n = moto.unidades.disponiveis
  return n > 0 ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/12 px-3 py-1.5 text-[12px] font-extrabold uppercase tracking-wider text-ok ring-1 ring-ok/30">
      <span className="size-1.5 rounded-full bg-ok" /> {n} {n === 1 ? 'disponível' : 'disponíveis'}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-bad/10 px-3 py-1.5 text-[12px] font-extrabold uppercase tracking-wider text-bad ring-1 ring-bad/30">
      <span className="size-1.5 rounded-full bg-bad" /> Indisponível
    </span>
  )
}
