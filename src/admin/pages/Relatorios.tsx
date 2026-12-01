import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { exportarExcel, exportarPdf, type ColunaExport } from '../lib/exportar'
import { brl, data, placa, telefone } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { ESTADO_PATRIMONIO, FORMA_PAGAMENTO, MODALIDADE, OS_TIPO, STATUS_CLIENTE, STATUS_CONTRATO, STATUS_MOTO } from '../lib/tipos'
import { Cabecalho, Carregando, Kpi, SeloStatus, useAviso, Vazio } from '../ui/base'
import { abrirDocumento } from '../lib/arquivos'
import { integracao } from '../lib/integracoes'
import { dataHora } from '../lib/formato'
import { Barras, Ranking, rotuloMes } from '../ui/Graficos'
import { BotoesExportar, Dre, presets, SeletorPeriodo, type Periodo } from './Analises'

type Rel = 'mensais' | 'faturamento' | 'inadimplencia' | 'ocupacao' | 'rentabilidade' | 'manutencao' | 'contratos' | 'clientes' | 'patrimonio' | 'dre'
const RELATORIOS: [Rel, string, string][] = [
  ['faturamento', 'Faturamento', 'Recebido × previsto por mês e categoria'],
  ['inadimplencia', 'Inadimplência', 'Aging por cliente'],
  ['ocupacao', 'Ocupação da frota', 'Dias alugados ÷ dias de frota'],
  ['rentabilidade', 'Rentabilidade por moto', 'Receita − custos e retorno do investimento'],
  ['manutencao', 'Custos de manutenção', 'Por moto, tipo e fornecedor'],
  ['contratos', 'Contratos', 'Ativos, novos, encerrados e quitados'],
  ['clientes', 'Clientes', 'Novos, ativos, inadimplentes e bloqueados'],
  ['patrimonio', 'Patrimônio', 'Valor e depreciação'],
  ['dre', 'DRE simplificada', 'Receitas, custos e resultado'],
  ['mensais', 'Relatórios mensais (PDF)', 'Gerados todo dia 1 e enviados por e-mail'],
]

const pct = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

// Carrega um relatório por RPC e mostra carregando/erro.
function useRel<T>(fn: string, args: Record<string, unknown>) {
  const avisar = useAviso()
  const chave = JSON.stringify(args)
  const [estado, setEstado] = useState<{ chave: string; d: T | null }>({ chave: '', d: null })
  useEffect(() => {
    let vivo = true
    supabase.rpc(fn, JSON.parse(chave)).then(({ data: r, error }) => {
      if (!vivo) return
      if (error) avisar('erro', mensagemErro(error))
      setEstado({ chave, d: error ? null : (r as T) })
    })
    return () => {
      vivo = false
    }
  }, [fn, chave, avisar])
  return { d: estado.chave === chave ? estado.d : null }
}

function Exportavel<T>({ titulo, periodo, colunas, linhas, children }: { titulo: string; periodo?: Periodo; colunas: ColunaExport<T>[]; linhas: T[]; children?: ReactNode }) {
  const sub = periodo ? `${data(periodo.ini)} a ${data(periodo.fim)}` : undefined
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="text-[13px] text-cinza-2">{children}</div>
      <BotoesExportar onExcel={() => exportarExcel(titulo.toLowerCase().replace(/\s+/g, '-'), colunas, linhas)} onPdf={() => exportarPdf(titulo, colunas, linhas, sub)} />
    </div>
  )
}

