import { FileDown, FileSpreadsheet } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { mensagemErro } from '../lib/erros'
import { exportarExcel, exportarPdf } from '../lib/exportar'
import { brl, data, hojeISO, somarDias } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { Carregando, Kpi, useAviso } from '../ui/base'
import { Barras, rotuloMes } from '../ui/Graficos'

// ---------- Período ----------
export type Periodo = { ini: string; fim: string; nome: string }
export function presets(): Periodo[] {
  const h = hojeISO()
  const ano = Number(h.slice(0, 4))
  const mes = Number(h.slice(5, 7))
  const ym = (a: number, m: number) => `${a}-${String(m).padStart(2, '0')}`
  const ultimoDia = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate()
  const inicioMes = (n: number) => { const d = new Date(Date.UTC(ano, mes - 1 - n, 1)); return ym(d.getUTCFullYear(), d.getUTCMonth() + 1) + '-01' }
  const pa = mes === 1 ? ano - 1 : ano
  const pm = mes === 1 ? 12 : mes - 1
  return [
    { nome: 'Este mês', ini: `${ym(ano, mes)}-01`, fim: h },
    { nome: 'Mês passado', ini: `${ym(pa, pm)}-01`, fim: `${ym(pa, pm)}-${ultimoDia(pa, pm)}` },
    { nome: 'Últimos 3 meses', ini: inicioMes(2), fim: h },
    { nome: 'Últimos 6 meses', ini: inicioMes(5), fim: h },
    { nome: 'Últimos 12 meses', ini: inicioMes(11), fim: h },
    { nome: 'Este ano', ini: `${ano}-01-01`, fim: h },
  ]
}
export function SeletorPeriodo({ valor, onChange }: { valor: Periodo; onChange: (p: Periodo) => void }) {
  const lista = presets()
  return (
    <div className="flex flex-wrap items-end gap-2">
      {lista.map((p) => (
        <button key={p.nome} type="button" aria-pressed={valor.nome === p.nome} onClick={() => onChange(p)}
          className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${valor.nome === p.nome ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>{p.nome}</button>
      ))}
      <label className="flex items-center gap-2 text-[13px] text-cinza">De <input type="date" aria-label="Data inicial" className="campo w-auto" value={valor.ini} onChange={(e) => e.target.value && onChange({ ini: e.target.value, fim: valor.fim, nome: 'Personalizado' })} /></label>
      <label className="flex items-center gap-2 text-[13px] text-cinza">até <input type="date" aria-label="Data final" className="campo w-auto" value={valor.fim} onChange={(e) => e.target.value && onChange({ ini: valor.ini, fim: e.target.value, nome: 'Personalizado' })} /></label>
    </div>
  )
}

export function BotoesExportar({ onExcel, onPdf }: { onExcel: () => Promise<void>; onPdf: () => Promise<void> }) {
  const avisar = useAviso()
  const [ocupado, setOcupado] = useState(false)
  const rodar = async (fn: () => Promise<void>) => {
    setOcupado(true)
    try { await fn() } catch (e) { avisar('erro', mensagemErro(e)) } finally { setOcupado(false) }
  }
  return (
    <div className="flex gap-2">
      <button type="button" className="botao-sec" disabled={ocupado} onClick={() => rodar(onExcel)}><FileSpreadsheet size={16} /> Excel</button>
      <button type="button" className="botao-sec" disabled={ocupado} onClick={() => rodar(onPdf)}><FileDown size={16} /> PDF</button>
    </div>
  )
}

// ---------- DRE ----------
type LinhaDre = { grupo: 'receita' | 'despesa' | 'fora'; categoria: string; mes: string; valor: number }
export function Dre({ periodo }: { periodo: Periodo }) {
  const avisar = useAviso()
  const [r, setR] = useState<{ meses: string[]; linhas: LinhaDre[] } | null>(null)
  useEffect(() => {
    setR(null)
    supabase.rpc('rel_dre', { p_ini: periodo.ini, p_fim: periodo.fim }).then(({ data: d, error }) => {
      if (error) return avisar('erro', mensagemErro(error))
      setR(d as { meses: string[]; linhas: LinhaDre[] })
    })
  }, [periodo, avisar])
  const tabela = useMemo(() => {
    if (!r) return null
    const meses = r.meses
    const agrupar = (g: string) => {
      const cats = [...new Set(r.linhas.filter((l) => l.grupo === g).map((l) => l.categoria))].sort()
      return cats.map((c) => ({ categoria: c, valores: meses.map((m) => r.linhas.filter((l) => l.grupo === g && l.categoria === c && l.mes === m).reduce((s, l) => s + Number(l.valor), 0)) }))
    }
    const receitas = agrupar('receita')
    const despesas = agrupar('despesa')
    const fora = agrupar('fora')
    const soma = (ls: { valores: number[] }[]) => meses.map((_, i) => ls.reduce((s, l) => s + l.valores[i], 0))
    const tr = soma(receitas)
    const td = soma(despesas)
    return { meses, receitas, despesas, fora, tr, td, res: tr.map((v, i) => v - td[i]) }
  }, [r])
  if (!tabela) return <Carregando />
  const linhasExport = [
    ...tabela.receitas.map((l) => ({ grupo: 'Receita', ...l })), { grupo: '', categoria: '= Total de receitas', valores: tabela.tr },
    ...tabela.despesas.map((l) => ({ grupo: 'Custo/despesa', ...l })), { grupo: '', categoria: '= Total de custos', valores: tabela.td },
    { grupo: '', categoria: '= RESULTADO', valores: tabela.res },
    ...tabela.fora.map((l) => ({ grupo: 'Fora do resultado', ...l })),
  ]
  const colunas = [['Grupo', (l: (typeof linhasExport)[number]) => l.grupo], ['Linha', (l: (typeof linhasExport)[number]) => l.categoria],
    ...tabela.meses.map((m, i) => [rotuloMes(m, true), (l: (typeof linhasExport)[number]) => Number(l.valores[i].toFixed(2))]),
    ['Total', (l: (typeof linhasExport)[number]) => Number(total(l.valores).toFixed(2))]] as [string, (l: (typeof linhasExport)[number]) => string | number][]
  const res = total(tabela.res)
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Receitas" valor={<span className="text-ok">{brl(total(tabela.tr))}</span>} />
        <Kpi rotulo="Custos e despesas" valor={brl(total(tabela.td))} />
        <Kpi rotulo="Resultado" valor={<span className={res < 0 ? 'text-erro' : 'text-ok'}>{brl(res)}</span>} destaque />
        <Kpi rotulo="Margem" valor={total(tabela.tr) ? `${((res / total(tabela.tr)) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-cinza-2">Regime de caixa: receitas pela data do pagamento e custos pela data em que a conta foi paga. Caução e devolução de caução ficam fora do resultado.</p>
        <BotoesExportar onExcel={() => exportarExcel('dre', colunas, linhasExport)} onPdf={() => exportarPdf('DRE simplificada', colunas, linhasExport, `${data(periodo.ini)} a ${data(periodo.fim)}`)} />
      </div>
      <div className="cartao overflow-x-auto">
        <table className="w-full min-w-[640px] text-[14px]">
          <thead><tr className="border-b border-borda text-left text-[12px] uppercase tracking-wider text-cinza-2">
            <th className="py-3 pl-4 pr-3 font-semibold">DRE</th>{tabela.meses.map((m) => <th key={m} className="px-3 py-3 text-right font-semibold">{rotuloMes(m, true)}</th>)}<th className="px-3 py-3 text-right font-semibold">Total</th>
          </tr></thead>
          <tbody>
            <tr><td colSpan={tabela.meses.length + 2} className="pl-4 pt-3 text-[12px] font-bold uppercase tracking-wider text-ouro">Receitas</td></tr>
            <Linhas ls={tabela.receitas} />
            <Total rotulo="Total de receitas" v={tabela.tr} cor="text-ok" />
            <tr><td colSpan={tabela.meses.length + 2} className="pl-4 pt-3 text-[12px] font-bold uppercase tracking-wider text-ouro">Custos e despesas</td></tr>
            <Linhas ls={tabela.despesas} sinal="−" />
            <Total rotulo="Total de custos" v={tabela.td} cor="" />
            <Total rotulo="Resultado" v={tabela.res} />
            {tabela.fora.length > 0 && <><tr><td colSpan={tabela.meses.length + 2} className="pl-4 pt-3 text-[12px] font-bold uppercase tracking-wider text-cinza-2">Fora do resultado</td></tr><Linhas ls={tabela.fora} /></>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const total = (v: number[]) => v.reduce((a, b) => a + b, 0)
function Linhas({ ls, sinal = '' }: { ls: { categoria: string; valores: number[] }[]; sinal?: string }) {
  return (
    <>{ls.map((l) => (
      <tr key={l.categoria} className="border-b border-borda">
        <td className="whitespace-nowrap py-2 pl-4 pr-3 text-cinza">{l.categoria}</td>
        {l.valores.map((v, i) => <td key={i} className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{v ? `${sinal}${brl(v)}` : '—'}</td>)}
        <td className="px-3 py-2 text-right font-semibold tabular-nums">{sinal}{brl(total(l.valores))}</td>
      </tr>
    ))}</>
  )
}
function Total({ rotulo, v, cor = '' }: { rotulo: string; v: number[]; cor?: string }) {
  return (
    <tr className="border-b border-borda-2 bg-white/[0.02] font-bold">
      <td className="whitespace-nowrap py-2.5 pl-4 pr-3">{rotulo}</td>
      {v.map((x, i) => <td key={i} className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums ${cor || (x < 0 ? 'text-erro' : '')}`}>{brl(x)}</td>)}
      <td className={`px-3 py-2.5 text-right tabular-nums ${cor || (total(v) < 0 ? 'text-erro' : '')}`}>{brl(total(v))}</td>
    </tr>
  )
}

