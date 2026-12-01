import { ArrowLeft, Camera, CheckCircle2, Download, Play, Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { enviarDocumento, urlDocumento } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, dataHora, hojeISO, lerValor, placa, primeiroNome } from '../lib/formato'
import { cabecalhoPdf, novoPdf, rodapePdf } from '../lib/pdf'
import { supabase } from '../lib/supabase'
import { OS_STATUS, OS_TIPO } from '../lib/tipos'
import { configuracoes, linkWhatsApp } from '../lib/whatsapp'
import { Abas, Campo, Carregando, Kpi, Linha, Modal, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'
import { Historico } from '../ui/Historico'
import { WhatsIcone } from '../ui/icones'

type OS = {
  id: string; numero: string; tipo: string; status: string; km: number | null; km_saida: number | null; defeito: string; servicos: string
  oficina: string; mecanico: string; mao_obra: number; responsavel_custo: string; agendada_para: string | null; entrada: string | null
  saida: string | null; total: number; conta_pagar_id: string | null; cobranca_id: string | null; cancelada_motivo: string; observacoes: string
  moto_id: string; contrato_id: string | null; criado_em: string
  moto: { id: string; placa: string; marca: string; modelo: string; km_atual: number; status: string }
  contrato: { id: string; numero: string; cliente: { nome: string; telefone: string } } | null
  criador: { nome: string } | null
}
type Item = { id: string; tipo: string; descricao: string; quantidade: number; valor_unitario: number; plano_id: string | null }
type Foto = { id: string; momento: string; arquivo_path: string; url?: string }

export default function OSDetalhe() {
  const { id = '' } = useParams()
  const { pode } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const ir = useNavigate()
  const [os, setOs] = useState<OS | null>(null)
  const [itens, setItens] = useState<Item[]>([])
  const [fotos, setFotos] = useState<Foto[]>([])
  const [aba, setAba] = useState<'itens' | 'fotos' | 'historico'>('itens')
  const [concluir, setConcluir] = useState(false)
  const [novo, setNovo] = useState({ tipo: 'peca', descricao: '', quantidade: '1', valor: '' })
  const [campos, setCampos] = useState({ defeito: '', servicos: '', oficina: '', mecanico: '', mao_obra: '', observacoes: '' })
  const [enviando, setEnviando] = useState(false)
  const inputFoto = useRef<HTMLInputElement>(null)
  const momentoFoto = useRef('antes')

  const carregar = useCallback(async () => {
    const { data: d, error } = await supabase.from('ordens_servico')
      .select('*, moto:motos(id,placa,marca,modelo,km_atual,status), contrato:contratos(id,numero,cliente:clientes(nome,telefone)), criador:profiles!ordens_servico_criado_por_fkey(nome)')
      .eq('id', id).single()
    if (error) return avisar('erro', mensagemErro(error))
    const o = d as unknown as OS
    setOs(o)
    setCampos({ defeito: o.defeito, servicos: o.servicos, oficina: o.oficina, mecanico: o.mecanico, mao_obra: o.mao_obra ? String(o.mao_obra).replace('.', ',') : '', observacoes: o.observacoes })
    const [i, f] = await Promise.all([
      supabase.from('os_itens').select('*').eq('os_id', id).order('criado_em'),
      supabase.from('os_fotos').select('*').eq('os_id', id).order('criado_em'),
    ])
    setItens((i.data as Item[]) ?? [])
    const lista = (f.data as Foto[]) ?? []
    await Promise.all(lista.map(async (x) => (x.url = await urlDocumento(x.arquivo_path, 3600).catch(() => ''))))
    setFotos(lista)
  }, [id, avisar])
  useEffect(() => {
    carregar()
  }, [carregar])

  if (!os) return <Carregando />
  const aberta = ['agendada', 'aberta'].includes(os.status)
  const ed = aberta && pode('manutencao', 'editar')
  const somaItens = itens.reduce((s, i) => s + Math.round(i.quantidade * i.valor_unitario * 100) / 100, 0)
  const maoObra = lerValor(campos.mao_obra) ?? 0
  const total = os.status === 'concluida' ? Number(os.total) : somaItens + maoObra

  async function rodar(fn: () => PromiseLike<{ error: unknown } | void>, ok: string) {
    try {
      const r = await fn()
      if (r && r.error) throw r.error
      avisar('ok', ok)
      await carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    }
  }
  const salvarCampos = () => rodar(() => supabase.from('ordens_servico').update({ ...campos, mao_obra: maoObra }).eq('id', id), 'OS salva.')
  async function adicionarItem() {
    const valor = lerValor(novo.valor) ?? 0
    const qtd = lerValor(novo.quantidade) ?? 1
    if (novo.descricao.trim().length < 2) return avisar('erro', 'Descreva a peça ou o serviço.')
    await rodar(() => supabase.from('os_itens').insert({ os_id: id, tipo: novo.tipo, descricao: novo.descricao.trim(), quantidade: qtd, valor_unitario: valor }), 'Item lançado.')
    setNovo({ tipo: novo.tipo, descricao: '', quantidade: '1', valor: '' })
  }
  async function atualizarItem(i: Item, patch: Partial<Item>) {
    const { error } = await supabase.from('os_itens').update(patch).eq('id', i.id)
    if (error) return avisar('erro', mensagemErro(error))
    setItens((l) => l.map((x) => (x.id === i.id ? { ...x, ...patch } : x)))
  }
  async function iniciar() {
    const r = await confirmar({ titulo: 'Moto chegou na oficina', texto: 'A OS passa para “Em andamento” e a moto fica Em manutenção.', botao: 'Iniciar' })
    if (r.ok) rodar(() => supabase.rpc('os_iniciar', { p_id: id, p_km: null }), 'OS iniciada.')
  }
  async function cancelar() {
    const r = await confirmar({ titulo: 'Cancelar OS', texto: 'A moto volta ao status anterior. Nada é lançado no financeiro.', botao: 'Cancelar OS', perigo: true, motivo: 'obrigatorio' })
    if (r.ok) rodar(() => supabase.rpc('os_cancelar', { p_id: id, p_motivo: r.motivo }), 'OS cancelada.')
  }
  async function enviarFoto(arquivo: File | undefined) {
    if (!arquivo) return
    setEnviando(true)
    try {
      const caminho = await enviarDocumento(`os/${id}`, arquivo)
      const { error } = await supabase.from('os_fotos').insert({ os_id: id, momento: momentoFoto.current, arquivo_path: caminho })
      if (error) throw error
      await carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setEnviando(false)
      if (inputFoto.current) inputFoto.current.value = ''
    }
  }
  async function pdf() {
    const cfg = await configuracoes()
    const doc = await novoPdf()
    const { default: autoTable } = await import('jspdf-autotable')
    let y = await cabecalhoPdf(doc, `Ordem de serviço ${os!.numero}`, `${OS_TIPO[os!.tipo]} · ${OS_STATUS[os!.status][0]}`)
    doc.setFontSize(10)
    const linhas = [
      `Moto: ${placa(os!.moto.placa)} — ${os!.moto.marca} ${os!.moto.modelo}`,
      `Km entrada: ${os!.km?.toLocaleString('pt-BR') ?? '—'}${os!.km_saida ? ` · Km saída: ${os!.km_saida.toLocaleString('pt-BR')}` : ''}`,
      `Entrada: ${dataHora(os!.entrada)}${os!.saida ? ` · Saída: ${dataHora(os!.saida)}` : ''}`,
      `Oficina: ${os!.oficina || '—'} · Mecânico: ${os!.mecanico || '—'}`,
      os!.contrato ? `Contrato: ${os!.contrato.numero} — ${os!.contrato.cliente.nome}` : '',
      os!.defeito ? `Defeito relatado: ${os!.defeito}` : '',
      os!.servicos ? `Serviços executados: ${os!.servicos}` : '',
    ].filter(Boolean)
    for (const l of linhas) {
      for (const p of doc.splitTextToSize(l, 178)) { doc.text(p, 16, y); y += 5 }
    }
    autoTable(doc, {
      startY: y + 3,
      head: [['Tipo', 'Descrição', 'Qtd', 'Unitário', 'Total']],
      body: [
        ...itens.map((i) => [i.tipo === 'peca' ? 'Peça' : 'Serviço', i.descricao, String(i.quantidade).replace('.', ','), brl(i.valor_unitario), brl(i.quantidade * i.valor_unitario)]),
        ['', 'Mão de obra', '', '', brl(os!.status === 'concluida' ? os!.mao_obra : maoObra)],
      ],
      foot: [['', '', '', 'Total', brl(total)]],
      styles: { fontSize: 9 }, headStyles: { fillColor: [18, 18, 18], textColor: [245, 217, 122] }, footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0] },
      margin: { left: 16, right: 16 },
    })
    rodapePdf(doc, `${cfg?.empresa?.razao_social ?? 'VIP LOC'} · ${os!.numero}`)
    doc.save(`${os!.numero}.pdf`)
  }
  async function avisarCliente() {
    if (!os?.contrato) return
    const msg = os.status === 'concluida'
      ? `Olá, ${primeiroNome(os.contrato.cliente.nome)}! A moto ${placa(os.moto.placa)} está pronta na oficina (${os.numero}).`
      : `Olá, ${primeiroNome(os.contrato.cliente.nome)}! Sobre a moto ${placa(os.moto.placa)} na oficina (${os.numero}): `
    window.open(linkWhatsApp(os.contrato.cliente.telefone, msg), '_blank', 'noopener')
  }

  return (
    <>
      <Link to="/admin/manutencao?aba=os" className="mb-3 inline-flex min-h-10 items-center gap-1 text-[14px] text-cinza-2 hover:text-branco"><ArrowLeft size={16} /> Ordens de serviço</Link>
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-titulo text-2xl font-extrabold">{os.numero}</h1>
            <SeloStatus mapa={OS_STATUS} valor={os.status} />
          </div>
          <p className="mt-1 text-[14px] text-cinza">
            {OS_TIPO[os.tipo]} · <Link to={`/admin/frota/${os.moto.id}`} className="font-semibold text-branco hover:text-ouro-claro">{placa(os.moto.placa)}</Link> {os.moto.marca} {os.moto.modelo}
            {os.contrato && <> · <Link to={`/admin/contratos/${os.contrato.id}`} className="hover:text-ouro-claro">{os.contrato.numero} — {os.contrato.cliente.nome}</Link></>}
          </p>
          <p className="mt-1 text-[13px] text-cinza-2">
            {os.status === 'agendada' ? `Agendada para ${dataHora(os.agendada_para)}` : `Entrada ${dataHora(os.entrada)}`}{os.saida ? ` · Saída ${dataHora(os.saida)}` : ''} · aberta por {os.criador?.nome ?? '—'}
            {os.status === 'cancelada' && ` · cancelada: ${os.cancelada_motivo}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {os.contrato && <button type="button" className="botao-sec" onClick={avisarCliente}><WhatsIcone /> Cliente</button>}
          <button type="button" className="botao-sec" onClick={() => pdf().catch((e) => avisar('erro', mensagemErro(e)))}><Download size={16} /> PDF</button>
          {os.status === 'agendada' && pode('manutencao', 'editar') && <button type="button" className="botao-ouro" onClick={iniciar}><Play size={16} /> Moto chegou</button>}
          {os.status === 'aberta' && pode('manutencao', 'editar') && <button type="button" className="botao-ouro" onClick={async () => { await salvarCampos(); setConcluir(true) }}><CheckCircle2 size={16} /> Concluir OS</button>}
          {aberta && pode('manutencao', 'editar') && <button type="button" className="botao-perigo" onClick={cancelar}><XCircle size={16} /> Cancelar</button>}
          {os.status === 'concluida' && pode('garantias', 'criar') && <button type="button" className="botao-sec" onClick={() => ir(`/admin/garantias?nova=1&os=${os.id}&moto=${os.moto.id}`)}><ShieldCheck size={16} /> Registrar garantia</button>}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Peças e serviços" valor={brl(somaItens)} detalhe={`${itens.length} item(ns)`} />
        <Kpi rotulo="Mão de obra" valor={brl(os.status === 'concluida' ? os.mao_obra : maoObra)} />
        <Kpi rotulo="Total" valor={brl(total)} destaque detalhe={os.responsavel_custo === 'cliente' ? 'cobrado do cliente (avaria)' : 'custo da empresa'} />
        <Kpi rotulo="Km" valor={(os.km_saida ?? os.km ?? os.moto.km_atual).toLocaleString('pt-BR')} detalhe={os.km_saida ? `entrada ${os.km?.toLocaleString('pt-BR')}` : 'entrada'} />
      </div>
      {os.status === 'concluida' && (
        <p className="mb-5 rounded-xl border border-ok/30 bg-ok/5 px-4 py-3 text-[14px] text-ok">
          Custo lançado em Contas a pagar{os.cobranca_id ? ' e cobrado do cliente no contrato' : ''}. A moto voltou ao status anterior.
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_1.3fr]">
        <fieldset disabled={!ed} className="cartao flex flex-col gap-4 p-5">
          <p className="rotulo">Dados da OS</p>
          <Campo rotulo="Defeito relatado">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={campos.defeito} onChange={(e) => setCampos({ ...campos, defeito: e.target.value })} />}</Campo>
          <Campo rotulo="Serviços executados">{(p) => <textarea {...p} rows={3} className="campo resize-none" value={campos.servicos} onChange={(e) => setCampos({ ...campos, servicos: e.target.value })} />}</Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Oficina">{(p) => <input {...p} className="campo" value={campos.oficina} onChange={(e) => setCampos({ ...campos, oficina: e.target.value })} />}</Campo>
            <Campo rotulo="Mecânico">{(p) => <input {...p} className="campo" value={campos.mecanico} onChange={(e) => setCampos({ ...campos, mecanico: e.target.value })} />}</Campo>
            <Campo rotulo="Mão de obra (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={campos.mao_obra} onChange={(e) => setCampos({ ...campos, mao_obra: e.target.value })} />}</Campo>
          </div>
          <Campo rotulo="Observações">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={campos.observacoes} onChange={(e) => setCampos({ ...campos, observacoes: e.target.value })} />}</Campo>
          {ed && <div><button type="button" className="botao-ouro" onClick={salvarCampos}>Salvar</button></div>}
          {!aberta && <dl><Linha k="Responsável pelo custo" v={os.responsavel_custo === 'cliente' ? 'Cliente (avaria)' : 'Empresa'} /></dl>}
        </fieldset>

        <div>
          <Abas abas={[['itens', 'Peças e serviços', itens.length], ['fotos', 'Fotos', fotos.length], ['historico', 'Histórico']]} ativa={aba} onChange={setAba} />
          <div className="mt-4">
            {aba === 'itens' && (
              <div className="flex flex-col gap-3">
                {ed && (
                  <div className="cartao grid gap-3 p-4 sm:grid-cols-[110px_1fr_70px_110px_auto] sm:items-end">
                    <Campo rotulo="Tipo">{(p) => <select {...p} className="campo" value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value })}><option value="peca">Peça</option><option value="servico">Serviço</option></select>}</Campo>
                    <Campo rotulo="Descrição">{(p) => <input {...p} className="campo" value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && adicionarItem()} />}</Campo>
                    <Campo rotulo="Qtd">{(p) => <input {...p} inputMode="decimal" className="campo" value={novo.quantidade} onChange={(e) => setNovo({ ...novo, quantidade: e.target.value })} />}</Campo>
                    <Campo rotulo="Valor unit. (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={novo.valor} onChange={(e) => setNovo({ ...novo, valor: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && adicionarItem()} />}</Campo>
                    <button type="button" className="botao-ouro" onClick={adicionarItem}><Plus size={16} /> Lançar</button>
                  </div>
                )}
                {itens.length === 0 ? <div className="cartao"><Vazio titulo="Nenhuma peça ou serviço lançado" /></div> : (
                  <ul className="cartao divide-y divide-borda">
                    {itens.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[14px]">
                        <span className="w-16 shrink-0 text-[12px] text-cinza-2">{i.tipo === 'peca' ? 'Peça' : 'Serviço'}{i.plano_id ? ' · plano' : ''}</span>
                        <span className="min-w-0 flex-1">{i.descricao}</span>
                        {ed ? (
                          <>
                            <input aria-label={`Quantidade de ${i.descricao}`} inputMode="decimal" className="campo w-16 text-center" defaultValue={String(i.quantidade).replace('.', ',')} onBlur={(e) => atualizarItem(i, { quantidade: lerValor(e.target.value) ?? 1 })} />
                            <input aria-label={`Valor unitário de ${i.descricao}`} inputMode="decimal" className="campo w-28 text-right" defaultValue={i.valor_unitario ? String(i.valor_unitario).replace('.', ',') : ''} placeholder="0,00" onBlur={(e) => atualizarItem(i, { valor_unitario: lerValor(e.target.value) ?? 0 })} />
                            <button type="button" aria-label={`Remover ${i.descricao}`} className="flex size-10 items-center justify-center rounded-lg text-cinza-2 hover:bg-erro/10 hover:text-erro" onClick={() => rodar(() => supabase.from('os_itens').delete().eq('id', i.id), 'Item removido.')}><Trash2 size={16} /></button>
                          </>
                        ) : <span className="text-cinza">{String(i.quantidade).replace('.', ',')} × {brl(i.valor_unitario)}</span>}
                        <span className="w-24 text-right font-semibold tabular-nums">{brl(i.quantidade * i.valor_unitario)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {aba === 'fotos' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <input ref={inputFoto} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => enviarFoto(e.target.files?.[0])} />
                {(['antes', 'depois'] as const).map((m) => (
                  <div key={m} className="cartao flex flex-col gap-3 p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-titulo font-bold">{m === 'antes' ? 'Antes' : 'Depois'}</p>
                      {ed && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" disabled={enviando} onClick={() => { momentoFoto.current = m; inputFoto.current?.click() }}><Camera size={15} /> {enviando ? 'Enviando…' : 'Adicionar'}</button>}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {fotos.filter((f) => f.momento === m).map((f) => (
                        <div key={f.id} className="group relative aspect-square overflow-hidden rounded-lg border border-borda">
                          <a href={f.url} target="_blank" rel="noopener"><img src={f.url} alt={`Foto ${m}`} className="h-full w-full object-cover" /></a>
                          {ed && <button type="button" aria-label="Remover foto" className="absolute right-1 top-1 flex size-9 items-center justify-center rounded-full bg-black/70 text-white" onClick={() => rodar(() => supabase.from('os_fotos').delete().eq('id', f.id), 'Foto removida.')}><Trash2 size={14} /></button>}
                        </div>
                      ))}
                    </div>
                    {!fotos.some((f) => f.momento === m) && <p className="text-[13px] text-cinza-2">Sem fotos.</p>}
                  </div>
                ))}
              </div>
            )}
            {aba === 'historico' && <div className="cartao p-5"><Historico entidade="manutencao" id={id} /></div>}
          </div>
        </div>
      </div>

      {concluir && <ConcluirOS os={os} total={total} onFechar={() => setConcluir(false)} onFeito={() => { setConcluir(false); carregar() }} />}
    </>
  )
}

function ConcluirOS({ os, total, onFechar, onFeito }: { os: OS; total: number; onFechar: () => void; onFeito: () => void }) {
  const avisar = useAviso()
  const [f, setF] = useState({ km_saida: String(Math.max(os.km ?? 0, os.moto.km_atual)), responsavel_custo: os.responsavel_custo, vencimento_conta: hojeISO(), vencimento_cobranca: '' })
  const [salvando, setSalvando] = useState(false)
  async function salvar() {
    setSalvando(true)
    const { error } = await supabase.rpc('os_concluir', { p_id: os.id, p: { ...f, km_saida: Number(f.km_saida) || null, vencimento_cobranca: f.vencimento_cobranca || null } })
    setSalvando(false)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', total > 0 ? 'OS concluída. Custo lançado em contas a pagar.' : 'OS concluída.')
    onFeito()
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={`Concluir ${os.numero}`}
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Voltar</button><button type="button" className="botao-ouro" disabled={salvando} onClick={salvar}><CheckCircle2 size={16} /> Concluir</button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px]">Total da OS: <strong className="text-ouro-claro">{brl(total)}</strong>. A moto {placa(os.moto.placa)} volta ao status anterior.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Km na saída">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.km_saida} onChange={(e) => setF({ ...f, km_saida: e.target.value.replace(/\D/g, '') })} />}</Campo>
          {total > 0 && <Campo rotulo="Vencimento da conta (oficina)">{(p) => <input {...p} type="date" className="campo" value={f.vencimento_conta} onChange={(e) => setF({ ...f, vencimento_conta: e.target.value })} />}</Campo>}
          {total > 0 && os.contrato && (
            <Campo rotulo="Quem paga" className="sm:col-span-2">
              {(p) => <select {...p} className="campo" value={f.responsavel_custo} onChange={(e) => setF({ ...f, responsavel_custo: e.target.value })}><option value="empresa">Empresa</option><option value="cliente">Cliente — avaria por mau uso ({os.contrato!.cliente.nome})</option></select>}
            </Campo>
          )}
          {total > 0 && f.responsavel_custo === 'cliente' && <Campo rotulo="Vencimento da cobrança ao cliente" ajuda="Padrão: 7 dias.">{(p) => <input {...p} type="date" className="campo" value={f.vencimento_cobranca} onChange={(e) => setF({ ...f, vencimento_cobranca: e.target.value })} />}</Campo>}
        </div>
      </div>
    </Modal>
  )
}