function TabelaSimples<T>({ colunas, linhas, vazio = 'Sem dados no período.' }: { colunas: [string, (l: T) => ReactNode, string?][]; linhas: T[]; vazio?: string }) {
  if (!linhas.length) return <div className="cartao"><Vazio titulo={vazio} /></div>
  return (
    <div className="cartao overflow-x-auto">
      <table className="w-full min-w-[620px] text-[14px]">
        <thead><tr className="border-b border-borda text-left text-[12px] uppercase tracking-wider text-cinza-2">
          {colunas.map(([t, , c]) => <th key={t} className={`px-4 py-3 font-semibold ${c ?? ''}`}>{t}</th>)}
        </tr></thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i} className="border-b border-borda last:border-0">
              {colunas.map(([t, f, c]) => <td key={t} className={`px-4 py-2.5 ${c ?? ''}`}>{f(l)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Relatorios() {
  const { pode } = useAuth()
  const [rel, setRel] = useState<Rel>('faturamento')
  const [periodo, setPeriodo] = useState<Periodo>(presets()[4])
  const fin = pode('financeiro')
  const lista = RELATORIOS.filter(([k]) => fin || !['rentabilidade', 'dre', 'mensais'].includes(k))
  const semPeriodo = rel === 'inadimplencia' || rel === 'patrimonio' || rel === 'mensais'
  return (
    <>
      <Cabecalho titulo="Relatórios" sub="Todos com filtro por período e exportação para PDF (com a logo) e Excel." />
      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Relatórios" className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
          {lista.map(([k, t, d]) => (
            <button key={k} type="button" aria-current={rel === k ? 'page' : undefined} onClick={() => setRel(k)}
              className={`shrink-0 rounded-xl border px-4 py-3 text-left transition lg:w-full ${rel === k ? 'border-ouro/50 bg-ouro/10' : 'border-borda bg-painel hover:border-borda-2'}`}>
              <span className={`block text-[14px] font-semibold ${rel === k ? 'text-ouro-claro' : ''}`}>{t}</span>
              <span className="hidden text-[12px] text-cinza-2 lg:block">{d}</span>
            </button>
          ))}
        </nav>
        <div className="flex min-w-0 flex-col gap-4">
          {!semPeriodo && <SeletorPeriodo valor={periodo} onChange={setPeriodo} />}
          {rel === 'faturamento' && <Faturamento p={periodo} />}
          {rel === 'inadimplencia' && <Inadimplencia />}
          {rel === 'ocupacao' && <Ocupacao p={periodo} />}
          {rel === 'rentabilidade' && <Rentabilidade p={periodo} />}
          {rel === 'manutencao' && <ManutencaoRel p={periodo} />}
          {rel === 'contratos' && <Contratos p={periodo} />}
          {rel === 'clientes' && <Clientes p={periodo} />}
          {rel === 'patrimonio' && <PatrimonioRel />}
          {rel === 'dre' && <Dre periodo={periodo} />}
          {rel === 'mensais' && <Mensais />}
        </div>
      </div>
    </>
  )
}

function Faturamento({ p }: { p: Periodo }) {
  type R = { meses: { mes: string; previsto: number; recebido: number }[]; categorias: { categoria: string; valor: number }[]; formas: { forma: string; valor: number }[]; caucoes_recebidas: number }
  const { d } = useRel<R>('rel_faturamento', { p_ini: p.ini, p_fim: p.fim })
  if (!d) return <Carregando />
  const prev = d.meses.reduce((s, m) => s + Number(m.previsto), 0)
  const rec = d.meses.reduce((s, m) => s + Number(m.recebido), 0)
  const col: ColunaExport<R['meses'][number]>[] = [['Mês', (m) => rotuloMes(m.mes, true)], ['Previsto', (m) => Number(m.previsto)], ['Recebido', (m) => Number(m.recebido)], ['% recebido', (m) => (Number(m.previsto) ? Math.round((Number(m.recebido) / Number(m.previsto)) * 1000) / 10 : null)]]
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Recebido" valor={<span className="text-ok">{brl(rec)}</span>} destaque />
        <Kpi rotulo="Previsto" valor={brl(prev)} detalhe="cobranças com vencimento no período" />
        <Kpi rotulo="% recebido" valor={prev ? pct((rec / prev) * 100) : '—'} />
        <Kpi rotulo="Cauções recebidas" valor={brl(d.caucoes_recebidas)} detalhe="fora do faturamento" />
      </div>
      <Exportavel titulo="Faturamento" periodo={p} colunas={col} linhas={d.meses}>Sem cauções (que são devolvidas ao cliente).</Exportavel>
      <Barras titulo="Recebido × previsto" rotulos={d.meses.map((m) => rotuloMes(m.mes, d.meses.length > 12))} formatar={brl}
        series={[{ nome: 'Previsto', cor: 'cinza', valores: d.meses.map((m) => Number(m.previsto)) }, { nome: 'Recebido', cor: 'ouro', valores: d.meses.map((m) => Number(m.recebido)) }]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="cartao p-5"><h2 className="mb-4 font-titulo font-bold">Por categoria</h2>{d.categorias.length ? <Ranking formatar={brl} itens={d.categorias.map((c) => ({ rotulo: c.categoria, valor: Number(c.valor) }))} /> : <p className="text-cinza-2">—</p>}</div>
        <div className="cartao p-5"><h2 className="mb-4 font-titulo font-bold">Por forma de pagamento</h2>{d.formas.length ? <Ranking formatar={brl} itens={d.formas.map((c) => ({ rotulo: FORMA_PAGAMENTO[c.forma] ?? c.forma, valor: Number(c.valor) }))} /> : <p className="text-cinza-2">—</p>}</div>
      </div>
    </>
  )
}

function Inadimplencia() {
  type L = { cliente_id: string; nome: string; cpf_mascarado: string; telefone: string; status: string; contratos: string; a_vencer: number | null; d1_7: number | null; d8_15: number | null; d16_30: number | null; d30: number | null; total_vencido: number; mais_antigo: string | null }
  const { d } = useRel<L[]>('rel_inadimplencia', {})
  if (!d) return <Carregando />
  const soma = (k: keyof L) => d.reduce((s, l) => s + Number(l[k] ?? 0), 0)
  const devedores = d.filter((l) => Number(l.total_vencido) > 0)
  const col: ColunaExport<L>[] = [['Cliente', (l) => l.nome], ['CPF', (l) => l.cpf_mascarado], ['Telefone', (l) => telefone(l.telefone)], ['Contratos', (l) => l.contratos],
    ['A vencer', (l) => Number(l.a_vencer ?? 0)], ['1–7 dias', (l) => Number(l.d1_7 ?? 0)], ['8–15', (l) => Number(l.d8_15 ?? 0)], ['16–30', (l) => Number(l.d16_30 ?? 0)], ['+30', (l) => Number(l.d30 ?? 0)], ['Total vencido', (l) => Number(l.total_vencido)]]
  const v = (x: number | null) => (x ? brl(x) : '—')
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Kpi rotulo="A vencer" valor={brl(soma('a_vencer'))} />
        <Kpi rotulo="1–7 dias" valor={brl(soma('d1_7'))} />
        <Kpi rotulo="8–15 dias" valor={brl(soma('d8_15'))} />
        <Kpi rotulo="16–30 dias" valor={brl(soma('d16_30'))} />
        <Kpi rotulo="+30 dias" valor={<span className="text-erro">{brl(soma('d30'))}</span>} />
        <Kpi rotulo="Total vencido" valor={<span className="text-erro">{brl(soma('total_vencido'))}</span>} destaque detalhe={`${devedores.length} cliente(s)`} />
      </div>
      <Exportavel titulo="Inadimplência por cliente" colunas={col} linhas={d}>Posição de hoje, por dias de atraso.</Exportavel>
      <TabelaSimples<L> linhas={d} vazio="Nenhum valor em aberto." colunas={[
        ['Cliente', (l) => <><span className="font-semibold">{l.nome}</span><br /><span className="text-[12px] text-cinza-2">{l.contratos} · {telefone(l.telefone)}</span></>],
        ['A vencer', (l) => v(l.a_vencer), 'text-right tabular-nums'], ['1–7', (l) => v(l.d1_7), 'text-right tabular-nums'], ['8–15', (l) => v(l.d8_15), 'text-right tabular-nums'],
        ['16–30', (l) => v(l.d16_30), 'text-right tabular-nums'], ['+30', (l) => <span className="text-erro">{v(l.d30)}</span>, 'text-right tabular-nums'],
        ['Vencido', (l) => <strong className={Number(l.total_vencido) ? 'text-erro' : ''}>{brl(l.total_vencido)}</strong>, 'text-right tabular-nums'],
      ]} />
    </>
  )
}

function Ocupacao({ p }: { p: Periodo }) {
  type R = { meses: { mes: string; dias_frota: number; dias_alugados: number; ocupacao: number }[]; agora: Record<string, number> }
  const { d } = useRel<R>('rel_ocupacao', { p_ini: p.ini, p_fim: p.fim })
  if (!d) return <Carregando />
  const df = d.meses.reduce((s, m) => s + m.dias_frota, 0)
  const da = d.meses.reduce((s, m) => s + m.dias_alugados, 0)
  const col: ColunaExport<R['meses'][number]>[] = [['Mês', (m) => rotuloMes(m.mes, true)], ['Dias de frota', (m) => m.dias_frota], ['Dias alugados', (m) => m.dias_alugados], ['Ocupação (%)', (m) => m.ocupacao]]
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Ocupação no período" valor={df ? pct(Math.min(100, (da / df) * 100)) : '—'} destaque />
        <Kpi rotulo="Dias alugados" valor={da.toLocaleString('pt-BR')} detalhe={`de ${df.toLocaleString('pt-BR')} dias de frota`} />
        <Kpi rotulo="Alugadas agora" valor={d.agora.alugada ?? 0} />
        <Kpi rotulo="Disponíveis agora" valor={d.agora.disponivel ?? 0} />
      </div>
      <Exportavel titulo="Ocupação da frota" periodo={p} colunas={col} linhas={d.meses}>Dias com contrato ativo ÷ dias em que cada moto estava na frota.</Exportavel>
      <Barras titulo="Ocupação por mês" rotulos={d.meses.map((m) => rotuloMes(m.mes, d.meses.length > 12))} formatar={(v) => pct(v)} series={[{ nome: 'Ocupação', cor: 'ouro', valores: d.meses.map((m) => Number(m.ocupacao)) }]} />
      <div className="flex flex-wrap gap-3">{Object.keys(STATUS_MOTO).map((k) => <span key={k} className="flex items-center gap-1.5"><SeloStatus mapa={STATUS_MOTO} valor={k} /><span className="text-[13px] text-cinza">{d.agora[k] ?? 0}</span></span>)}</div>
    </>
  )
}

function Rentabilidade({ p }: { p: Periodo }) {
  type L = { moto_id: string; placa: string; modelo: string; status: string; valor_aquisicao: number | null; receita_periodo: number; custos_periodo: number; lucro_periodo: number; receita_total: number; custos_total: number; lucro_total: number; roi_total: number | null; km_periodo: number }
  const { d } = useRel<L[]>('rel_rentabilidade', { p_ini: p.ini, p_fim: p.fim })
  if (!d) return <Carregando />
  const soma = (k: keyof L) => d.reduce((s, l) => s + Number(l[k] ?? 0), 0)
  const col: ColunaExport<L>[] = [['Placa', (l) => placa(l.placa)], ['Moto', (l) => l.modelo], ['Receita no período', (l) => Number(l.receita_periodo)], ['Custos no período', (l) => Number(l.custos_periodo)],
    ['Lucro no período', (l) => Number(l.lucro_periodo)], ['Km no período', (l) => l.km_periodo], ['Valor de compra', (l) => (l.valor_aquisicao == null ? null : Number(l.valor_aquisicao))],
    ['Lucro acumulado', (l) => Number(l.lucro_total)], ['Retorno acumulado (%)', (l) => l.roi_total]]
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Receita das motos" valor={brl(soma('receita_periodo'))} />
        <Kpi rotulo="Custos das motos" valor={brl(soma('custos_periodo'))} />
        <Kpi rotulo="Lucro no período" valor={<span className={soma('lucro_periodo') < 0 ? 'text-erro' : 'text-ok'}>{brl(soma('lucro_periodo'))}</span>} destaque />
        <Kpi rotulo="Investido na frota" valor={brl(soma('valor_aquisicao'))} detalhe={`lucro acumulado ${brl(soma('lucro_total'))}`} />
      </div>
      <Exportavel titulo="Rentabilidade por moto" periodo={p} colunas={col} linhas={d}>Receita = pagamentos dos contratos da moto (sem caução). Custos = contas pagas vinculadas à moto (OS, IPVA, seguro…).</Exportavel>
      <TabelaSimples<L> linhas={d} colunas={[
        ['Moto', (l) => <><strong>{placa(l.placa)}</strong> <span className="text-cinza">{l.modelo}</span></>],
        ['Receita', (l) => brl(l.receita_periodo), 'text-right tabular-nums'], ['Custos', (l) => brl(l.custos_periodo), 'text-right tabular-nums'],
        ['Lucro', (l) => <strong className={Number(l.lucro_periodo) < 0 ? 'text-erro' : 'text-ok'}>{brl(l.lucro_periodo)}</strong>, 'text-right tabular-nums'],
        ['Km', (l) => l.km_periodo.toLocaleString('pt-BR'), 'text-right tabular-nums'],
        ['Retorno acumulado', (l) => (l.roi_total == null ? '—' : pct(Number(l.roi_total))), 'text-right tabular-nums'],
      ]} />
    </>
  )
}

function ManutencaoRel({ p }: { p: Periodo }) {
  type L = { numero: string; placa: string; modelo: string; tipo: string; oficina: string; entrada: string; saida: string; dias_parada: number; total: number; responsavel_custo: string }
  type R = { total: number; quantidade: number; tempo_medio_parada: number | null; cobrado_clientes: number; lista: L[]; por_tipo: { tipo: string; custo: number; quantidade: number }[]; por_fornecedor: { oficina: string; custo: number; quantidade: number }[]; por_moto: { placa: string; modelo: string; custo: number; quantidade: number; custo_km: number | null }[] }
  const { d } = useRel<R>('rel_manutencao', { p_ini: p.ini, p_fim: p.fim })
  if (!d) return <Carregando />
  const col: ColunaExport<L>[] = [['OS', (l) => l.numero], ['Placa', (l) => placa(l.placa)], ['Moto', (l) => l.modelo], ['Tipo', (l) => OS_TIPO[l.tipo]], ['Oficina', (l) => l.oficina],
    ['Saída', (l) => data(l.saida)], ['Dias parada', (l) => l.dias_parada], ['Quem paga', (l) => (l.responsavel_custo === 'cliente' ? 'Cliente' : 'Empresa')], ['Total', (l) => Number(l.total)]]
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Custo total" valor={brl(d.total)} destaque detalhe={`${d.quantidade} OS`} />
        <Kpi rotulo="Tempo médio parada" valor={d.tempo_medio_parada == null ? '—' : `${String(d.tempo_medio_parada).replace('.', ',')} dia(s)`} />
        <Kpi rotulo="Cobrado de clientes" valor={brl(d.cobrado_clientes)} />
        <Kpi rotulo="Custo médio por OS" valor={d.quantidade ? brl(d.total / d.quantidade) : '—'} />
      </div>
      <Exportavel titulo="Custos de manutenção" periodo={p} colunas={col} linhas={d.lista}>OS concluídas no período.</Exportavel>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="cartao p-5"><h2 className="mb-4 font-titulo font-bold">Por moto</h2>{d.por_moto.length ? <Ranking formatar={brl} itens={d.por_moto.slice(0, 8).map((m) => ({ rotulo: `${placa(m.placa)} · ${m.modelo}`, valor: Number(m.custo), detalhe: m.custo_km != null ? `${brl(m.custo_km)}/km` : undefined }))} /> : <p className="text-cinza-2">—</p>}</div>
        <div className="cartao p-5"><h2 className="mb-4 font-titulo font-bold">Por tipo</h2>{d.por_tipo.length ? <Ranking formatar={brl} itens={d.por_tipo.map((t) => ({ rotulo: `${OS_TIPO[t.tipo]} (${t.quantidade})`, valor: Number(t.custo) }))} /> : <p className="text-cinza-2">—</p>}</div>
        <div className="cartao p-5"><h2 className="mb-4 font-titulo font-bold">Por fornecedor</h2>{d.por_fornecedor.length ? <Ranking formatar={brl} itens={d.por_fornecedor.map((t) => ({ rotulo: `${t.oficina} (${t.quantidade})`, valor: Number(t.custo) }))} /> : <p className="text-cinza-2">—</p>}</div>
      </div>
      <TabelaSimples<L> linhas={d.lista} colunas={[['OS', (l) => <strong>{l.numero}</strong>], ['Moto', (l) => `${placa(l.placa)} · ${l.modelo}`], ['Tipo', (l) => OS_TIPO[l.tipo]], ['Oficina', (l) => l.oficina || '—'], ['Saída', (l) => data(l.saida)], ['Total', (l) => brl(l.total), 'text-right tabular-nums']]} />
    </>
  )
}