// ---------- Fluxo de caixa ----------
type Fluxo = {
  hoje: string; atrasado_receber: number; atrasado_pagar: number
  semanas: { inicio: string; fim: string; tipo: 'realizado' | 'projetado'; entradas: number; saidas: number }[]
  janelas: { dias: number; entradas: number; saidas: number }[]
}
export function FluxoCaixa() {
  const avisar = useAviso()
  const [dias, setDias] = useState(90)
  const [f, setF] = useState<Fluxo | null>(null)
  useEffect(() => {
    supabase.rpc('fluxo_caixa', { p_dias: dias }).then(({ data: d, error }) => {
      if (error) return avisar('erro', mensagemErro(error))
      setF(d as Fluxo)
    })
  }, [dias, avisar])
  if (!f) return <Carregando />
  const base = f.semanas.map((s) => ({ ...s, saldo: Number(s.entradas) - Number(s.saidas) }))
  const linhas = base.map((s, i) => ({
    ...s,
    acumulado: s.tipo === 'projetado' ? base.slice(0, i + 1).filter((x) => x.tipo === 'projetado').reduce((t, x) => t + x.saldo, 0) : null,
  }))
  const colunas: [string, (l: (typeof linhas)[number]) => string | number | null][] = [
    ['Semana', (l) => `${data(l.inicio)} a ${data(l.fim)}`], ['Tipo', (l) => (l.tipo === 'realizado' ? 'Realizado' : 'Projetado')],
    ['Entradas', (l) => Number(l.entradas)], ['Saídas', (l) => Number(l.saidas)], ['Saldo', (l) => l.saldo], ['Acumulado projetado', (l) => l.acumulado],
  ]
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {f.janelas.map((j) => (
          <Kpi key={j.dias} rotulo={`Próximos ${j.dias} dias`} valor={<span className={j.entradas - j.saidas < 0 ? 'text-erro' : 'text-ok'}>{brl(j.entradas - j.saidas)}</span>}
            detalhe={`+${brl(j.entradas)} · −${brl(j.saidas)}`} destaque={j.dias === dias} />
        ))}
        <Kpi rotulo="Em atraso" valor={<span className="text-alerta">{brl(f.atrasado_receber)}</span>} detalhe={`a receber · a pagar ${brl(f.atrasado_pagar)}`} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[30, 60, 90].map((d) => (
            <button key={d} type="button" aria-pressed={dias === d} onClick={() => setDias(d)} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${dias === d ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>{d} dias</button>
          ))}
        </div>
        <BotoesExportar onExcel={() => exportarExcel('fluxo-de-caixa', colunas, linhas)} onPdf={() => exportarPdf('Fluxo de caixa', colunas, linhas, `realizado (4 semanas) + projetado (${dias} dias)`)} />
      </div>
      <Barras titulo="Entradas × saídas por semana" rotulos={linhas.map((l) => `${l.tipo === 'realizado' ? '✓ ' : ''}${data(l.inicio).slice(0, 5)}`)}
        series={[{ nome: 'Entradas', cor: 'ouro', valores: linhas.map((l) => Number(l.entradas)) }, { nome: 'Saídas', cor: 'erro', valores: linhas.map((l) => Number(l.saidas)) }]}
        formatar={brl} extra={<span>✓ = realizado</span>} />
      <div className="cartao overflow-x-auto">
        <table className="w-full min-w-[560px] text-[14px]">
          <thead><tr className="border-b border-borda text-left text-[12px] uppercase tracking-wider text-cinza-2">
            <th className="py-3 pl-4 font-semibold">Semana</th><th className="px-3 text-right font-semibold">Entradas</th><th className="px-3 text-right font-semibold">Saídas</th><th className="px-3 text-right font-semibold">Saldo</th><th className="px-3 pr-4 text-right font-semibold">Acumulado</th>
          </tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.inicio} className={`border-b border-borda ${l.tipo === 'realizado' ? 'text-cinza' : ''} ${l.inicio === f.hoje ? 'border-t-2 border-t-ouro/50' : ''}`}>
                <td className="py-2 pl-4">{data(l.inicio).slice(0, 5)} – {data(l.fim).slice(0, 5)} <span className="text-[11px] text-cinza-2">{l.tipo === 'realizado' ? 'realizado' : 'previsto'}</span></td>
                <td className="px-3 text-right tabular-nums">{brl(l.entradas)}</td>
                <td className="px-3 text-right tabular-nums">{brl(l.saidas)}</td>
                <td className={`px-3 text-right font-semibold tabular-nums ${l.saldo < 0 ? 'text-erro' : ''}`}>{brl(l.saldo)}</td>
                <td className={`px-3 pr-4 text-right tabular-nums ${(l.acumulado ?? 0) < 0 ? 'text-erro' : ''}`}>{l.acumulado == null ? '—' : brl(l.acumulado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-cinza-2">Projeção com base nas cobranças em aberto dos contratos e nas contas a pagar lançadas (até {data(somarDias(f.hoje, dias - 1))}). Valores em atraso não entram na projeção.</p>
    </div>
  )
}
