import { FilePlus2, Gauge, PackageCheck, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { urlDocumento } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { gerarVersaoContrato, type DadosContrato } from '../lib/documentos'
import { mensagemErro } from '../lib/erros'
import { brl, data, dataHora, hojeISO, lerValor, placa, somarDias } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { ESTADO_PATRIMONIO, PERIODICIDADE, POSICOES_FOTO, TIPO_ADITIVO } from '../lib/tipos'
import { Campo, Modal, Selo, SeloStatus, useAviso, Vazio } from '../ui/base'
import { AcaoPatrimonio } from './Patrimonio'

type Ct = DadosContrato & { status: string; moto: DadosContrato['moto'] & { id: string } }

// ---------- Renegociação ----------
export function Renegociar({ ct, emAberto, vencidas, onFechar, onFeito }: { ct: Ct; emAberto: number; vencidas: number; onFechar: () => void; onFeito: (aditivo: string) => void }) {
  const avisar = useAviso()
  const n = (v: number) => String(v).replace('.', ',')
  const [f, setF] = useState({ num_parcelas: String(emAberto || 1), valor_periodo: n(ct.valor_periodo), periodicidade: ct.periodicidade, proximo_vencimento: somarDias(hojeISO(), 7),
    valor_residual: n(ct.valor_residual), incluir_vencidas: false, motivo: '' })
  const [salvando, setSalvando] = useState(false)
  async function salvar() {
    setSalvando(true)
    const { data: id, error } = await supabase.rpc('contrato_renegociar', { p_id: ct.id, p: { ...f, num_parcelas: Number(f.num_parcelas), valor_periodo: lerValor(f.valor_periodo), valor_residual: lerValor(f.valor_residual) } })
    setSalvando(false)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Renegociação registrada. Gere o aditivo em PDF para assinatura.')
    onFeito(id as string)
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Renegociar contrato" largura="lg"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando} onClick={salvar}>Renegociar</button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-[14px] text-cinza">As parcelas futuras em aberto (sem pagamento) são canceladas e substituídas pelo novo cronograma. Fica registrado um aditivo. Hoje há <strong className="text-branco">{emAberto}</strong> parcela(s) futura(s){vencidas ? <> e <strong className="text-erro">{vencidas}</strong> vencida(s)</> : ''}.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Nº de parcelas">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.num_parcelas} onChange={(e) => setF({ ...f, num_parcelas: e.target.value.replace(/\D/g, '') })} />}</Campo>
          <Campo rotulo="Novo valor por período (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor_periodo} onChange={(e) => setF({ ...f, valor_periodo: e.target.value })} />}</Campo>
          <Campo rotulo="Periodicidade">{(p) => <select {...p} className="campo" value={f.periodicidade} onChange={(e) => setF({ ...f, periodicidade: e.target.value })}>{Object.entries(PERIODICIDADE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
          <Campo rotulo="Próximo vencimento">{(p) => <input {...p} type="date" className="campo" value={f.proximo_vencimento} onChange={(e) => setF({ ...f, proximo_vencimento: e.target.value })} />}</Campo>
          {ct.modalidade === 'locacao_compra' && <Campo rotulo="Valor residual (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor_residual} onChange={(e) => setF({ ...f, valor_residual: e.target.value })} />}</Campo>}
        </div>
        {vencidas > 0 && (
          <label className="flex min-h-11 items-center gap-3 text-[14px]"><input type="checkbox" className="size-4 accent-[#D4AF37]" checked={f.incluir_vencidas} onChange={(e) => setF({ ...f, incluir_vencidas: e.target.checked })} />
            Incluir as parcelas vencidas (sem pagamento) no novo cronograma, divididas entre as novas parcelas</label>
        )}
        <Campo rotulo="Motivo (obrigatório)">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} />}</Campo>
      </div>
    </Modal>
  )
}

// ---------- Troca de moto ----------
export function TrocarMoto({ ct, onFechar, onFeito }: { ct: Ct; onFechar: () => void; onFeito: () => void }) {
  const avisar = useAviso()
  const [motos, setMotos] = useState<{ id: string; placa: string; marca: string; modelo: string; km_atual: number }[]>([])
  const [f, setF] = useState({ nova_moto_id: '', km_devolvida: String(ct.moto.km_atual), km_entregue: '', status_antiga: 'disponivel', reserva: false, motivo: '' })
  const [salvando, setSalvando] = useState(false)
  useEffect(() => {
    supabase.from('motos').select('id,placa,marca,modelo,km_atual').eq('status', 'disponivel').is('excluido_em', null).order('placa').then(({ data: d }) => setMotos(d ?? []))
  }, [])
  async function salvar() {
    if (!f.nova_moto_id) return avisar('erro', 'Escolha a moto nova.')
    setSalvando(true)
    const { error } = await supabase.rpc('contrato_trocar_moto', { p_id: ct.id, p: { ...f, km_devolvida: f.km_devolvida ? Number(f.km_devolvida) : null, km_entregue: f.km_entregue ? Number(f.km_entregue) : null } })
    setSalvando(false)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', f.status_antiga === 'parada' ? 'Moto trocada. Abra uma OS para a moto devolvida, se precisar de conserto.' : 'Moto trocada.')
    onFeito()
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Trocar a moto do contrato" largura="lg"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando} onClick={salvar}>Trocar moto</button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <p className="text-[14px] text-cinza sm:col-span-2">Moto atual: <strong className="text-branco">{placa(ct.moto.placa)}</strong> {ct.moto.marca} {ct.moto.modelo}. As cobranças continuam iguais; fica registrado um aditivo.</p>
        <Campo rotulo="Moto nova (disponível)" className="sm:col-span-2">{(p) => (
          <select {...p} className="campo" value={f.nova_moto_id} onChange={(e) => { const m = motos.find((x) => x.id === e.target.value); setF({ ...f, nova_moto_id: e.target.value, km_entregue: m ? String(m.km_atual) : '' }) }}>
            <option value="">Escolha…</option>{motos.map((m) => <option key={m.id} value={m.id}>{placa(m.placa)} — {m.marca} {m.modelo} · {m.km_atual.toLocaleString('pt-BR')} km</option>)}
          </select>
        )}</Campo>
        <Campo rotulo="Km da moto devolvida">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.km_devolvida} onChange={(e) => setF({ ...f, km_devolvida: e.target.value.replace(/\D/g, '') })} />}</Campo>
        <Campo rotulo="Km da moto entregue">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.km_entregue} onChange={(e) => setF({ ...f, km_entregue: e.target.value.replace(/\D/g, '') })} />}</Campo>
        <Campo rotulo="A moto devolvida fica">{(p) => <select {...p} className="campo" value={f.status_antiga} onChange={(e) => setF({ ...f, status_antiga: e.target.value })}><option value="disponivel">Disponível</option><option value="parada">Parada (sinistro/defeito)</option></select>}</Campo>
        <label className="flex min-h-11 items-center gap-3 self-end text-[14px]"><input type="checkbox" className="size-4 accent-[#D4AF37]" checked={f.reserva} onChange={(e) => setF({ ...f, reserva: e.target.checked })} /> É moto reserva (temporária)</label>
        <Campo rotulo="Motivo (obrigatório)" className="sm:col-span-2">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} />}</Campo>
      </div>
    </Modal>
  )
}

