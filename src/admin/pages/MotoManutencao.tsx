import { Gauge, Plus, Receipt, Wrench } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { abrirDocumento, enviarDocumento } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, dataHora, hojeISO, lerValor } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { OS_STATUS, OS_TIPO, SITUACAO_REVISAO, STATUS_MULTA } from '../lib/tipos'
import { Campo, Modal, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'
import { AtualizarKm } from './ContratoAcoes'
import { agendarNoWhatsApp, faltam, NovaOS, type Previsao } from './Manutencao'

type Moto = { id: string; placa: string; km_atual: number; status: string }

export function MotoManutencao({ moto, onMudou }: { moto: Moto; onMudou: () => void }) {
  const { pode } = useAuth()
  const ir = useNavigate()
  const [prev, setPrev] = useState<Previsao[]>([])
  const [os, setOs] = useState<{ id: string; numero: string; tipo: string; status: string; total: number; criado_em: string; saida: string | null; defeito: string }[]>([])
  const [kms, setKms] = useState<{ km: number; data: string; origem: string }[]>([])
  const [nova, setNova] = useState<string[] | null>(null)
  const [km, setKm] = useState(false)
  const carregar = useCallback(async () => {
    const [p, o, k] = await Promise.all([
      supabase.rpc('manutencao_previsao', { p_moto: moto.id }),
      supabase.from('ordens_servico').select('id,numero,tipo,status,total,criado_em,saida,defeito').eq('moto_id', moto.id).order('criado_em', { ascending: false }),
      supabase.from('moto_km').select('km,data,origem').eq('moto_id', moto.id).order('criado_em', { ascending: false }).limit(12),
    ])
    setPrev((p.data as Previsao[]) ?? [])
    setOs(o.data ?? [])
    setKms(k.data ?? [])
  }, [moto.id])
  useEffect(() => {
    carregar()
  }, [carregar])
  const custo = os.filter((o) => o.status === 'concluida').reduce((s, o) => s + Number(o.total), 0)
  const podeKm = pode('frota', 'editar') || pode('manutencao', 'editar') || pode('contratos', 'editar')
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {pode('manutencao', 'criar') && <button type="button" className="botao-ouro" onClick={() => setNova([])}><Wrench size={16} /> Abrir OS</button>}
        {podeKm && <button type="button" className="botao-sec" onClick={() => setKm(true)}><Gauge size={16} /> Atualizar km</button>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="rotulo mb-3">Plano de manutenção</p>
          {prev.length === 0 ? <div className="cartao"><Vazio titulo="Nenhum item de plano para este modelo" texto="Cadastre em Configurações → Planos de manutenção." /></div> : (
            <ul className="cartao divide-y divide-borda">
              {prev.map((p) => (
                <li key={p.plano_id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold">{p.item}</p>
                    <p className="text-[12px] text-cinza-2">{p.ultimo_km != null ? `última: ${p.ultimo_km.toLocaleString('pt-BR')} km em ${data(p.ultima_data)}` : 'sem registro'} · {faltam(p)}</p>
                  </div>
                  <SeloStatus mapa={SITUACAO_REVISAO} valor={p.situacao} />
                  {p.situacao !== 'ok' && p.cliente_telefone && <button type="button" className="min-h-9 rounded-lg px-2 text-[12px] font-semibold text-[#25d366] hover:bg-[#25d366]/10" onClick={() => agendarNoWhatsApp(p)}>Agendar</button>}
                  {p.situacao !== 'ok' && pode('manutencao', 'criar') && <button type="button" className="min-h-9 rounded-lg px-2 text-[12px] font-semibold text-ouro-claro hover:bg-ouro/10" onClick={() => setNova([p.plano_id])}>Abrir OS</button>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="rotulo mb-3">Histórico de km</p>
          <ul className="cartao divide-y divide-borda">
            {kms.map((k, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-[14px]">
                <span className="w-24 font-semibold tabular-nums">{k.km.toLocaleString('pt-BR')}</span>
                <span className="flex-1 text-cinza">{data(k.data)}</span>
                <span className="text-[12px] text-cinza-2">{({ cadastro: 'cadastro', manual: 'manual', checkin: 'check-in', os: 'oficina', vistoria: 'vistoria', troca: 'troca de moto' } as Record<string, string>)[k.origem] ?? k.origem}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div>
        <p className="rotulo mb-3">Ordens de serviço · custo total {brl(custo)}</p>
        {os.length === 0 ? <div className="cartao"><Vazio titulo="Nenhuma OS" /></div> : (
          <ul className="cartao divide-y divide-borda">
            {os.map((o) => (
              <li key={o.id}>
                <Link to={`/admin/manutencao/os/${o.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-white/[0.02]">
                  <span className="font-semibold">{o.numero}</span>
                  <span className="min-w-0 flex-1 truncate text-[14px] text-cinza">{OS_TIPO[o.tipo]}{o.defeito ? ` · ${o.defeito}` : ''} · {dataHora(o.saida ?? o.criado_em)}</span>
                  {o.status === 'concluida' && <span className="tabular-nums">{brl(o.total)}</span>}
                  <SeloStatus mapa={OS_STATUS} valor={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {nova && <NovaOS motoId={moto.id} planos={nova} onFechar={() => setNova(null)} onCriada={(id) => ir(`/admin/manutencao/os/${id}`)} />}
      {km && <AtualizarKm moto={moto} onFechar={() => setKm(false)} onFeito={() => { setKm(false); carregar(); onMudou() }} />}
    </div>
  )
}

type Multa = {
  id: string; data_infracao: string; auto_infracao: string; descricao: string; pontos: number | null; valor: number; vencimento: string | null; arquivo_path: string | null
  status: string; cobranca_id: string | null; conta_pagar_id: string | null; contrato: { id: string; numero: string } | null; cliente: { nome: string } | null
}
export function MotoMultas({ moto }: { moto: Moto }) {
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [multas, setMultas] = useState<Multa[]>([])
  const [sinistros, setSinistros] = useState<{ id: string; numero: string; status: string; defeito: string; total: number; criado_em: string }[]>([])
  const [nova, setNova] = useState(false)
  const [f, setF] = useState({ data_infracao: hojeISO(), auto_infracao: '', descricao: '', pontos: '', valor: '', vencimento: '' })
  const [arquivo, setArquivo] = useState<File | null>(null)
  const carregar = useCallback(async () => {
    const [m, s] = await Promise.all([
      supabase.from('multas').select('*, contrato:contratos(id,numero), cliente:clientes(nome)').eq('moto_id', moto.id).order('data_infracao', { ascending: false }),
      supabase.from('ordens_servico').select('id,numero,status,defeito,total,criado_em').eq('moto_id', moto.id).eq('tipo', 'sinistro').order('criado_em', { ascending: false }),
    ])
    setMultas((m.data as unknown as Multa[]) ?? [])
    setSinistros(s.data ?? [])
  }, [moto.id])
  useEffect(() => {
    carregar()
  }, [carregar])
  const podeRegistrar = pode('frota', 'editar') || pode('contratos', 'editar')

  async function salvar() {
    if (f.descricao.trim().length < 3 || !lerValor(f.valor)) return avisar('erro', 'Informe a descrição e o valor.')
    try {
      const caminho = arquivo ? await enviarDocumento(`multas/${moto.id}`, arquivo) : null
      const { error } = await supabase.rpc('multa_registrar', { p: { ...f, moto_id: moto.id, valor: lerValor(f.valor), pontos: f.pontos || null, vencimento: f.vencimento || null, arquivo_path: caminho } })
      if (error) throw error
      avisar('ok', 'Multa registrada. Se havia contrato na data, ela foi ligada ao cliente.')
      setNova(false)
      setF({ data_infracao: hojeISO(), auto_infracao: '', descricao: '', pontos: '', valor: '', vencimento: '' })
      setArquivo(null)
      carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    }
  }
  async function acao(m: Multa, a: 'repassar' | 'conta_pagar' | 'cancelar') {
    const textos = {
      repassar: ['Repassar ao cliente', `Gera uma cobrança de ${brl(m.valor)} no contrato ${m.contrato?.numero} de ${m.cliente?.nome}.`],
      conta_pagar: ['Lançar em contas a pagar', `A VIP LOC paga ${brl(m.valor)} ao órgão de trânsito (lançado na moto).`],
      cancelar: ['Cancelar multa', 'Use quando a multa for anulada ou contestada com sucesso.'],
    }
    const r = await confirmar({ titulo: textos[a][0], texto: textos[a][1], botao: 'Confirmar', perigo: a === 'cancelar', motivo: a === 'cancelar' ? 'obrigatorio' : undefined })
    if (!r.ok) return
    const { error } = await supabase.rpc('multa_acao', { p_id: m.id, p_acao: a, p_motivo: r.motivo })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Feito.')
    carregar()
  }
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="rotulo">Multas de trânsito</p>
          {podeRegistrar && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => setNova(true)}><Plus size={14} /> Registrar multa</button>}
        </div>
        {multas.length === 0 ? <div className="cartao"><Vazio titulo="Nenhuma multa" /></div> : (
          <ul className="cartao divide-y divide-borda">
            {multas.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{brl(m.valor)} · {m.descricao}</p>
                  <p className="text-[12px] text-cinza-2">
                    {data(m.data_infracao)}{m.auto_infracao ? ` · auto ${m.auto_infracao}` : ''}{m.pontos ? ` · ${m.pontos} pontos` : ''}
                    {m.contrato ? <> · <Link to={`/admin/contratos/${m.contrato.id}`} className="text-ouro-claro">{m.contrato.numero}</Link> — {m.cliente?.nome}</> : ' · sem contrato na data'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SeloStatus mapa={STATUS_MULTA} valor={m.status} />
                  {m.arquivo_path && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => abrirDocumento(m.arquivo_path!).catch((e) => avisar('erro', mensagemErro(e)))}>Notificação</button>}
                  {m.status !== 'cancelada' && pode('financeiro', 'criar') && m.contrato && !m.cobranca_id && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => acao(m, 'repassar')}>Repassar ao cliente</button>}
                  {m.status !== 'cancelada' && pode('financeiro', 'criar') && !m.conta_pagar_id && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => acao(m, 'conta_pagar')}><Receipt size={14} /> Contas a pagar</button>}
                  {m.status === 'pendente' && gerencia && <button type="button" className="botao-perigo min-h-10 px-3 text-[13px]" onClick={() => acao(m, 'cancelar')}>Cancelar</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="rotulo mb-3">Sinistros (OS do tipo sinistro)</p>
        {sinistros.length === 0 ? <p className="text-[14px] text-cinza-2">Nenhum sinistro registrado. Para registrar, abra uma OS do tipo “Sinistro”.</p> : (
          <ul className="cartao divide-y divide-borda">
            {sinistros.map((s) => (
              <li key={s.id}><Link to={`/admin/manutencao/os/${s.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-white/[0.02]">
                <span className="font-semibold">{s.numero}</span><span className="min-w-0 flex-1 truncate text-[14px] text-cinza">{s.defeito} · {data(s.criado_em)}</span>
                {s.status === 'concluida' && <span className="tabular-nums">{brl(s.total)}</span>}<SeloStatus mapa={OS_STATUS} valor={s.status} />
              </Link></li>
            ))}
          </ul>
        )}
      </div>
      <Modal aberto={nova} onFechar={() => setNova(false)} titulo="Registrar multa" largura="lg"
        rodape={<><button type="button" className="botao-sec" onClick={() => setNova(false)}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvar}>Registrar</button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Data da infração" obrigatorio>{(p) => <input {...p} type="date" className="campo" value={f.data_infracao} onChange={(e) => setF({ ...f, data_infracao: e.target.value })} />}</Campo>
          <Campo rotulo="Nº do auto de infração">{(p) => <input {...p} className="campo" value={f.auto_infracao} onChange={(e) => setF({ ...f, auto_infracao: e.target.value })} />}</Campo>
          <Campo rotulo="Infração" obrigatorio className="sm:col-span-2">{(p) => <input {...p} className="campo" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Ex.: Excesso de velocidade até 20%" />}</Campo>
          <Campo rotulo="Valor (R$)" obrigatorio>{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />}</Campo>
          <Campo rotulo="Pontos">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.pontos} onChange={(e) => setF({ ...f, pontos: e.target.value.replace(/\D/g, '') })} />}</Campo>
          <Campo rotulo="Vencimento">{(p) => <input {...p} type="date" className="campo" value={f.vencimento} onChange={(e) => setF({ ...f, vencimento: e.target.value })} />}</Campo>
          {pode('contratos', 'criar') && <Campo rotulo="Notificação (PDF ou foto)">{(p) => <input {...p} type="file" accept="application/pdf,image/*" className="campo py-2" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />}</Campo>}
        </div>
        <p className="mt-4 text-[13px] text-cinza-2">O sistema descobre sozinho qual contrato estava com a moto no dia da infração e registra a ocorrência na ficha do cliente.</p>
      </Modal>
    </div>
  )
}