function Contratos({ p }: { p: Periodo }) {
  type L = { id: string; numero: string; cliente: string; placa: string; modalidade: string; status: string; valor_periodo: number; liberado_em: string; encerrado_em: string | null; pago: number }
  type R = { ativos: number; suspensos: number; novos: number; encerrados: number; rescindidos: number; quitados: number; lista: L[] }
  const { d } = useRel<R>('rel_contratos', { p_ini: p.ini, p_fim: p.fim })
  if (!d) return <Carregando />
  const col: ColunaExport<L>[] = [['Contrato', (l) => l.numero], ['Cliente', (l) => l.cliente], ['Placa', (l) => placa(l.placa)], ['Modalidade', (l) => MODALIDADE[l.modalidade]], ['Status', (l) => STATUS_CONTRATO[l.status]?.[0]],
    ['Valor por período', (l) => Number(l.valor_periodo)], ['Liberado em', (l) => data(l.liberado_em)], ['Encerrado em', (l) => data(l.encerrado_em)], ['Total pago', (l) => Number(l.pago)]]
  return (
    <>
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
        <Kpi rotulo="Ativos agora" valor={d.ativos} destaque /><Kpi rotulo="Suspensos" valor={d.suspensos} /><Kpi rotulo="Novos" valor={d.novos} />
        <Kpi rotulo="Encerrados" valor={d.encerrados} /><Kpi rotulo="Quitados (compra)" valor={<span className="text-ouro-claro">{d.quitados}</span>} /><Kpi rotulo="Rescindidos" valor={d.rescindidos} />
      </div>
      <Exportavel titulo="Contratos" periodo={p} colunas={col} linhas={d.lista}>Contratos que estiveram ativos no período.</Exportavel>
      <TabelaSimples<L> linhas={d.lista} colunas={[['Contrato', (l) => <Link to={`/admin/contratos/${l.id}`} className="font-semibold hover:text-ouro-claro">{l.numero}</Link>], ['Cliente', (l) => l.cliente], ['Moto', (l) => placa(l.placa)],
        ['Liberado', (l) => data(l.liberado_em)], ['Pago', (l) => brl(l.pago), 'text-right tabular-nums'], ['Status', (l) => <SeloStatus mapa={STATUS_CONTRATO} valor={l.status} />]]} />
    </>
  )
}

