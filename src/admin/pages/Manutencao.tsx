import { CalendarPlus, Plus, Wrench } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, dataHora, hojeISO, placa, primeiroNome, somarDias } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { OS_STATUS, OS_TIPO, SITUACAO_REVISAO } from '../lib/tipos'
import { configuracoes, linkWhatsApp, preencher } from '../lib/whatsapp'
import { Abas, Cabecalho, Campo, Carregando, Kpi, Modal, Selo, SeloStatus, useAviso, Vazio } from '../ui/base'
import { Ranking } from '../ui/Graficos'
import { WhatsIcone } from '../ui/icones'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'

export type Previsao = {
  moto_id: string; placa: string; modelo: string; status: string; km_atual: number; plano_id: string; item: string
  ultimo_km: number | null; ultima_data: string | null; proximo_km: number | null; proxima_data: string | null
  km_restante: number | null; dias_restantes: number | null; situacao: string; cliente_nome: string | null; cliente_telefone: string | null
}
type OSLinha = {
  id: string; numero: string; tipo: string; status: string; km: number | null; oficina: string; total: number; entrada: string | null; saida: string | null
  agendada_para: string | null; criado_em: string; moto: { placa: string; marca: string; modelo: string } | null
}
type Aba = 'revisoes' | 'os' | 'indicadores'

export const faltam = (p: Pick<Previsao, 'km_restante' | 'dias_restantes'>) =>
  [p.km_restante != null ? (p.km_restante <= 0 ? `${Math.abs(p.km_restante).toLocaleString('pt-BR')} km atrasada` : `faltam ${p.km_restante.toLocaleString('pt-BR')} km`) : null,
    p.dias_restantes != null ? (p.dias_restantes <= 0 ? `${Math.abs(p.dias_restantes)} dia(s) atrasada` : `${p.dias_restantes} dia(s)`) : null]
    .filter(Boolean).join(' · ')

// Mensagem pronta de agendamento de revisão para o cliente.
export async function agendarNoWhatsApp(p: Previsao, quando?: string) {
  if (!p.cliente_telefone) return
  const cfg = await configuracoes()
  const modelo = cfg?.mensagens?.revisao || 'Olá, {{cliente.primeiro_nome}}! A moto {{moto.placa}} está perto da revisão ({{revisao.item}}). Vamos agendar?'
  const msg = preencher(modelo, {
    'cliente.nome': p.cliente_nome, 'cliente.primeiro_nome': primeiroNome(p.cliente_nome ?? ''), 'moto.placa': placa(p.placa),
    'revisao.item': p.item, 'revisao.data': quando ? dataHora(quando) : 'o melhor dia para você',
  })
  window.open(linkWhatsApp(p.cliente_telefone, msg), '_blank', 'noopener')
}

export default function Manutencao() {
  const { pode } = useAuth()
  const [params, setParams] = useSearchParams()
  const [aba, setAba] = useState<Aba>((params.get('aba') as Aba) || 'revisoes')
  const [nova, setNova] = useState<{ moto?: string; planos?: string[] } | null>(params.get('nova') ? { moto: params.get('moto') ?? undefined } : null)
  const ir = useNavigate()
  return (
    <>
      <Cabecalho
        titulo="Revisões & Manutenção"
        sub="Plano preventivo, ordens de serviço e custos de oficina."
        acoes={pode('manutencao', 'criar') && <button type="button" className="botao-ouro" onClick={() => setNova({})}><Plus size={16} /> Nova OS</button>}
      />
      <Abas abas={[['revisoes', 'Revisões'], ['os', 'Ordens de serviço'], ['indicadores', 'Indicadores']]} ativa={aba} onChange={setAba} />
      <div className="mt-5">
        {aba === 'revisoes' && <Revisoes onAbrirOS={(moto, planos) => setNova({ moto, planos })} />}
        {aba === 'os' && <ListaOS />}
        {aba === 'indicadores' && <Indicadores />}
      </div>
      {nova && <NovaOS motoId={nova.moto} planos={nova.planos} onFechar={() => { setNova(null); setParams({}) }} onCriada={(id) => ir(`/admin/manutencao/os/${id}`)} />}
    </>
  )
}

