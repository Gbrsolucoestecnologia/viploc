import { Check, Gauge } from 'lucide-react'
import { brl } from '../config'
import { disponivel, motos, nomeMoto } from '../data/motos'
import { planosDaMoto } from '../data/planos'
import { Modal } from './Modal'
import { MotoFoto } from './MotoFoto'
import { StatusMoto } from './StatusMoto'

type Props = { motoId: string | null; onClose: () => void; onAlugar: (motoId: string) => void }

export function MotoDetalhes({ motoId, onClose, onAlugar }: Props) {
  const m = motos.find((x) => x.id === motoId)
  return (
    <Modal open={!!m} onClose={onClose} label={m ? `Detalhes: ${nomeMoto(m)}` : 'Detalhes da moto'} size="lg">
      {m && (
        <div className="grid md:grid-cols-[1.1fr_1fr]">
          <MotoFoto moto={m} className="aspect-[4/3] md:aspect-auto md:min-h-full" />
          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <div className="flex flex-col gap-3 pr-10">
              <StatusMoto moto={m} />
              <p className="text-[13px] font-bold uppercase tracking-wider text-muted">{m.marca}</p>
              <h2 className="display -mt-1 text-[32px] not-italic">{m.modelo}</h2>
              <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-panel-2 px-3 py-1.5 text-[13px] font-semibold">
                <Gauge size={14} className="text-gold" /> {m.cilindrada ? `${m.cilindrada} cc` : '[cilindrada]'}
              </span>
            </div>
            <p className="leading-relaxed text-text-2">{m.descricao}</p>
            {m.caracteristicas.length > 0 && (
              <ul className="grid gap-2 sm:grid-cols-2">
                {m.caracteristicas.map((c, k) => (
                  <li key={k} className="flex items-center gap-2 text-[15px]">
                    <Check size={16} className="shrink-0 text-gold" strokeWidth={3} /> {c}
                  </li>
                ))}
              </ul>
            )}
            <div className="rounded-2xl border border-line bg-panel p-4">
              <p className="text-[12px] font-bold uppercase tracking-wider text-muted">Semanal, a partir de</p>
              <p className="display mt-1 text-[30px] not-italic text-gold">{brl(m.precoSemanal)}</p>
              <p className="mt-3 text-[12px] font-bold uppercase tracking-wider text-muted">Planos aplicáveis</p>
              <ul className="mt-2 flex flex-col gap-1.5 text-[15px]">
                {planosDaMoto(m.id).map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span>{p.nome}</span>
                    <span className="font-bold text-text-2">{brl(p.precoSemanal)}/sem.</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[14px] text-muted">
              {m.unidades.disponiveis} de {m.unidades.total} {m.unidades.total === 1 ? 'unidade disponível' : 'unidades disponíveis'} agora.
            </p>
            <button
              type="button"
              onClick={() => onAlugar(m.id)}
              disabled={!disponivel(m)}
              className="btn-gold w-full disabled:cursor-not-allowed disabled:bg-panel-2 disabled:text-muted disabled:shadow-none"
            >
              {disponivel(m) ? 'Alugar esta moto' : 'Indisponível no momento'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