// ---------- Reativação ----------
export function Reativar({ ct, onFechar, onFeito }: { ct: Ct; onFechar: () => void; onFeito: () => void }) {
  const avisar = useAviso()
  const [f, setF] = useState({ data: somarDias(hojeISO(), 7), obs: '' })
  async function salvar() {
    const { error } = await supabase.rpc('contrato_reativar', { p_id: ct.id, p_proximo_vencimento: f.data, p_observacao: f.obs })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Contrato reativado. As parcelas pausadas voltaram.')
    onFeito()
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Reativar contrato" rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvar}>Reativar</button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-[14px] text-cinza">As parcelas pausadas na suspensão voltam a partir da data abaixo, com o mesmo valor ({brl(ct.valor_periodo)}).</p>
        <Campo rotulo="Próximo vencimento">{(p) => <input {...p} type="date" className="campo" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />}</Campo>
        <Campo rotulo="Observação">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.obs} onChange={(e) => setF({ ...f, obs: e.target.value })} />}</Campo>
      </div>
    </Modal>
  )
}

// ---------- Atualizar km (check-in semanal) ----------
export function AtualizarKm({ moto, onFechar, onFeito }: { moto: { id: string; placa: string; km_atual: number }; onFechar: () => void; onFeito: () => void }) {
  const avisar = useAviso()
  const [km, setKm] = useState('')
  async function salvar() {
    const { error } = await supabase.rpc('registrar_km', { p_moto: moto.id, p_km: Number(km), p_origem: 'checkin' })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Km atualizado.')
    onFeito()
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={`Atualizar km · ${placa(moto.placa)}`} largura="sm"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={!km} onClick={salvar}><Gauge size={16} /> Salvar</button></>}>
      <div className="flex flex-col gap-3">
        <p className="text-[14px] text-cinza">Último registro: <strong className="text-branco">{moto.km_atual.toLocaleString('pt-BR')} km</strong>. Usado nas revisões por km.</p>
        <Campo rotulo="Km do painel agora">{(p) => <input {...p} inputMode="numeric" className="campo text-lg" value={km} onChange={(e) => setKm(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && km && salvar()} />}</Campo>
      </div>
    </Modal>
  )
}