function Clientes({ p }: { p: Periodo }) {
  type L = { id: string; nome: string; cpf: string; telefone: string; status: string; criado_em: string; aplicativos: string[]; contratos_ativos: number; vencido: number }
  type R = { novos: number; por_status: Record<string, number>; leads_novos: number; leads_fechados: number; lista: L[] }
  const { d } = useRel<R>('rel_clientes', { p_ini: p.ini, p_fim: p.fim })
  if (!d) return <Carregando />
  const col: ColunaExport<L>[] = [['Cliente', (l) => l.nome], ['CPF', (l) => l.cpf], ['Telefone', (l) => telefone(l.telefone)], ['Status', (l) => STATUS_CLIENTE[l.status]?.[0]],
    ['Cadastro', (l) => data(l.criado_em)], ['Aplicativos', (l) => l.aplicativos.join(', ')], ['Contratos ativos', (l) => l.contratos_ativos], ['Vencido', (l) => Number(l.vencido)]]
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Kpi rotulo="Novos no período" valor={d.novos} destaque /><Kpi rotulo="Ativos" valor={d.por_status.ativo ?? 0} />
        <Kpi rotulo="Inadimplentes" valor={<span className="text-erro">{d.por_status.inadimplente ?? 0}</span>} /><Kpi rotulo="Bloqueados" valor={d.por_status.bloqueado ?? 0} />
        <Kpi rotulo="Leads do site" valor={d.leads_novos} /><Kpi rotulo="Leads fechados" valor={d.leads_fechados} detalhe={d.leads_novos ? `${pct((d.leads_fechados / d.leads_novos) * 100)} de conversão` : undefined} />
      </div>
      <Exportavel titulo="Clientes" periodo={p} colunas={col} linhas={d.lista}>Lista completa de clientes (CPF mascarado).</Exportavel>
      <TabelaSimples<L> linhas={d.lista} colunas={[['Cliente', (l) => <Link to={`/admin/clientes/${l.id}`} className="font-semibold hover:text-ouro-claro">{l.nome}</Link>], ['CPF', (l) => l.cpf], ['Telefone', (l) => telefone(l.telefone)],
        ['Contratos', (l) => l.contratos_ativos, 'text-right'], ['Vencido', (l) => (Number(l.vencido) ? <span className="text-erro">{brl(l.vencido)}</span> : '—'), 'text-right tabular-nums'], ['Status', (l) => <SeloStatus mapa={STATUS_CLIENTE} valor={l.status} />]]} />
    </>
  )
}

