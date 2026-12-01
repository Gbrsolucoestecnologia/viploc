import { Lock, LockOpen, Minus, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, dataHora, hojeISO, lerValor, placa, somarDias } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { FORMA_PAGAMENTO, STATUS_COBRANCA } from '../lib/tipos'
import { cobrarNoWhatsApp } from '../lib/whatsapp'
import { Abas, Cabecalho, Campo, Carregando, Kpi, Modal, Selo, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'
import { WhatsIcone } from '../ui/icones'
import { RegistrarPagamento } from '../ui/Pagamento'
import { PixBoleto } from '../ui/PixBoleto'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'
import { Dre, FluxoCaixa, presets, SeletorPeriodo } from './Analises'

function DreAba() {
  const { pode } = useAuth()
  const [periodo, setPeriodo] = useState(presets()[3])
  if (!pode('relatorios')) return <Vazio titulo="A DRE exige acesso a Relatórios" texto="Peça a um administrador para liberar o módulo Relatórios no seu perfil." />
  return <div className="flex flex-col gap-4"><SeletorPeriodo valor={periodo} onChange={setPeriodo} /><Dre periodo={periodo} /></div>
}

type Aba = 'receber' | 'pagar' | 'caixa' | 'fluxo' | 'dre'
type Categoria = { id: string; nome: string; tipo: string }
type Receber = {
  id: string; descricao: string; vencimento: string; valor: number; valor_pago: number; status: string; contrato_id: string | null; tipo: string
  contrato: { numero: string } | null; cliente: { nome: string; telefone: string } | null; categoria: { nome: string } | null
}
type Pagar = {
  id: string; descricao: string; fornecedor: string; valor: number; vencimento: string; status: string; pago_em: string | null; pago_valor: number | null
  forma: string | null; recorrente: boolean; categoria: { nome: string } | null; moto: { placa: string } | null
}

export default function Financeiro() {
  const [aba, setAba] = useState<Aba>('receber')
  return (
    <>
      <Cabecalho titulo="Financeiro" sub="Contas a receber, contas a pagar, caixa do dia, fluxo de caixa e DRE." />
      <Abas abas={[['receber', 'Contas a receber'], ['pagar', 'Contas a pagar'], ['caixa', 'Caixa do dia'], ['fluxo', 'Fluxo de caixa'], ['dre', 'DRE']]} ativa={aba} onChange={setAba} />
      <div className="mt-5">
        {aba === 'receber' && <ContasReceber />}
        {aba === 'pagar' && <ContasPagar />}
        {aba === 'caixa' && <Caixa />}
        {aba === 'fluxo' && <FluxoCaixa />}
        {aba === 'dre' && <DreAba />}
      </div>
    </>
  )
}

function useCategorias(tipo: 'receita' | 'despesa') {
  const [cats, setCats] = useState<Categoria[]>([])
  useEffect(() => {
    supabase.from('categorias_financeiras').select('*').eq('tipo', tipo).eq('ativo', true).order('nome').then(({ data: d }) => setCats((d as Categoria[]) ?? []))
  }, [tipo])
  return cats
}

// Régua de inadimplência (aging) e lista de cobranças.
function ContasReceber() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const ir = useNavigate()
  const cats = useCategorias('receita')
  const [status, setStatus] = useState('abertas')
  const [periodo, setPeriodo] = useState('')
  const [versao, setVersao] = useState(0)
  const [pagar, setPagar] = useState<Receber | null>(null)
  const [pix, setPix] = useState<Receber | null>(null)
  const [avulsa, setAvulsa] = useState(false)
  const [nova, setNova] = useState({ descricao: '', valor: '', vencimento: hojeISO(), categoria_id: '', observacao: '' })
  const [aging, setAging] = useState<{ faixa: string; valor: number }[]>([])
  const hoje = hojeISO()

  useEffect(() => {
    supabase.from('cobrancas').select('vencimento,valor,valor_pago').in('status', ['pendente', 'vencida', 'parcial']).then(({ data: d }) => {
      const faixas = [['A vencer', 0], ['1–7 dias', 0], ['8–15 dias', 0], ['16–30 dias', 0], ['+30 dias', 0]] as [string, number][]
      for (const c of d ?? []) {
        const atraso = Math.round((Date.parse(hoje) - Date.parse(c.vencimento)) / 86400000)
        const aberto = Number(c.valor) - Number(c.valor_pago)
        const i = atraso <= 0 ? 0 : atraso <= 7 ? 1 : atraso <= 15 ? 2 : atraso <= 30 ? 3 : 4
        faixas[i][1] += aberto
      }
      setAging(faixas.map(([faixa, valor]) => ({ faixa, valor })))
    })
  }, [versao, hoje])

  async function buscar(c: Consulta) {
    let q = supabase.from('cobrancas').select('id,descricao,vencimento,valor,valor_pago,status,contrato_id,tipo,contrato:contratos(numero),cliente:clientes(nome,telefone),categoria:categorias_financeiras(nome)', { count: 'exact' })
    if (status === 'abertas') q = q.in('status', ['pendente', 'vencida', 'parcial'])
    else if (status === 'vencidas') q = q.in('status', ['vencida', 'parcial']).lt('vencimento', hoje)
    else if (status) q = q.eq('status', status)
    if (periodo === 'hoje') q = q.eq('vencimento', hoje)
    else if (periodo === '7') q = q.gte('vencimento', hoje).lte('vencimento', somarDias(hoje, 7))
    else if (periodo === 'mes') q = q.gte('vencimento', hoje.slice(0, 8) + '01').lte('vencimento', somarDias(hoje.slice(0, 8) + '01', 31).slice(0, 8) + '01')
    if (c.busca) q = q.ilike('descricao', `%${c.busca.replace(/[,()%*]/g, ' ').trim()}%`)
    const { data: d, count, error } = await aplicarConsulta(q, c, { coluna: 'vencimento', asc: true })
    if (error) throw error
    return { linhas: d as unknown as Receber[], total: count ?? 0 }
  }

  async function salvarAvulsa() {
    const { error } = await supabase.rpc('cobranca_avulsa', { p: { ...nova, valor: lerValor(nova.valor) } })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Lançamento criado.')
    setAvulsa(false)
    setNova({ descricao: '', valor: '', vencimento: hojeISO(), categoria_id: '', observacao: '' })
    setVersao((v) => v + 1)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {aging.map((a, i) => (
          <Kpi key={a.faixa} rotulo={a.faixa} valor={<span className={i > 0 && a.valor > 0 ? (i >= 3 ? 'text-erro' : 'text-alerta') : ''}>{brl(a.valor)}</span>} />
        ))}
      </div>
      <Tabela<Receber>
        buscar={buscar}
        dependencias={[status, periodo, versao]}
        chaveLinha={(l) => l.id}
        placeholderBusca="Descrição (ex.: Parcela 3)"
        filtros={
          <>
            <select aria-label="Situação" className="campo w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="abertas">Em aberto</option>
              <option value="vencidas">Vencidas</option>
              <option value="paga">Pagas</option>
              <option value="cancelada">Canceladas</option>
              <option value="">Todas</option>
            </select>
            <select aria-label="Período" className="campo w-auto" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
              <option value="">Qualquer data</option>
              <option value="hoje">Vencem hoje</option>
              <option value="7">Próximos 7 dias</option>
              <option value="mes">Este mês</option>
            </select>
            {pode('financeiro', 'criar') && <button type="button" className="botao-sec" onClick={() => setAvulsa(true)}><Plus size={16} /> Lançamento avulso</button>}
          </>
        }
        onLinha={(l) => l.contrato_id && ir(`/admin/contratos/${l.contrato_id}`)}
        colunas={[
          { chave: 'venc', titulo: 'Vencimento', ordenar: 'vencimento', mobile: 'meta', render: (l) => <span className={['vencida', 'parcial'].includes(l.status) && l.vencimento < hoje ? 'text-erro' : ''}>{data(l.vencimento)}</span> },
          { chave: 'desc', titulo: 'Descrição', mobile: 'titulo', render: (l) => <span className="font-semibold">{l.descricao}</span> },
          { chave: 'cli', titulo: 'Cliente', mobile: 'sub', render: (l) => `${l.cliente?.nome ?? '—'}${l.contrato ? ` · ${l.contrato.numero}` : ''}` },
          { chave: 'cat', titulo: 'Categoria', render: (l) => <span className="text-cinza">{l.categoria?.nome ?? '—'}</span> },
          { chave: 'valor', titulo: 'Em aberto', ordenar: 'valor', classe: 'text-right', render: (l) => <span className="tabular-nums">{brl(l.valor - l.valor_pago)}</span> },
          { chave: 'st', titulo: 'Situação', ordenar: 'status', render: (l) => <SeloStatus mapa={STATUS_COBRANCA} valor={l.status} /> },
          {
            chave: 'acoes', titulo: '', render: (l) => ['pendente', 'vencida', 'parcial'].includes(l.status) ? (
              <span className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                {l.cliente && <button type="button" className="flex size-10 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#25d366]" aria-label="Cobrar no WhatsApp" onClick={() => cobrarNoWhatsApp(l.cliente!, l, l.contrato ?? undefined, undefined, l.vencimento < hoje ? 'cobranca' : 'lembrete')}><WhatsIcone /></button>}
                {pode('financeiro', 'criar') && l.cliente && l.tipo !== 'caucao' && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" aria-label="Pix ou boleto" onClick={() => setPix(l)}>Pix</button>}
                {pode('financeiro', 'criar') && <button type="button" className="botao-ouro min-h-10 px-3 text-[13px]" onClick={() => setPagar(l)}>Receber</button>}
              </span>
            ) : null,
          },
        ]}
        exportar={{ nome: 'contas-a-receber', colunas: [['Vencimento', (l) => data(l.vencimento)], ['Descrição', (l) => l.descricao], ['Cliente', (l) => l.cliente?.nome], ['Contrato', (l) => l.contrato?.numero], ['Valor', (l) => l.valor], ['Pago', (l) => l.valor_pago], ['Situação', (l) => STATUS_COBRANCA[l.status]?.[0]]] }}
        vazio={{ titulo: 'Nenhuma cobrança neste filtro' }}
      />
      {pix && pix.cliente && <PixBoleto cobranca={pix} cliente={pix.cliente} onFechar={() => { setPix(null); setVersao((v) => v + 1) }} />}
      {pagar && <RegistrarPagamento cobranca={pagar} onFechar={() => setPagar(null)} onFeito={() => { setPagar(null); setVersao((v) => v + 1) }} />}
      <Modal aberto={avulsa} onFechar={() => setAvulsa(false)} titulo="Lançamento avulso a receber" largura="sm"
        rodape={<><button type="button" className="botao-sec" onClick={() => setAvulsa(false)}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvarAvulsa}>Salvar</button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Descrição" className="sm:col-span-2" ajuda="Ex.: venda de moto, entrada de troca, multa repassada, acessórios.">{(p) => <input {...p} className="campo" value={nova.descricao} onChange={(e) => setNova({ ...nova, descricao: e.target.value })} />}</Campo>
          <Campo rotulo="Valor (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={nova.valor} onChange={(e) => setNova({ ...nova, valor: e.target.value })} />}</Campo>
          <Campo rotulo="Vencimento">{(p) => <input {...p} type="date" className="campo" value={nova.vencimento} onChange={(e) => setNova({ ...nova, vencimento: e.target.value })} />}</Campo>
          <Campo rotulo="Categoria" className="sm:col-span-2">{(p) => <select {...p} className="campo" value={nova.categoria_id} onChange={(e) => setNova({ ...nova, categoria_id: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>}</Campo>
        </div>
      </Modal>
    </div>
  )
}

function ContasPagar() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const cats = useCategorias('despesa')
  const [status, setStatus] = useState('aberta')
  const [versao, setVersao] = useState(0)
  const [nova, setNova] = useState(false)
  const [f, setF] = useState({ descricao: '', fornecedor: '', valor: '', vencimento: hojeISO(), categoria_id: '', moto_id: '', recorrente: false, observacao: '' })
  const [motos, setMotos] = useState<{ id: string; placa: string; modelo: string }[]>([])
  const [baixa, setBaixa] = useState<Pagar | null>(null)
  const [bx, setBx] = useState({ data: hojeISO(), valor: '', forma: 'pix' })
  const hoje = hojeISO()

  useEffect(() => {
    supabase.from('motos').select('id,placa,modelo').is('excluido_em', null).order('placa').then(({ data: d }) => setMotos(d ?? []))
  }, [])

  async function buscar(c: Consulta) {
    let q = supabase.from('contas_pagar').select('*, categoria:categorias_financeiras(nome), moto:motos(placa)', { count: 'exact' })
    if (status) q = q.eq('status', status)
    if (c.busca) {
      const b = c.busca.replace(/[,()%*]/g, ' ').trim()
      q = q.or(`descricao.ilike.%${b}%,fornecedor.ilike.%${b}%`)
    }
    const { data: d, count, error } = await aplicarConsulta(q, c, { coluna: 'vencimento', asc: true })
    if (error) throw error
    return { linhas: d as unknown as Pagar[], total: count ?? 0 }
  }

  async function salvar() {
    const v = lerValor(f.valor)
    if (f.descricao.trim().length < 3 || !v) return avisar('erro', 'Informe descrição e valor.')
    const { error } = await supabase.from('contas_pagar').insert({ ...f, valor: v, categoria_id: f.categoria_id || null, moto_id: f.moto_id || null })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Conta cadastrada.')
    setNova(false)
    setF({ descricao: '', fornecedor: '', valor: '', vencimento: hojeISO(), categoria_id: '', moto_id: '', recorrente: false, observacao: '' })
    setVersao((x) => x + 1)
  }

  async function darBaixa() {
    if (!baixa) return
    const { error } = await supabase.rpc('pagar_conta', { p_id: baixa.id, p_data: bx.data, p_valor: lerValor(bx.valor) ?? baixa.valor, p_forma: bx.forma })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', baixa.recorrente ? 'Conta paga. A do próximo mês já foi criada.' : 'Conta paga.')
    setBaixa(null)
    setVersao((x) => x + 1)
  }

  async function cancelar(c: Pagar) {
    const r = await confirmar({ titulo: 'Cancelar conta', texto: `Cancelar "${c.descricao}"?`, botao: 'Cancelar conta', perigo: true, motivo: 'obrigatorio' })
    if (!r.ok) return
    const { error } = await supabase.from('contas_pagar').update({ status: 'cancelada', cancelada_motivo: r.motivo }).eq('id', c.id)
    if (error) return avisar('erro', mensagemErro(error))
    setVersao((x) => x + 1)
  }

  return (
    <>
      <Tabela<Pagar>
        buscar={buscar}
        dependencias={[status, versao]}
        chaveLinha={(l) => l.id}
        placeholderBusca="Descrição ou fornecedor"
        filtros={
          <>
            <select aria-label="Situação" className="campo w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="aberta">Em aberto</option><option value="paga">Pagas</option><option value="cancelada">Canceladas</option><option value="">Todas</option>
            </select>
            {pode('financeiro', 'criar') && <button type="button" className="botao-ouro" onClick={() => setNova(true)}><Plus size={16} /> Nova conta</button>}
          </>
        }
        colunas={[
          { chave: 'venc', titulo: 'Vencimento', ordenar: 'vencimento', mobile: 'meta', render: (l) => <span className={l.status === 'aberta' && l.vencimento < hoje ? 'text-erro' : ''}>{data(l.vencimento)}</span> },
          { chave: 'desc', titulo: 'Descrição', mobile: 'titulo', render: (l) => <span className="font-semibold">{l.descricao}{l.recorrente ? <span className="ml-2 text-[11px] font-normal text-cinza-2">mensal</span> : null}</span> },
          { chave: 'forn', titulo: 'Fornecedor / moto', mobile: 'sub', render: (l) => [l.fornecedor, l.moto ? placa(l.moto.placa) : ''].filter(Boolean).join(' · ') || '—' },
          { chave: 'cat', titulo: 'Categoria', render: (l) => <span className="text-cinza">{l.categoria?.nome ?? '—'}</span> },
          { chave: 'valor', titulo: 'Valor', ordenar: 'valor', classe: 'text-right', render: (l) => <span className="tabular-nums">{brl(l.status === 'paga' ? l.pago_valor : l.valor)}</span> },
          { chave: 'st', titulo: 'Situação', render: (l) => <Selo tom={l.status === 'paga' ? 'ok' : l.status === 'cancelada' ? 'neutro' : l.vencimento < hoje ? 'erro' : 'alerta'}>{l.status === 'paga' ? `Paga ${data(l.pago_em)}` : l.status === 'cancelada' ? 'Cancelada' : l.vencimento < hoje ? 'Vencida' : 'Em aberto'}</Selo> },
          {
            chave: 'acoes', titulo: '', render: (l) => l.status === 'aberta' && pode('financeiro', 'editar') ? (
              <span className="flex justify-end gap-2">
                <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => cancelar(l)}>Cancelar</button>
                <button type="button" className="botao-ouro min-h-10 px-3 text-[13px]" onClick={() => { setBaixa(l); setBx({ data: hojeISO(), valor: String(l.valor).replace('.', ','), forma: 'pix' }) }}>Pagar</button>
              </span>
            ) : null,
          },
        ]}
        exportar={{ nome: 'contas-a-pagar', colunas: [['Vencimento', (l) => data(l.vencimento)], ['Descrição', (l) => l.descricao], ['Fornecedor', (l) => l.fornecedor], ['Moto', (l) => l.moto?.placa], ['Categoria', (l) => l.categoria?.nome], ['Valor', (l) => l.valor], ['Situação', (l) => l.status], ['Pago em', (l) => data(l.pago_em)]] }}
        vazio={{ titulo: 'Nenhuma conta neste filtro' }}
      />
      <Modal aberto={nova} onFechar={() => setNova(false)} titulo="Nova conta a pagar" largura="md"
        rodape={<><button type="button" className="botao-sec" onClick={() => setNova(false)}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvar}>Salvar</button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Descrição" className="sm:col-span-2">{(p) => <input {...p} className="campo" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />}</Campo>
          <Campo rotulo="Valor (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />}</Campo>
          <Campo rotulo="Vencimento">{(p) => <input {...p} type="date" className="campo" value={f.vencimento} onChange={(e) => setF({ ...f, vencimento: e.target.value })} />}</Campo>
          <Campo rotulo="Categoria">{(p) => <select {...p} className="campo" value={f.categoria_id} onChange={(e) => setF({ ...f, categoria_id: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>}</Campo>
          <Campo rotulo="Fornecedor">{(p) => <input {...p} className="campo" value={f.fornecedor} onChange={(e) => setF({ ...f, fornecedor: e.target.value })} />}</Campo>
          <Campo rotulo="Moto (centro de custo)" className="sm:col-span-2" ajuda="Vincule IPVA, seguro, peças etc. para calcular a rentabilidade da moto.">
            {(p) => <select {...p} className="campo" value={f.moto_id} onChange={(e) => setF({ ...f, moto_id: e.target.value })}><option value="">Nenhuma</option>{motos.map((m) => <option key={m.id} value={m.id}>{placa(m.placa)} — {m.modelo}</option>)}</select>}
          </Campo>
          <label className="flex min-h-11 items-center gap-3 text-[14px] sm:col-span-2">
            <input type="checkbox" className="size-5 accent-[#d4af37]" checked={f.recorrente} onChange={(e) => setF({ ...f, recorrente: e.target.checked })} />
            Repetir todo mês (ao pagar, cria a do mês seguinte)
          </label>
        </div>
      </Modal>
      <Modal aberto={!!baixa} onFechar={() => setBaixa(null)} titulo={`Pagar: ${baixa?.descricao ?? ''}`} largura="sm"
        rodape={<><button type="button" className="botao-sec" onClick={() => setBaixa(null)}>Cancelar</button><button type="button" className="botao-ouro" onClick={darBaixa}>Confirmar pagamento</button></>}>
        <div className="grid gap-4">
          <Campo rotulo="Data">{(p) => <input {...p} type="date" max={hoje} className="campo" value={bx.data} onChange={(e) => setBx({ ...bx, data: e.target.value })} />}</Campo>
          <Campo rotulo="Valor pago (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={bx.valor} onChange={(e) => setBx({ ...bx, valor: e.target.value })} />}</Campo>
          <Campo rotulo="Forma">{(p) => <select {...p} className="campo" value={bx.forma} onChange={(e) => setBx({ ...bx, forma: e.target.value })}>{Object.entries(FORMA_PAGAMENTO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
        </div>
      </Modal>
    </>
  )
}

type Resumo = { sessao: { id: string; aberto_em: string; saldo_inicial: number }; por_forma: Record<string, { entradas: number | null; saidas: number | null }>; dinheiro_esperado: number; entradas: number; saidas: number }
type Mov = { id: string; tipo: string; forma: string; valor: number; descricao: string; criado_em: string; autor: { nome: string } | null }

function Caixa() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [resumo, setResumo] = useState<Resumo | null | undefined>(undefined)
  const [movs, setMovs] = useState<Mov[]>([])
  const [historico, setHistorico] = useState<{ id: string; aberto_em: string; fechado_em: string; diferenca: number; dinheiro_contado: number }[]>([])
  const [abrir, setAbrir] = useState(false)
  const [fechar, setFechar] = useState(false)
  const [mov, setMov] = useState<'entrada' | 'saida' | null>(null)
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  const [forma, setForma] = useState('dinheiro')

  const carregar = useCallback(async () => {
    const { data: r } = await supabase.rpc('caixa_resumo', {})
    setResumo((r as Resumo) ?? null)
    if (r) {
      const { data: m } = await supabase.from('caixa_movimentos').select('*, autor:profiles!caixa_movimentos_criado_por_fkey(nome)').eq('sessao_id', (r as Resumo).sessao.id).order('criado_em', { ascending: false })
      setMovs((m as unknown as Mov[]) ?? [])
    }
    const { data: h } = await supabase.from('caixa_sessoes').select('id,aberto_em,fechado_em,diferenca,dinheiro_contado').not('fechado_em', 'is', null).order('fechado_em', { ascending: false }).limit(10)
    setHistorico(h ?? [])
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function rpc(nome: string, args: Record<string, unknown>, ok: string) {
    const { data: d, error } = await supabase.rpc(nome, args)
    if (error) {
      avisar('erro', mensagemErro(error))
      return null
    }
    avisar('ok', ok)
    setAbrir(false)
    setFechar(false)
    setMov(null)
    setValor('')
    setDesc('')
    carregar()
    return d
  }

  if (resumo === undefined) return <Carregando />
  const podeMexer = pode('financeiro', 'criar')

  return (
    <div className="flex flex-col gap-4">
      {!resumo ? (
        <div className="cartao flex flex-col items-start gap-3 p-6">
          <p className="flex items-center gap-2 font-titulo text-lg font-bold"><Lock size={18} className="text-cinza-2" /> Caixa fechado</p>
          <p className="text-[14px] text-cinza">Abra o caixa para registrar entradas e saídas do dia. Pagamentos recebidos com o caixa aberto entram nele automaticamente.</p>
          {podeMexer && <button type="button" className="botao-ouro" onClick={() => { setValor('0'); setAbrir(true) }}><LockOpen size={16} /> Abrir caixa</button>}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-cinza">Caixa aberto desde <strong className="text-branco">{dataHora(resumo.sessao.aberto_em)}</strong> com {brl(resumo.sessao.saldo_inicial)}.</p>
            {podeMexer && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="botao-sec" onClick={() => setMov('entrada')}><Plus size={16} /> Entrada</button>
                <button type="button" className="botao-sec" onClick={() => setMov('saida')}><Minus size={16} /> Saída</button>
                <button type="button" className="botao-ouro" onClick={() => { setValor(String(resumo.dinheiro_esperado).replace('.', ',')); setFechar(true) }}><Lock size={16} /> Fechar caixa</button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi rotulo="Entradas" valor={<span className="text-ok">{brl(resumo.entradas)}</span>} />
            <Kpi rotulo="Saídas" valor={<span className="text-erro">{brl(resumo.saidas)}</span>} />
            <Kpi rotulo="Dinheiro na gaveta" valor={brl(resumo.dinheiro_esperado)} detalhe="saldo inicial + dinheiro" destaque />
            <Kpi rotulo="Movimentos" valor={movs.length} />
          </div>
          <div className="cartao overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead><tr className="border-b border-borda text-[11px] tracking-wider text-cinza-2 uppercase"><th className="px-4 py-3">Forma</th><th className="px-4 py-3 text-right">Entradas</th><th className="px-4 py-3 text-right">Saídas</th></tr></thead>
              <tbody>
                {Object.entries(resumo.por_forma).map(([f, v]) => (
                  <tr key={f} className="border-b border-borda last:border-0"><td className="px-4 py-2.5">{FORMA_PAGAMENTO[f]}</td><td className="px-4 py-2.5 text-right tabular-nums">{brl(v.entradas ?? 0)}</td><td className="px-4 py-2.5 text-right tabular-nums">{brl(v.saidas ?? 0)}</td></tr>
                ))}
                {Object.keys(resumo.por_forma).length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-cinza-2">Sem movimentos ainda.</td></tr>}
              </tbody>
            </table>
          </div>
          {movs.length > 0 && (
            <ul className="cartao divide-y divide-borda">
              {movs.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3 text-[14px]">
                  <span className={`w-24 shrink-0 font-semibold tabular-nums ${m.tipo === 'entrada' ? 'text-ok' : 'text-erro'}`}>{m.tipo === 'entrada' ? '+' : '−'}{brl(m.valor)}</span>
                  <span className="min-w-0 flex-1 truncate">{m.descricao}</span>
                  <span className="hidden text-cinza-2 sm:inline">{FORMA_PAGAMENTO[m.forma]} · {m.autor?.nome}</span>
                  <span className="text-[12px] text-cinza-2">{dataHora(m.criado_em).slice(-5)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {historico.length > 0 && (
        <div className="cartao">
          <p className="border-b border-borda px-5 py-3 font-titulo font-bold">Fechamentos anteriores</p>
          {historico.length === 0 ? <Vazio titulo="Nenhum" /> : (
            <ul className="divide-y divide-borda">
              {historico.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[14px]">
                  <span>{dataHora(h.aberto_em)} → {dataHora(h.fechado_em)}</span>
                  <span className="ml-auto">Contado {brl(h.dinheiro_contado)}</span>
                  <Selo tom={Number(h.diferenca) === 0 ? 'ok' : 'erro'}>Diferença {brl(h.diferenca)}</Selo>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Modal aberto={abrir} onFechar={() => setAbrir(false)} titulo="Abrir caixa" largura="sm" rodape={<button type="button" className="botao-ouro" onClick={() => rpc('caixa_abrir', { p_saldo_inicial: lerValor(valor) ?? 0 }, 'Caixa aberto.')}>Abrir</button>}>
        <Campo rotulo="Dinheiro na gaveta (troco inicial)">{(p) => <input {...p} inputMode="decimal" className="campo" value={valor} onChange={(e) => setValor(e.target.value)} />}</Campo>
      </Modal>
      <Modal aberto={!!mov} onFechar={() => setMov(null)} titulo={mov === 'entrada' ? 'Entrada no caixa' : 'Saída do caixa'} largura="sm"
        rodape={<button type="button" className="botao-ouro" onClick={() => rpc('caixa_movimentar', { p_tipo: mov, p_forma: forma, p_valor: lerValor(valor), p_descricao: desc }, 'Movimento lançado.')}>Lançar</button>}>
        <div className="grid gap-4">
          <Campo rotulo="Descrição">{(p) => <input {...p} className="campo" value={desc} onChange={(e) => setDesc(e.target.value)} />}</Campo>
          <Campo rotulo="Valor (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={valor} onChange={(e) => setValor(e.target.value)} />}</Campo>
          <Campo rotulo="Forma">{(p) => <select {...p} className="campo" value={forma} onChange={(e) => setForma(e.target.value)}>{Object.entries(FORMA_PAGAMENTO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
        </div>
      </Modal>
      <Modal aberto={fechar} onFechar={() => setFechar(false)} titulo="Fechar caixa" largura="sm"
        rodape={<button type="button" className="botao-ouro" onClick={async () => { const r = (await rpc('caixa_fechar', { p_dinheiro_contado: lerValor(valor) ?? 0, p_observacao: desc }, 'Caixa fechado.')) as { diferenca: number } | null; if (r && r.diferenca !== 0) avisar('info', `Diferença de ${brl(r.diferenca)} registrada.`) }}>Fechar caixa</button>}>
        <div className="grid gap-4">
          <p className="text-[14px] text-cinza">Esperado na gaveta: <strong className="text-branco">{brl(resumo?.dinheiro_esperado)}</strong>. Conte o dinheiro e informe abaixo.</p>
          <Campo rotulo="Dinheiro contado (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={valor} onChange={(e) => setValor(e.target.value)} />}</Campo>
          <Campo rotulo="Observação">{(p) => <input {...p} className="campo" value={desc} onChange={(e) => setDesc(e.target.value)} />}</Campo>
        </div>
      </Modal>
    </div>
  )
}