// ---------- Aditivos ----------
type Aditivo = { id: string; numero: number; tipo: string; descricao: string; motivo: string; dados: { depois?: { proximo_vencimento?: string } }; versao_id: string | null; criado_em: string; autor: { nome: string } | null }
export function Aditivos({ ct, versao, onMudou }: { ct: Ct; versao: number; onMudou: () => void }) {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [lista, setLista] = useState<Aditivo[]>([])
  const [ocupado, setOcupado] = useState('')
  const carregar = useCallback(async () => {
    const { data: d } = await supabase.from('contrato_aditivos').select('*, autor:profiles!contrato_aditivos_criado_por_fkey(nome)').eq('contrato_id', ct.id).order('numero', { ascending: false })
    setLista((d as unknown as Aditivo[]) ?? [])
  }, [ct.id])
  useEffect(() => {
    carregar()
  }, [carregar, versao])
  async function gerar(a: Aditivo) {
    setOcupado(a.id)
    try {
      const vid = await gerarVersaoContrato(ct, 'aditivo', `Aditivo nº ${a.numero}`, {
        'aditivo.numero': String(a.numero), 'aditivo.descricao': `${a.descricao}${a.motivo ? `\nMotivo: ${a.motivo}` : ''}`,
        'aditivo.proximo_vencimento': a.dados?.depois?.proximo_vencimento ? data(a.dados.depois.proximo_vencimento) : '—',
      })
      const { error } = await supabase.rpc('aditivo_vincular_versao', { p_aditivo: a.id, p_versao: vid })
      if (error) throw error
      avisar('ok', 'Aditivo gerado em PDF. Anexe a via assinada na lista de versões.')
      await carregar()
      onMudou()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setOcupado('')
    }
  }
  if (!lista.length) return null
  return (
    <div>
      <p className="rotulo mb-3">Aditivos</p>
      <ul className="cartao divide-y divide-borda">
        {lista.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Aditivo nº {a.numero} · {TIPO_ADITIVO[a.tipo]}</p>
              <p className="text-[13px] text-cinza">{a.descricao}</p>
              <p className="text-[12px] text-cinza-2">{dataHora(a.criado_em)} · {a.autor?.nome ?? '—'}{a.motivo ? ` · motivo: ${a.motivo}` : ''}</p>
            </div>
            {a.versao_id ? <Selo tom="ok">PDF gerado</Selo> : pode('contratos', 'editar') && ['renegociacao', 'troca_moto'].includes(a.tipo) && (
              <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" disabled={ocupado === a.id} onClick={() => gerar(a)}><FilePlus2 size={14} /> {ocupado === a.id ? 'Gerando…' : 'Gerar aditivo (PDF)'}</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Patrimônio com o cliente ----------
type ItemPat = { id: string; numero: string; descricao: string; estado: string; localizacao: string; responsavel: string; categoria: string }
export function PatrimonioContrato({ contratoId, status, versao, onMudou }: { contratoId: string; status: string; versao: number; onMudou: () => void }) {
  const { pode } = useAuth()
  const [itens, setItens] = useState<ItemPat[]>([])
  const [livres, setLivres] = useState<ItemPat[]>([])
  const [acao, setAcao] = useState<{ item: ItemPat; tipo: 'emprestar' | 'devolver' } | null>(null)
  const [escolher, setEscolher] = useState(false)
  const ed = pode('contratos', 'editar') || pode('patrimonio', 'editar')
  const carregar = useCallback(async () => {
    const { data: d } = await supabase.from('v_patrimonio').select('id,numero,descricao,estado,localizacao,responsavel,categoria').eq('contrato_id', contratoId).order('numero')
    setItens((d as ItemPat[]) ?? [])
  }, [contratoId])
  useEffect(() => {
    carregar()
  }, [carregar, versao])
  async function abrirEscolha() {
    const { data: d } = await supabase.from('v_patrimonio').select('id,numero,descricao,estado,localizacao,responsavel,categoria').is('contrato_id', null).not('estado', 'in', '(baixado,danificado)').order('categoria').order('numero')
    setLivres((d as ItemPat[]) ?? [])
    setEscolher(true)
  }
  const podeEntregar = ['aprovado', 'aguardando_assinatura', 'ativo', 'suspenso'].includes(status)
  if (!itens.length && !(ed && podeEntregar)) return null
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="rotulo">Itens de patrimônio com o cliente</p>
        {ed && podeEntregar && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={abrirEscolha}><PackageCheck size={14} /> Entregar item</button>}
      </div>
      {itens.length === 0 ? <p className="text-[14px] text-cinza-2">Nenhum capacete, baú ou outro item entregue neste contrato.</p> : (
        <ul className="cartao divide-y divide-borda">
          {itens.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Link to={`/admin/patrimonio/${i.id}`} className="font-titulo font-bold text-ouro-claro">{i.numero}</Link>
              <span className="min-w-0 flex-1 text-[14px]">{i.descricao} <span className="text-cinza-2">· {i.categoria}</span></span>
              <SeloStatus mapa={ESTADO_PATRIMONIO} valor={i.estado} />
              {ed && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => setAcao({ item: i, tipo: 'devolver' })}><Undo2 size={14} /> Devolução</button>}
            </li>
          ))}
        </ul>
      )}
      <Modal aberto={escolher} onFechar={() => setEscolher(false)} titulo="Entregar item ao cliente">
        {livres.length === 0 ? <Vazio titulo="Nenhum item disponível" texto="Cadastre capacetes, baús etc. em Patrimônio." /> : (
          <ul className="divide-y divide-borda">
            {livres.map((i) => (
              <li key={i.id}>
                <button type="button" className="flex w-full items-center gap-3 px-2 py-3 text-left hover:bg-white/[0.03]" onClick={() => { setEscolher(false); setAcao({ item: i, tipo: 'emprestar' }) }}>
                  <span className="font-titulo font-bold text-ouro-claro">{i.numero}</span>
                  <span className="min-w-0 flex-1 text-[14px]">{i.descricao} <span className="text-cinza-2">· {i.categoria}</span></span>
                  <SeloStatus mapa={ESTADO_PATRIMONIO} valor={i.estado} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      {acao && <AcaoPatrimonio bem={acao.item} acao={acao.tipo} contratoId={contratoId} onFechar={() => setAcao(null)} onFeito={() => { setAcao(null); carregar(); onMudou() }} />}
    </div>
  )
}

// ---------- Comparativo de fotos entrega × devolução ----------
export function ComparativoVistoria({ entregaId, devolucaoId, onFechar }: { entregaId: string; devolucaoId: string; onFechar: () => void }) {
  const [fotos, setFotos] = useState<Record<string, { entrega?: string; devolucao?: string; pe?: string; pd?: string }>>({})
  const [info, setInfo] = useState<{ entrega?: { km: number; avarias: string }; devolucao?: { km: number; avarias: string; valor_avarias: number } }>({})
  useEffect(() => {
    ;(async () => {
      const [{ data: f }, { data: v }] = await Promise.all([
        supabase.from('vistoria_fotos').select('vistoria_id,posicao,arquivo_path').in('vistoria_id', [entregaId, devolucaoId]).order('criado_em'),
        supabase.from('vistorias').select('id,km,avarias,valor_avarias').in('id', [entregaId, devolucaoId]),
      ])
      const mapa: Record<string, { entrega?: string; devolucao?: string }> = {}
      await Promise.all((f ?? []).map(async (x) => {
        const url = await urlDocumento(x.arquivo_path, 3600).catch(() => '')
        const lado = x.vistoria_id === entregaId ? 'entrega' : 'devolucao'
        const k = x.posicao === 'extra' ? `extra-${x.arquivo_path}` : x.posicao
        mapa[k] = { ...(mapa[k] ?? {}), [lado]: url }
      }))
      setFotos(mapa)
      setInfo({ entrega: v?.find((x) => x.id === entregaId), devolucao: v?.find((x) => x.id === devolucaoId) })
    })()
  }, [entregaId, devolucaoId])
  const nomes = Object.fromEntries(POSICOES_FOTO)
  const chaves = [...POSICOES_FOTO.map(([k]) => k), ...Object.keys(fotos).filter((k) => k.startsWith('extra-'))]
  return (
    <Modal aberto onFechar={onFechar} titulo="Comparativo: entrega × devolução" largura="xl">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 text-[14px]">
          <div className="cartao p-3"><p className="rotulo">Entrega</p><p>{info.entrega?.km.toLocaleString('pt-BR')} km{info.entrega?.avarias ? ` · ${info.entrega.avarias}` : ' · sem avarias anotadas'}</p></div>
          <div className="cartao p-3"><p className="rotulo">Devolução</p><p>{info.devolucao?.km.toLocaleString('pt-BR')} km · rodou {((info.devolucao?.km ?? 0) - (info.entrega?.km ?? 0)).toLocaleString('pt-BR')} km{info.devolucao?.avarias ? ` · ${info.devolucao.avarias}` : ''}{info.devolucao?.valor_avarias ? ` · ${brl(info.devolucao.valor_avarias)}` : ''}</p></div>
        </div>
        {chaves.filter((k) => fotos[k]).map((k) => (
          <div key={k}>
            <p className="mb-2 text-[13px] font-semibold text-cinza">{nomes[k] ?? 'Foto extra'}</p>
            <div className="grid grid-cols-2 gap-3">
              {(['entrega', 'devolucao'] as const).map((lado) => (
                <div key={lado} className="aspect-[4/3] overflow-hidden rounded-xl border border-borda bg-painel-2">
                  {fotos[k][lado] ? <button type="button" className="h-full w-full" onClick={() => window.open(fotos[k][lado], '_blank', 'noopener')} aria-label={`Abrir foto ${nomes[k] ?? 'extra'} da ${lado}`}><img src={fotos[k][lado]} alt="" className="h-full w-full object-cover" /></button>
                    : <span className="flex h-full items-center justify-center text-[13px] text-cinza-2">Sem foto</span>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )
}