function Revisoes({ onAbrirOS }: { onAbrirOS: (moto: string, planos: string[]) => void }) {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [lista, setLista] = useState<Previsao[] | null>(null)
  const [filtro, setFiltro] = useState<'atencao' | 'todas'>('atencao')
  useEffect(() => {
    supabase.rpc('manutencao_previsao', {}).then(({ data: d, error }) => {
      if (error) avisar('erro', mensagemErro(error))
      setLista((d as Previsao[]) ?? [])
    })
  }, [avisar])
  if (!lista) return <Carregando />
  const vis = filtro === 'atencao' ? lista.filter((p) => p.situacao !== 'ok') : lista
  const venc = lista.filter((p) => p.situacao === 'vencida').length
  const prox = lista.filter((p) => p.situacao === 'proxima').length
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi rotulo="Revisões vencidas" valor={<span className={venc ? 'text-erro' : ''}>{venc}</span>} />
        <Kpi rotulo="Próximas" valor={<span className={prox ? 'text-alerta' : ''}>{prox}</span>} detalhe="dentro do aviso de km ou dias" />
        <Kpi rotulo="Itens acompanhados" valor={lista.length} detalhe="motos × itens do plano" />
      </div>
      <div className="flex gap-2">
        {(['atencao', 'todas'] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${filtro === f ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>
            {f === 'atencao' ? `Precisam de atenção (${venc + prox})` : `Todas (${lista.length})`}
          </button>
        ))}
      </div>
      {vis.length === 0 ? <div className="cartao"><Vazio titulo="Tudo em dia" texto="Nenhuma revisão vencida ou próxima. Ajuste os itens em Configurações → Planos de manutenção." /></div> : (
        <ul className="cartao divide-y divide-borda">
          {vis.map((p) => (
            <li key={p.moto_id + p.plano_id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold"><Link to={`/admin/frota/${p.moto_id}`} className="font-titulo tracking-wide hover:text-ouro-claro">{placa(p.placa)}</Link> · {p.item}</p>
                <p className="text-[12px] text-cinza-2">
                  {p.modelo} · {p.km_atual.toLocaleString('pt-BR')} km{p.proximo_km ? ` · próxima em ${p.proximo_km.toLocaleString('pt-BR')} km` : ''}{p.proxima_data ? ` · até ${data(p.proxima_data)}` : ''}
                  {p.cliente_nome ? ` · com ${p.cliente_nome}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-cinza">{faltam(p)}</span>
                <SeloStatus mapa={SITUACAO_REVISAO} valor={p.situacao} />
                {p.cliente_telefone && (
                  <button type="button" className="flex size-10 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#25d366]" aria-label="Agendar revisão no WhatsApp" title="Agendar com o cliente no WhatsApp" onClick={() => agendarNoWhatsApp(p)}><WhatsIcone /></button>
                )}
                {pode('manutencao', 'criar') && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => onAbrirOS(p.moto_id, [p.plano_id])}><Wrench size={14} /> Abrir OS</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ListaOS() {
  const ir = useNavigate()
  const [status, setStatus] = useState('')
  const [tipo, setTipo] = useState('')
  async function buscar(c: Consulta) {
    let q = supabase.from('ordens_servico').select('id,numero,tipo,status,km,oficina,total,entrada,saida,agendada_para,criado_em,moto:motos!inner(placa,marca,modelo)', { count: 'exact' })
    if (status) q = q.eq('status', status)
    if (tipo) q = q.eq('tipo', tipo)
    if (c.busca) {
      const b = c.busca.replace(/[,()%*]/g, ' ').trim()
      const p = b.toUpperCase().replace(/[^A-Z0-9]/g, '')
      q = p.length >= 3 && !/^OS/.test(p) ? q.ilike('moto.placa', `%${p}%`) : q.or(`numero.ilike.%${b}%,oficina.ilike.%${b}%`)
    }
    const { data: d, count, error } = await aplicarConsulta(q, c, { coluna: 'criado_em', asc: false })
    if (error) throw error
    return { linhas: d as unknown as OSLinha[], total: count ?? 0 }
  }
  return (
    <Tabela<OSLinha>
      buscar={buscar}
      dependencias={[status, tipo]}
      chaveLinha={(l) => l.id}
      onLinha={(l) => ir(`/admin/manutencao/os/${l.id}`)}
      placeholderBusca="Nº da OS, placa ou oficina"
      filtros={
        <>
          <select aria-label="Filtrar por status" className="campo w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos os status</option>
            {Object.entries(OS_STATUS).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
          </select>
          <select aria-label="Filtrar por tipo" className="campo w-auto" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos os tipos</option>
            {Object.entries(OS_TIPO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
          </select>
        </>
      }
      colunas={[
        { chave: 'numero', titulo: 'OS', ordenar: 'numero', mobile: 'titulo', render: (l) => <span className="font-semibold">{l.numero} <span className="font-normal text-cinza">· {placa(l.moto?.placa)}</span></span> },
        { chave: 'tipo', titulo: 'Tipo', mobile: 'sub', render: (l) => <span className="text-cinza">{OS_TIPO[l.tipo]} · {l.moto?.marca} {l.moto?.modelo}</span> },
        { chave: 'oficina', titulo: 'Oficina', render: (l) => l.oficina || '—' },
        { chave: 'data', titulo: 'Entrada / saída', ordenar: 'criado_em', render: (l) => <span className="text-[13px] text-cinza">{l.status === 'agendada' ? `agendada ${dataHora(l.agendada_para)}` : `${dataHora(l.entrada)}${l.saida ? ` → ${dataHora(l.saida)}` : ''}`}</span> },
        { chave: 'total', titulo: 'Total', ordenar: 'total', render: (l) => <span className="tabular-nums">{l.status === 'concluida' ? brl(l.total) : '—'}</span> },
        { chave: 'status', titulo: 'Status', ordenar: 'status', mobile: 'meta', render: (l) => <SeloStatus mapa={OS_STATUS} valor={l.status} /> },
      ]}
      exportar={{
        nome: 'ordens-de-servico',
        colunas: [['OS', (l) => l.numero], ['Placa', (l) => placa(l.moto?.placa)], ['Moto', (l) => `${l.moto?.marca} ${l.moto?.modelo}`], ['Tipo', (l) => OS_TIPO[l.tipo]],
          ['Status', (l) => OS_STATUS[l.status]?.[0]], ['Oficina', (l) => l.oficina], ['Entrada', (l) => dataHora(l.entrada)], ['Saída', (l) => dataHora(l.saida)], ['Total', (l) => Number(l.total)]],
      }}
      vazio={{ titulo: 'Nenhuma OS encontrada', texto: 'Abra uma OS pela aba Revisões ou pelo botão “Nova OS”.' }}
    />
  )
}

type Indic = {
  total: number; quantidade: number; tempo_medio_parada: number | null; cobrado_clientes: number
  por_moto: { moto_id: string; placa: string; modelo: string; quantidade: number; custo: number; km_rodado: number; custo_km: number | null; dias_parada: number }[]
  por_tipo: { tipo: string; quantidade: number; custo: number }[]
  por_fornecedor: { oficina: string; quantidade: number; custo: number }[]
  mais_ocorrencias: { placa: string; modelo: string; quantidade: number }[]
}
function Indicadores() {
  const avisar = useAviso()
  const [dias, setDias] = useState(90)
  const [r, setR] = useState<Indic | null>(null)
  useEffect(() => {
    const fim = hojeISO()
    supabase.rpc('rel_manutencao', { p_ini: somarDias(fim, -dias + 1), p_fim: fim }).then(({ data: d, error }) => {
      if (error) avisar('erro', mensagemErro(error))
      setR(d as Indic)
    })
  }, [dias, avisar])
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {[30, 90, 180, 365].map((d) => (
          <button key={d} type="button" aria-pressed={dias === d} onClick={() => { setR(null); setDias(d) }} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${dias === d ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>
            {d === 365 ? '12 meses' : `${d} dias`}
          </button>
        ))}
      </div>
      {!r ? <Carregando /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi rotulo="Custo de manutenção" valor={brl(r.total)} detalhe={`${r.quantidade} OS concluída(s)`} destaque />
            <Kpi rotulo="Tempo médio parada" valor={r.tempo_medio_parada == null ? '—' : `${String(r.tempo_medio_parada).replace('.', ',')} dia(s)`} />
            <Kpi rotulo="Cobrado de clientes" valor={brl(r.cobrado_clientes)} detalhe="avarias por mau uso" />
            <Kpi rotulo="Custo médio por OS" valor={r.quantidade ? brl(r.total / r.quantidade) : '—'} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="cartao p-5">
              <h2 className="mb-4 font-titulo font-bold">Custo por moto</h2>
              {r.por_moto.length === 0 ? <Vazio titulo="Sem OS no período" /> : (
                <Ranking formatar={brl} itens={r.por_moto.slice(0, 10).map((m) => ({
                  rotulo: <><strong>{placa(m.placa)}</strong> <span className="text-cinza">{m.modelo}</span></>, valor: Number(m.custo),
                  detalhe: `${m.quantidade} OS · ${m.km_rodado.toLocaleString('pt-BR')} km rodados${m.custo_km != null ? ` · ${brl(m.custo_km)}/km` : ''} · ${String(m.dias_parada ?? 0).replace('.', ',')} dia(s) parada`,
                }))} />
              )}
            </div>
            <div className="flex flex-col gap-4">
              <div className="cartao p-5">
                <h2 className="mb-4 font-titulo font-bold">Por tipo</h2>
                {r.por_tipo.length === 0 ? <p className="text-[14px] text-cinza-2">—</p> : <Ranking formatar={brl} itens={r.por_tipo.map((t) => ({ rotulo: `${OS_TIPO[t.tipo]} (${t.quantidade})`, valor: Number(t.custo) }))} />}
              </div>
              <div className="cartao p-5">
                <h2 className="mb-4 font-titulo font-bold">Por oficina / fornecedor</h2>
                {r.por_fornecedor.length === 0 ? <p className="text-[14px] text-cinza-2">—</p> : <Ranking formatar={brl} itens={r.por_fornecedor.map((t) => ({ rotulo: `${t.oficina} (${t.quantidade})`, valor: Number(t.custo) }))} />}
              </div>
              <div className="cartao p-5">
                <h2 className="mb-3 font-titulo font-bold">Motos com mais ocorrências</h2>
                {r.mais_ocorrencias.length === 0 ? <p className="text-[14px] text-cinza-2">Nenhuma OS corretiva ou sinistro no período.</p> : (
                  <ul className="divide-y divide-borda text-[14px]">
                    {r.mais_ocorrencias.map((m) => <li key={m.placa} className="flex justify-between py-2"><span><strong>{placa(m.placa)}</strong> <span className="text-cinza">{m.modelo}</span></span><Selo tom="alerta">{m.quantidade}</Selo></li>)}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

type MotoOpc = { id: string; placa: string; marca: string; modelo: string; km_atual: number; status: string }
type Plano = { id: string; item: string; modelo: string; intervalo_km: number | null; intervalo_dias: number | null }

// Nova OS (ou agendamento de revisão). Usada também pela ficha da moto e pelo dashboard.
export function NovaOS({ motoId, planos: planosIniciais = [], onFechar, onCriada }: { motoId?: string; planos?: string[]; onFechar: () => void; onCriada: (id: string) => void }) {
  const avisar = useAviso()
  const [motos, setMotos] = useState<MotoOpc[]>([])
  const [planos, setPlanos] = useState<Plano[]>([])
  const [f, setF] = useState({
    moto_id: motoId ?? '', tipo: 'preventiva', km: '', defeito: '', oficina: '', mecanico: '',
    responsavel_custo: 'empresa', agendar: false, agendada_para: '', planos: planosIniciais,
  })
  const [salvando, setSalvando] = useState(false)
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }))
  const carregar = useCallback(async () => {
    const [m, p] = await Promise.all([
      supabase.from('motos').select('id,placa,marca,modelo,km_atual,status').is('excluido_em', null).neq('status', 'vendida').order('placa'),
      supabase.from('planos_manutencao').select('id,item,modelo,intervalo_km,intervalo_dias').eq('ativo', true).order('item'),
    ])
    setMotos((m.data as MotoOpc[]) ?? [])
    setPlanos((p.data as Plano[]) ?? [])
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])
  const moto = motos.find((m) => m.id === f.moto_id)
  const planosMoto = useMemo(() => planos.filter((p) => !p.modelo || (moto && `${moto.marca} ${moto.modelo}`.toLowerCase().includes(p.modelo.toLowerCase()))), [planos, moto])

  async function salvar() {
    if (!f.moto_id) return avisar('erro', 'Escolha a moto.')
    if (f.agendar && !f.agendada_para) return avisar('erro', 'Informe a data e a hora do agendamento.')
    if (f.tipo !== 'preventiva' && f.defeito.trim().length < 3) return avisar('erro', 'Descreva o defeito relatado.')
    setSalvando(true)
    const { data: id, error } = await supabase.rpc('os_criar', {
      p: {
        moto_id: f.moto_id, tipo: f.tipo, km: f.km ? Number(f.km) : null, defeito: f.defeito, oficina: f.oficina, mecanico: f.mecanico,
        responsavel_custo: f.tipo === 'preventiva' ? 'empresa' : f.responsavel_custo, planos: f.planos,
        agendada_para: f.agendar ? new Date(f.agendada_para).toISOString() : null,
      },
    })
    setSalvando(false)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', f.agendar ? 'Revisão agendada.' : 'OS aberta. A moto está em manutenção.')
    onCriada(id as string)
  }

  return (
    <Modal aberto onFechar={onFechar} titulo={f.agendar ? 'Agendar revisão' : 'Nova ordem de serviço'} largura="lg"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando} onClick={salvar}>{f.agendar ? <><CalendarPlus size={16} /> Agendar</> : <><Wrench size={16} /> Abrir OS</>}</button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Moto" obrigatorio className="sm:col-span-2">
          {(p) => (
            <select {...p} className="campo" value={f.moto_id} onChange={(e) => set({ moto_id: e.target.value })}>
              <option value="">Escolha…</option>
              {motos.map((m) => <option key={m.id} value={m.id}>{placa(m.placa)} — {m.marca} {m.modelo} · {m.km_atual.toLocaleString('pt-BR')} km{m.status === 'alugada' ? ' · alugada' : m.status === 'manutencao' ? ' · em manutenção' : ''}</option>)}
            </select>
          )}
        </Campo>
        <Campo rotulo="Tipo">{(p) => <select {...p} className="campo" value={f.tipo} onChange={(e) => set({ tipo: e.target.value })}>{Object.entries(OS_TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
        <Campo rotulo="Km de entrada" ajuda={moto ? `Atual: ${moto.km_atual.toLocaleString('pt-BR')} km` : undefined}>{(p) => <input {...p} inputMode="numeric" className="campo" value={f.km} onChange={(e) => set({ km: e.target.value.replace(/\D/g, '') })} />}</Campo>
        <Campo rotulo={f.tipo === 'preventiva' ? 'Observação' : 'Defeito relatado'} obrigatorio={f.tipo !== 'preventiva'} className="sm:col-span-2">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.defeito} onChange={(e) => set({ defeito: e.target.value })} />}</Campo>
        <Campo rotulo="Oficina">{(p) => <input {...p} className="campo" value={f.oficina} onChange={(e) => set({ oficina: e.target.value })} />}</Campo>
        <Campo rotulo="Mecânico">{(p) => <input {...p} className="campo" value={f.mecanico} onChange={(e) => set({ mecanico: e.target.value })} />}</Campo>
        {f.tipo !== 'preventiva' && (
          <Campo rotulo="Quem paga o conserto" className="sm:col-span-2" ajuda={moto?.status === 'alugada' ? 'Avaria por mau uso vira cobrança no contrato do cliente ao fechar a OS.' : 'Só dá para cobrar do cliente se a moto estiver em contrato.'}>
            {(p) => <select {...p} className="campo" value={f.responsavel_custo} onChange={(e) => set({ responsavel_custo: e.target.value })}><option value="empresa">Empresa</option><option value="cliente">Cliente (avaria por mau uso)</option></select>}
          </Campo>
        )}
        {planosMoto.length > 0 && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-[13px] font-semibold text-cinza">Itens do plano de manutenção feitos nesta OS</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {planosMoto.map((p) => (
                <label key={p.id} className="flex min-h-11 items-center gap-3 rounded-xl border border-borda-2 px-3 text-[14px]">
                  <input type="checkbox" className="size-4 accent-[#D4AF37]" checked={f.planos.includes(p.id)} onChange={(e) => set({ planos: e.target.checked ? [...f.planos, p.id] : f.planos.filter((x) => x !== p.id) })} />
                  {p.item}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <label className="flex min-h-11 items-center gap-3 text-[14px] sm:col-span-2">
          <input type="checkbox" className="size-4 accent-[#D4AF37]" checked={f.agendar} onChange={(e) => set({ agendar: e.target.checked })} />
          Agendar para depois (a moto continua rodando até chegar na oficina)
        </label>
        {f.agendar && <Campo rotulo="Data e hora">{(p) => <input {...p} type="datetime-local" className="campo" value={f.agendada_para} onChange={(e) => set({ agendada_para: e.target.value })} />}</Campo>}
      </div>
    </Modal>
  )
}
