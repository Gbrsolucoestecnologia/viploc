import { AlertTriangle, Bike, CalendarClock, FileWarning, Plus, TrendingUp, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, diasAte, hojeISO, somarDias } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { STATUS_MOTO } from '../lib/tipos'
import { cobrarNoWhatsApp } from '../lib/whatsapp'
import { Cabecalho, Carregando, Kpi, Selo, useAviso } from '../ui/base'
import { WhatsIcone } from '../ui/icones'

type Resumo = {
  motos_por_status: Record<string, number>
  ocupacao: number
  contratos_ativos: number
  contratos_novos_mes: number
  aguardando_aprovacao: number
  receita_prevista_mes?: number
  receita_recebida_mes?: number
  vencido_valor?: number
  carteira_aberta?: number
  serie?: { mes: string; previsto: number; recebido: number }[]
}
type CobLista = {
  id: string; descricao: string; valor: number; valor_pago: number; vencimento: string; status: string
  contrato: { id: string; numero: string } | null; cliente: { nome: string; telefone: string } | null
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function Grafico({ serie }: { serie: NonNullable<Resumo['serie']> }) {
  const max = Math.max(1, ...serie.flatMap((s) => [s.previsto, s.recebido]))
  return (
    <div className="cartao p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-titulo font-bold">Receita dos últimos 6 meses</h2>
        <div className="flex gap-4 text-[12px] text-cinza">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-borda-2" /> Previsto</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm ouro-metal" /> Recebido</span>
        </div>
      </div>
      <div className="flex h-48 items-end gap-3" role="img" aria-label="Gráfico de receita prevista e recebida por mês">
        {serie.map((s) => (
          <div key={s.mes} className="flex h-full min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end justify-center gap-1">
              <div className="w-1/3 max-w-5 rounded-t bg-borda-2" style={{ height: `${(s.previsto / max) * 100}%` }} title={`Previsto ${brl(s.previsto)}`} />
              <div className="w-1/3 max-w-5 rounded-t ouro-metal" style={{ height: `${(s.recebido / max) * 100}%` }} title={`Recebido ${brl(s.recebido)}`} />
            </div>
            <span className="text-[11px] text-cinza-2 uppercase">{MESES[Number(s.mes.slice(5)) - 1]}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { pode, perfil } = useAuth()
  const avisar = useAviso()
  const ir = useNavigate()
  const [r, setR] = useState<Resumo | null>(null)
  const [cobrancas, setCobrancas] = useState<CobLista[]>([])
  const [docs, setDocs] = useState<{ tipo: string; titulo: string; venc: string; link: string }[]>([])
  const [terminando, setTerminando] = useState<{ id: string; numero: string; cliente: string; fim: string }[]>([])

  useEffect(() => {
    const hoje = hojeISO()
    const em30 = somarDias(hoje, 30)
    ;(async () => {
      try {
        const { data: d, error } = await supabase.rpc('dashboard_resumo')
        if (error) throw error
        setR(d as Resumo)
        if (pode('financeiro') || pode('contratos')) {
          const { data: c } = await supabase
            .from('cobrancas')
            .select('id,descricao,valor,valor_pago,vencimento,status,contrato:contratos(id,numero),cliente:clientes(nome,telefone)')
            .in('status', ['pendente', 'vencida', 'parcial'])
            .lte('vencimento', hoje)
            .order('vencimento')
            .limit(30)
          setCobrancas((c as unknown as CobLista[]) ?? [])
        }
        const lista: { tipo: string; titulo: string; venc: string; link: string }[] = []
        if (pode('clientes')) {
          const { data: cnh } = await supabase.from('clientes').select('id,nome,cnh_validade').is('excluido_em', null)
            .in('status', ['ativo', 'inadimplente']).lte('cnh_validade', em30).order('cnh_validade').limit(20)
          for (const x of cnh ?? []) lista.push({ tipo: 'CNH', titulo: x.nome, venc: x.cnh_validade, link: `/admin/clientes/${x.id}` })
        }
        if (pode('frota')) {
          const { data: md } = await supabase.from('moto_documentos').select('tipo,validade,moto:motos(id,placa)').is('excluido_em', null)
            .lte('validade', em30).order('validade').limit(20)
          for (const x of (md ?? []) as unknown as { tipo: string; validade: string; moto: { id: string; placa: string } }[])
            lista.push({ tipo: x.tipo.toUpperCase(), titulo: x.moto.placa, venc: x.validade, link: `/admin/frota/${x.moto.id}` })
        }
        setDocs(lista.sort((a, b) => a.venc.localeCompare(b.venc)))
        if (pode('contratos')) {
          const { data: ct } = await supabase.from('cobrancas').select('vencimento,contrato:contratos!inner(id,numero,status,cliente:clientes(nome))')
            .eq('tipo', 'parcela').eq('contrato.status', 'ativo').gte('vencimento', hoje).lte('vencimento', em30).order('vencimento', { ascending: false })
          const fins = new Map<string, { id: string; numero: string; cliente: string; fim: string }>()
          for (const x of (ct ?? []) as unknown as { vencimento: string; contrato: { id: string; numero: string; cliente: { nome: string } } }[]) {
            if (!fins.has(x.contrato.id)) fins.set(x.contrato.id, { id: x.contrato.id, numero: x.contrato.numero, cliente: x.contrato.cliente.nome, fim: x.vencimento })
          }
          // Só os que têm a ÚLTIMA parcela dentro dos 30 dias.
          const ids = [...fins.keys()]
          if (ids.length) {
            const { data: depois } = await supabase.from('cobrancas').select('contrato_id').in('contrato_id', ids).eq('tipo', 'parcela').gt('vencimento', em30)
            const comMais = new Set((depois ?? []).map((x) => x.contrato_id))
            setTerminando([...fins.values()].filter((f) => !comMais.has(f.id)))
          }
        }
      } catch (e) {
        avisar('erro', mensagemErro(e))
      }
    })()
  }, [pode, avisar])

  if (!r) return <Carregando />
  const totalMotos = Object.values(r.motos_por_status).reduce((a, b) => a + b, 0)
  const pct = r.receita_prevista_mes ? Math.min(100, ((r.receita_recebida_mes ?? 0) / r.receita_prevista_mes) * 100) : 0
  const inad = r.carteira_aberta ? ((r.vencido_valor ?? 0) / r.carteira_aberta) * 100 : 0
  const hoje = hojeISO()

  return (
    <>
      <Cabecalho
        titulo={`Olá, ${perfil?.nome.split(' ')[0]}`}
        sub="Visão geral da VIP LOC hoje."
        acoes={
          <>
            {pode('contratos', 'criar') && <Link to="/admin/contratos/novo" className="botao-ouro"><Plus size={16} /> Novo contrato</Link>}
            {pode('financeiro', 'criar') && <Link to="/admin/financeiro" className="botao-sec"><Plus size={16} /> Registrar pagamento</Link>}
            {pode('clientes', 'criar') && <Link to="/admin/clientes?novo=1" className="botao-sec"><Plus size={16} /> Novo cliente</Link>}
            {pode('frota', 'criar') && <Link to="/admin/frota?novo=1" className="botao-sec"><Plus size={16} /> Nova moto</Link>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Ocupação da frota" valor={`${r.ocupacao.toLocaleString('pt-BR')}%`} detalhe={`${r.motos_por_status.alugada ?? 0} de ${totalMotos - (r.motos_por_status.vendida ?? 0)} motos alugadas`} icone={<Bike size={18} />} destaque />
        <Kpi rotulo="Contratos ativos" valor={r.contratos_ativos} detalhe={`${r.contratos_novos_mes} novo(s) no mês${r.aguardando_aprovacao ? ` · ${r.aguardando_aprovacao} aguardando aprovação` : ''}`} icone={<TrendingUp size={18} />} />
        {r.receita_prevista_mes != null && (
          <Kpi
            rotulo="Receita do mês"
            valor={brl(r.receita_recebida_mes)}
            icone={<Wallet size={18} />}
            detalhe={
              <div className="flex flex-col gap-1.5">
                <span>de {brl(r.receita_prevista_mes)} previstos</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-borda-2"><span className="block h-full ouro-metal" style={{ width: `${pct}%` }} /></span>
              </div>
            }
          />
        )}
        {r.vencido_valor != null && (
          <Kpi rotulo="Inadimplência" valor={brl(r.vencido_valor)} detalhe={`${inad.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da carteira em aberto`} icone={<AlertTriangle size={18} />} />
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {Object.entries(STATUS_MOTO).map(([k, [rot, tom]]) => (
          <Link key={k} to={`/admin/frota?status=${k}`}>
            <Selo tom={tom}>{rot}: {r.motos_por_status[k] ?? 0}</Selo>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        {r.serie && <Grafico serie={r.serie} />}
        {(pode('financeiro') || pode('contratos')) && (
          <div className="cartao flex flex-col">
            <div className="flex items-center justify-between border-b border-borda px-5 py-4">
              <h2 className="font-titulo font-bold">Vencendo hoje e vencidas</h2>
              <span className="text-[13px] text-cinza-2">{cobrancas.length}</span>
            </div>
            <ul className="max-h-[320px] divide-y divide-borda overflow-y-auto">
              {cobrancas.length === 0 && <li className="px-5 py-8 text-center text-[14px] text-cinza-2">Nada vencido.</li>}
              {cobrancas.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => c.contrato && ir(`/admin/contratos/${c.contrato.id}`)}>
                    <p className="truncate text-[14px] font-semibold">{c.cliente?.nome ?? c.descricao}</p>
                    <p className="truncate text-[12px] text-cinza-2">
                      {c.descricao} · {c.contrato?.numero} · {c.vencimento === hoje ? 'vence hoje' : `venceu ${data(c.vencimento)}`}
                    </p>
                  </button>
                  <span className={`text-[14px] font-bold tabular-nums ${c.vencimento < hoje ? 'text-erro' : 'text-alerta'}`}>{brl(c.valor - c.valor_pago)}</span>
                  {c.cliente && (
                    <button type="button" aria-label="Cobrar no WhatsApp" title="Cobrar no WhatsApp" onClick={() => cobrarNoWhatsApp(c.cliente!, c, c.contrato ?? undefined, undefined, c.vencimento < hoje ? 'cobranca' : 'lembrete')} className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#25d366] hover:bg-[#25d366]/25">
                      <WhatsIcone />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="cartao">
          <div className="flex items-center gap-2 border-b border-borda px-5 py-4">
            <FileWarning size={17} className="text-alerta" />
            <h2 className="font-titulo font-bold">Documentos vencendo (30 dias)</h2>
          </div>
          <ul className="divide-y divide-borda">
            {docs.length === 0 && <li className="px-5 py-6 text-center text-[14px] text-cinza-2">Nenhum documento vencendo.</li>}
            {docs.map((d, i) => (
              <li key={i}>
                <Link to={d.link} className="flex items-center gap-3 px-5 py-3 hover:bg-white/[0.02]">
                  <Selo tom="alerta">{d.tipo}</Selo>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{d.titulo}</span>
                  <span className={`text-[13px] ${diasAte(d.venc) < 0 ? 'text-erro' : 'text-cinza'}`}>{diasAte(d.venc) < 0 ? `venceu ${data(d.venc)}` : data(d.venc)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="cartao">
          <div className="flex items-center gap-2 border-b border-borda px-5 py-4">
            <CalendarClock size={17} className="text-info" />
            <h2 className="font-titulo font-bold">Contratos terminando (30 dias)</h2>
          </div>
          <ul className="divide-y divide-borda">
            {terminando.length === 0 && <li className="px-5 py-6 text-center text-[14px] text-cinza-2">Nenhum contrato terminando.</li>}
            {terminando.map((t) => (
              <li key={t.id}>
                <Link to={`/admin/contratos/${t.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-white/[0.02]">
                  <span className="font-semibold">{t.numero}</span>
                  <span className="min-w-0 flex-1 truncate text-[14px] text-cinza">{t.cliente}</span>
                  <span className="text-[13px] text-cinza">{data(t.fim)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  )
}