function PatrimonioRel() {
  type L = { numero: string; descricao: string; categoria: string; estado: string; localizacao: string; responsavel: string; data_compra: string | null; valor_compra: number | null; valor_atual: number | null; contrato_numero: string | null; cliente_nome: string | null }
  type R = { por_categoria: { categoria: string; quantidade: number; valor_compra: number; valor_atual: number }[]; lista: L[] }
  const { d } = useRel<R>('rel_patrimonio', {})
  if (!d) return <Carregando />
  const compra = d.por_categoria.reduce((s, c) => s + Number(c.valor_compra), 0)
  const atual = d.por_categoria.reduce((s, c) => s + Number(c.valor_atual), 0)
  const col: ColunaExport<L>[] = [['Nº', (l) => l.numero], ['Descrição', (l) => l.descricao], ['Categoria', (l) => l.categoria], ['Estado', (l) => ESTADO_PATRIMONIO[l.estado]?.[0]],
    ['Onde está', (l) => (l.cliente_nome ? `${l.cliente_nome} (${l.contrato_numero})` : l.localizacao)], ['Compra', (l) => data(l.data_compra)], ['Valor de compra', (l) => (l.valor_compra == null ? null : Number(l.valor_compra))], ['Valor atual', (l) => (l.valor_atual == null ? null : Number(l.valor_atual))]]
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <Kpi rotulo="Valor de compra" valor={brl(compra)} /><Kpi rotulo="Valor atual" valor={brl(atual)} destaque /><Kpi rotulo="Depreciação acumulada" valor={brl(compra - atual)} />
      </div>
      <Exportavel titulo="Patrimônio e depreciação" colunas={col} linhas={d.lista}>Depreciação linear pela vida útil de cada categoria. Itens baixados valem zero.</Exportavel>
      <div className="cartao p-5"><h2 className="mb-4 font-titulo font-bold">Valor atual por categoria</h2>{d.por_categoria.length ? <Ranking formatar={brl} itens={d.por_categoria.map((c) => ({ rotulo: `${c.categoria} (${c.quantidade})`, valor: Number(c.valor_atual), detalhe: `compra ${brl(c.valor_compra)}` }))} /> : <p className="text-cinza-2">Nenhum item cadastrado.</p>}</div>
      <TabelaSimples<L> linhas={d.lista} vazio="Nenhum item cadastrado." colunas={[['Item', (l) => <><strong className="text-ouro-claro">{l.numero}</strong> {l.descricao}</>], ['Categoria', (l) => l.categoria], ['Onde está', (l) => l.cliente_nome ?? l.localizacao],
        ['Compra', (l) => brl(l.valor_compra), 'text-right tabular-nums'], ['Atual', (l) => brl(l.valor_atual), 'text-right tabular-nums'], ['Estado', (l) => <SeloStatus mapa={ESTADO_PATRIMONIO} valor={l.estado} />]]} />
    </>
  )
}

