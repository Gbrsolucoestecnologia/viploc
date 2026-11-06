import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { MESES, pad, paraISO, type DataISO } from '../lib/datas'

const DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const DIAS_NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

type Props = {
  inicio: DataISO | null
  fim: DataISO | null
  onChange: (inicio: DataISO | null, fim: DataISO | null) => void
  invalido?: boolean
}

// Calendário de um mês: 1º toque marca a retirada, 2º toque marca a devolução.
// Dias passados ficam bloqueados.
export function MiniCalendario({ inicio, fim, onChange, invalido }: Props) {
  // "Hoje" fica fixo enquanto o calendário está aberto.
  const [agora] = useState(() => new Date())
  const hoje = paraISO(agora)
  const [mes, setMes] = useState(() => {
    const base = inicio ? new Date(inicio + 'T12:00:00') : agora
    return { ano: base.getFullYear(), mes: base.getMonth() }
  })

  const primeiro = new Date(mes.ano, mes.mes, 1)
  const diasNoMes = new Date(mes.ano, mes.mes + 1, 0).getDate()
  const vazios = primeiro.getDay()
  const ehMesAtual = mes.ano === agora.getFullYear() && mes.mes === agora.getMonth()

  const mudarMes = (d: number) =>
    setMes((m) => {
      const n = new Date(m.ano, m.mes + d, 1)
      return { ano: n.getFullYear(), mes: n.getMonth() }
    })

  function escolher(dia: DataISO) {
    if (!inicio || fim || dia <= inicio) onChange(dia, null)
    else onChange(inicio, dia)
  }

  return (
    <div className={`w-full max-w-sm rounded-2xl border bg-night p-4 ${invalido ? 'border-bad' : 'border-line'}`}>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => mudarMes(-1)}
          disabled={ehMesAtual}
          aria-label="Mês anterior"
          className="flex size-11 items-center justify-center rounded-full text-text transition hover:bg-panel-2 disabled:opacity-30"
        >
          <ChevronLeft size={20} />
        </button>
        <p className="font-display text-[15px] font-extrabold capitalize" aria-live="polite">
          {MESES[mes.mes]} {mes.ano}
        </p>
        <button
          type="button"
          onClick={() => mudarMes(1)}
          aria-label="Próximo mês"
          className="flex size-11 items-center justify-center rounded-full text-text transition hover:bg-panel-2"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-[12px] font-bold text-muted" aria-hidden="true">
        {DIAS.map((d, k) => (
          <span key={k} className="py-1">
            {d}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1" role="group" aria-label={`Dias de ${MESES[mes.mes]} de ${mes.ano}`}>
        {Array.from({ length: vazios }, (_, k) => (
          <span key={`v${k}`} />
        ))}
        {Array.from({ length: diasNoMes }, (_, k) => {
          const dia = k + 1
          const iso = `${mes.ano}-${pad(mes.mes + 1)}-${pad(dia)}`
          const passado = iso < hoje
          const ehInicio = iso === inicio
          const ehFim = iso === fim
          const noMeio = !!inicio && !!fim && iso > inicio && iso < fim
          const semana = DIAS_NOME[(vazios + k) % 7]
          return (
            <div
              key={iso}
              className={`flex justify-center ${noMeio ? 'bg-gold/15' : ''} ${ehInicio && fim ? 'rounded-l-full bg-gold/15' : ''} ${
                ehFim ? 'rounded-r-full bg-gold/15' : ''
              }`}
            >
              <button
                type="button"
                disabled={passado}
                onClick={() => escolher(iso)}
                aria-pressed={ehInicio || ehFim}
                aria-label={`${dia} de ${MESES[mes.mes]}, ${semana}${ehInicio ? ' — retirada' : ''}${ehFim ? ' — devolução' : ''}`}
                className={`flex size-11 items-center justify-center rounded-full text-[15px] font-semibold tabular-nums transition ${
                  ehInicio || ehFim
                    ? 'bg-gold font-extrabold text-ink shadow-[0_6px_18px_-6px_rgba(227,168,43,0.8)]'
                    : passado
                      ? 'cursor-not-allowed text-line-2 line-through'
                      : iso === hoje
                        ? 'text-gold ring-1 ring-gold/50 hover:bg-panel-2'
                        : 'text-text hover:bg-panel-2'
                }`}
              >
                {dia}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
