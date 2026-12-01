import type { ReactNode } from 'react'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const rotuloMes = (ym: string, ano = false) => `${MESES[Number(ym.slice(5, 7)) - 1]}${ano ? `/${ym.slice(2, 4)}` : ''}`

type Serie = { nome: string; cor: 'ouro' | 'cinza' | 'ok' | 'erro' | 'info'; valores: number[] }
const COR: Record<Serie['cor'], string> = {
  ouro: 'ouro-metal', cinza: 'bg-borda-2', ok: 'bg-ok/80', erro: 'bg-erro/80', info: 'bg-info/80',
}

// Barras agrupadas simples (sem biblioteca), com legenda e rótulo por coluna.
export function Barras({
  titulo, rotulos, series, formatar = (v) => v.toLocaleString('pt-BR'), altura = 'h-48', extra,
}: { titulo: string; rotulos: string[]; series: Serie[]; formatar?: (v: number) => string; altura?: string; extra?: ReactNode }) {
  const max = Math.max(1, ...series.flatMap((s) => s.valores.map((v) => Math.abs(v))))
  return (
    <div className="cartao p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-titulo font-bold">{titulo}</h2>
        <div className="flex flex-wrap gap-4 text-[12px] text-cinza">
          {series.map((s) => (
            <span key={s.nome} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-sm ${COR[s.cor]}`} /> {s.nome}</span>
          ))}
          {extra}
        </div>
      </div>
      <div className={`flex ${altura} items-end gap-2 overflow-x-auto`} role="img" aria-label={`${titulo}: ${rotulos.map((r, i) => `${r} ${series.map((s) => `${s.nome} ${formatar(s.valores[i] ?? 0)}`).join(', ')}`).join('; ')}`}>
        {rotulos.map((r, i) => (
          <div key={r + i} className="flex h-full min-w-8 flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end justify-center gap-1">
              {series.map((s) => (
                <div key={s.nome} className={`w-full max-w-5 rounded-t ${COR[s.cor]}`} style={{ height: `${(Math.abs(s.valores[i] ?? 0) / max) * 100}%`, minHeight: s.valores[i] ? 2 : 0 }}
                  title={`${s.nome} · ${r}: ${formatar(s.valores[i] ?? 0)}`} />
              ))}
            </div>
            <span className="whitespace-nowrap text-[11px] uppercase text-cinza-2">{r}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// Barra horizontal com rótulo e valor (rankings).
export function Ranking({ itens, formatar }: { itens: { rotulo: ReactNode; valor: number; detalhe?: ReactNode }[]; formatar: (v: number) => string }) {
  const max = Math.max(1, ...itens.map((i) => Math.abs(i.valor)))
  return (
    <ul className="flex flex-col gap-3">
      {itens.map((i, k) => (
        <li key={k} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3 text-[14px]">
            <span className="min-w-0 truncate">{i.rotulo}</span>
            <span className={`shrink-0 font-semibold tabular-nums ${i.valor < 0 ? 'text-erro' : ''}`}>{formatar(i.valor)}</span>
          </div>
          <span className="h-1.5 overflow-hidden rounded-full bg-borda-2">
            <span className={`block h-full ${i.valor < 0 ? 'bg-erro/80' : 'ouro-metal'}`} style={{ width: `${(Math.abs(i.valor) / max) * 100}%` }} />
          </span>
          {i.detalhe && <span className="text-[12px] text-cinza-2">{i.detalhe}</span>}
        </li>
      ))}
    </ul>
  )
}