function Mensais() {
  const avisar = useAviso()
  const [lista, setLista] = useState<{ mes: string; arquivo_path: string; gerado_em: string; enviado_para: string[] }[] | null>(null)
  const [mes, setMes] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7) })
  const [enviar, setEnviar] = useState(false)
  const [gerando, setGerando] = useState(false)
  const carregar = () => supabase.from('relatorios_mensais').select('*').order('mes', { ascending: false }).then(({ data: d }) => setLista(d ?? []))
  useEffect(() => {
    carregar()
  }, [])
  async function gerar() {
    setGerando(true)
    try {
      const r = await integracao<{ caminho: string; envio: string }>('relatorio/gerar', { mes, enviar })
      avisar('ok', `Relatório de ${rotuloMes(mes, true)} gerado${enviar ? ` (e-mail: ${r.envio})` : ''}. Clique em “Abrir PDF”.`)
      await carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setGerando(false)
    }
  }
  return (
    <>
      <div className="cartao flex flex-col gap-3 p-5">
        <p className="text-[14px] text-cinza">Todo dia 1, às 06h45, o sistema gera o PDF do mês anterior (resumo, DRE, faturamento, contratos, clientes, frota, manutenção e inadimplência) e envia por e-mail aos administradores.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-cinza">Mês<input type="month" className="campo w-auto" value={mes} onChange={(e) => setMes(e.target.value)} /></label>
          <label className="flex min-h-11 items-center gap-2 text-[14px]"><input type="checkbox" className="size-4 accent-[#D4AF37]" checked={enviar} onChange={(e) => setEnviar(e.target.checked)} /> Enviar por e-mail aos administradores</label>
          <button type="button" className="botao-ouro" disabled={gerando || !mes} onClick={gerar}>{gerando ? 'Gerando…' : 'Gerar agora'}</button>
        </div>
      </div>
      {!lista ? <Carregando /> : !lista.length ? <div className="cartao"><Vazio titulo="Nenhum relatório mensal ainda" /></div> : (
        <ul className="cartao divide-y divide-borda">
          {lista.map((r) => (
            <li key={r.mes} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="font-semibold capitalize">{rotuloMes(r.mes, true)}</span>
              <span className="min-w-0 flex-1 text-[13px] text-cinza-2">gerado {dataHora(r.gerado_em)}{r.enviado_para.length ? ` · enviado para ${r.enviado_para.length} administrador(es)` : ''}</span>
              <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => abrirDocumento(r.arquivo_path).catch((e) => avisar('erro', mensagemErro(e)))}>Abrir PDF</button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
