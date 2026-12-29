import {
  ArrowLeft, ArrowLeftRight, Ban, CheckCircle2, ClipboardCheck, Columns2, Download, FilePlus2, FileSignature, Gauge, Handshake, KeyRound, PauseCircle, Pencil,
  PenLine, PlayCircle, QrCode, ReceiptText, RotateCcw, Send, Trash2, Upload, XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { abrirDocumento, enviarDocumento } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { baixarRecibo, baixarTermo, gerarVersaoContrato, type DadosContrato } from '../lib/documentos'
import { mensagemErro } from '../lib/erros'
import { brl, cpf, data, dataHora, hojeISO, lerValor, placa, telefone } from '../lib/formato'
import { cabecalhoPdf, novoPdf, rodapePdf, textoPdf } from '../lib/pdf'
import { supabase } from '../lib/supabase'
import { FORMA_PAGAMENTO, MODALIDADE, PERIODICIDADE, STATUS_COBRANCA, STATUS_CONTRATO } from '../lib/tipos'
import { cobrarNoWhatsApp, configuracoes, linkWhatsApp, preencher } from '../lib/whatsapp'
import { Abas, Campo, Carregando, Kpi, Linha, Modal, Selo, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'
import { Documentos } from '../ui/Documentos'
import { Historico } from '../ui/Historico'
import { WhatsIcone } from '../ui/icones'
import { RegistrarPagamento, type CobrancaPagar } from '../ui/Pagamento'
import { Aditivos, AtualizarKm, ComparativoVistoria, PatrimonioContrato, Reativar, Renegociar, TrocarMoto } from './ContratoAcoes'
import { Vistoria, type VistoriaRow } from './Vistoria'
import { PixBoleto } from '../ui/PixBoleto'
import { integracao } from '../lib/integracoes'

type Contrato = DadosContrato & {
  status: string; observacoes: string; cliente_id: string; moto_id: string; criado_em: string
  aprovado_em: string | null; liberado_em: string | null; encerrado_em: string | null; encerramento_motivo: string
  caucao_retida: number | null; caucao_a_devolver: number | null; cliente_liberado_justificativa: string
  aprovador: { nome: string } | null; liberador: { nome: string } | null; criador: { nome: string } | null
  cliente: DadosContrato['cliente'] & { id: string; status: string }
  moto: DadosContrato['moto'] & { id: string }
}
type Cob = CobrancaPagar & { tipo: string; status: string; numero_parcela: number | null; encargos_pagos: number; cancelada_motivo: string }
type Pag = { id: string; recibo_numero: string; data_pagamento: string; valor: number; valor_encargos: number; forma: string; status: string; comprovante_path: string | null; estorno_motivo: string; cobranca: { descricao: string }; recebedor: { nome: string } | null }
type Versao = { id: string; codigo: string; modelo_tipo: string; arquivo_path: string; gerado_em: string; assinado: boolean; arquivo_assinado_path: string | null; assinado_em: string | null; gerador: { nome: string } | null
  assinatura_status: string | null; assinatura_links: { nome: string; url: string }[]; assinatura_enviada_em: string | null }
type Resumo = { pago: number; em_aberto: number; vencido: number; credito_compra: number; saldo_quitacao: number }
type Aba = 'cobrancas' | 'pagamentos' | 'condicoes' | 'documentos' | 'vistorias' | 'historico'

export default function ContratoDetalhe() {
  const { id = '' } = useParams()
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const ir = useNavigate()
  const [ct, setCt] = useState<Contrato | null>(null)
  const [cobs, setCobs] = useState<Cob[]>([])
  const [pags, setPags] = useState<Pag[]>([])
  const [versoes, setVersoes] = useState<Versao[]>([])
  const [vistorias, setVistorias] = useState<VistoriaRow[]>([])
  const [resumo, setResumo] = useState<Resumo | null>(null)
  const [aba, setAba] = useState<Aba>('cobrancas')
  const [pagar, setPagar] = useState<Cob | null>(null)
  const [vistoria, setVistoria] = useState<'entrega' | 'devolucao' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [editar, setEditar] = useState(false)
  const [filtroCob, setFiltroCob] = useState<'abertas' | 'todas'>('abertas')
  const [reciboFeito, setReciboFeito] = useState<Pag | null>(null)
  const [janela, setJanela] = useState<null | 'renegociar' | 'trocar' | 'reativar' | 'km' | 'comparar'>(null)
  const [versaoExtra, setVersaoExtra] = useState(0)
  const [pix, setPix] = useState<Cob | null>(null)
  const [assinaturaDigital, setAssinaturaDigital] = useState(false)
  const [linksAssinatura, setLinksAssinatura] = useState<{ versao: string; links: { nome: string; url: string }[] } | null>(null)
  const [pixAbertos, setPixAbertos] = useState<Set<string>>(new Set())
  const assinadoInput = useRef<HTMLInputElement>(null)
  const versaoAssinar = useRef<string>('')

  const carregar = useCallback(async () => {
    const { data: d, error } = await supabase
      .from('contratos')
      .select('*, cliente:clientes(*), moto:motos(*), aprovador:profiles!contratos_aprovado_por_fkey(nome), liberador:profiles!contratos_liberado_por_fkey(nome), criador:profiles!contratos_criado_por_fkey(nome)')
      .eq('id', id)
      .single()
    if (error) return avisar('erro', mensagemErro(error))
    setCt(d as unknown as Contrato)
    const [c, p, v, vi, r] = await Promise.all([
      supabase.from('cobrancas').select('*').eq('contrato_id', id).order('vencimento').order('numero_parcela', { nullsFirst: true }),
      supabase.from('pagamentos').select('*, cobranca:cobrancas(descricao), recebedor:profiles!pagamentos_recebido_por_fkey(nome)').eq('contrato_id', id).order('criado_em', { ascending: false }),
      supabase.from('contrato_versoes').select('*, gerador:profiles!contrato_versoes_gerado_por_fkey(nome)').eq('contrato_id', id).is('excluido_em', null).order('gerado_em', { ascending: false }),
      supabase.from('vistorias').select('*').eq('contrato_id', id),
      supabase.rpc('contrato_resumo', { p_id: id }),
    ])
    const { data: gw } = await supabase.from('cobranca_gateway').select('cobranca_id,cobranca:cobrancas!inner(contrato_id)').eq('status', 'pendente').eq('cobranca.contrato_id', id)
    setPixAbertos(new Set((gw ?? []).map((x) => x.cobranca_id)))
    setCobs((c.data as Cob[]) ?? [])
    setPags((p.data as unknown as Pag[]) ?? [])
    setVersoes((v.data as unknown as Versao[]) ?? [])
    setVistorias((vi.data as VistoriaRow[]) ?? [])
    setResumo(r.data as Resumo)
  }, [id, avisar])
  useEffect(() => {
    carregar()
  }, [carregar])
  useEffect(() => {
    configuracoes().then((c) => setAssinaturaDigital(!!c?.integracoes?.assinatura?.ativo)).catch(() => {})
  }, [])

  if (!ct) return <Carregando />

  async function rodar(fn: () => PromiseLike<{ error: unknown } | void>, ok: string) {
    setOcupado(true)
    try {
      const r = await fn()
      if (r && r.error) throw r.error
      avisar('ok', ok)
      await carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setOcupado(false)
    }
  }

  const status = (acao: string, motivo = '') => supabase.rpc('contrato_mudar_status', { p_id: id, p_acao: acao, p_motivo: motivo })

  async function reprovar() {
    const r = await confirmar({ titulo: 'Devolver para rascunho', texto: 'O contrato volta para rascunho para ajustes.', botao: 'Devolver', motivo: 'obrigatorio' })
    if (r.ok) rodar(() => status('reprovar', r.motivo), 'Contrato devolvido para rascunho.')
  }
  async function excluirRascunho() {
    const r = await confirmar({ titulo: 'Excluir rascunho', texto: 'O rascunho sai da lista (fica no histórico).', botao: 'Excluir', perigo: true, motivo: 'opcional' })
    if (!r.ok) return
    const { error } = await status('excluir_rascunho', r.motivo)
    if (error) return avisar('erro', mensagemErro(error))
    ir('/admin/contratos')
  }
  async function ativar() {
    const semAssinatura = !temAssinada
    const r = semAssinatura
      ? await confirmar({ titulo: 'Liberar a moto sem contrato assinado', texto: 'Não há versão assinada. A justificativa fica registrada no histórico.', botao: 'Liberar moto', motivo: 'obrigatorio' })
      : await confirmar({ titulo: 'Liberar a moto', texto: 'O contrato fica ativo, a moto passa para Alugada e todas as cobranças são geradas.', botao: 'Liberar moto' })
    if (r.ok) rodar(() => supabase.rpc('contrato_ativar', { p_id: id, p_justificativa: semAssinatura ? r.motivo : null }), 'Moto liberada. Contrato ativo.')
  }
  async function encerrar(tipo: 'encerrado' | 'rescindido') {
    const r = await confirmar({
      titulo: tipo === 'encerrado' ? 'Encerrar contrato (devolução)' : 'Rescindir contrato',
      texto: tipo === 'encerrado'
        ? 'Usa a vistoria de devolução para calcular quanto da caução fica retido. As parcelas futuras pendentes são canceladas.'
        : 'Rescisão encerra o contrato antes do prazo. As parcelas futuras pendentes são canceladas.',
      botao: tipo === 'encerrado' ? 'Encerrar' : 'Rescindir', perigo: true, motivo: 'obrigatorio',
    })
    if (!r.ok) return
    setOcupado(true)
    const { data: res, error } = await supabase.rpc('contrato_encerrar', { p_id: id, p_tipo: tipo, p_motivo: r.motivo })
    setOcupado(false)
    if (error) return avisar('erro', mensagemErro(error))
    const x = res as { caucao_retida: number; caucao_a_devolver: number }
    avisar('ok', `Contrato ${tipo}. Caução retida: ${brl(x.caucao_retida)} · a devolver: ${brl(x.caucao_a_devolver)}.`)
    carregar()
  }
  async function quitar() {
    const r = await confirmar({
      titulo: 'Quitação antecipada',
      texto: <>As parcelas em aberto são substituídas por uma cobrança única de <strong className="text-branco">{brl(resumo?.saldo_quitacao)}</strong> (saldo para comprar a moto). Quando for paga, o contrato fica quitado.</>,
      botao: 'Gerar quitação',
    })
    if (r.ok) rodar(() => supabase.rpc('contrato_quitacao_antecipada', { p_id: id }), 'Cobrança de quitação gerada.')
  }
  async function suspender() {
    const r = await confirmar({ titulo: 'Suspender contrato', texto: 'As parcelas futuras sem pagamento ficam pausadas até a reativação. As vencidas continuam em aberto.', botao: 'Suspender', perigo: true, motivo: 'obrigatorio' })
    if (r.ok) rodar(() => supabase.rpc('contrato_suspender', { p_id: id, p_motivo: r.motivo }), 'Contrato suspenso.')
  }
  async function estornar(p: Pag) {
    const r = await confirmar({ titulo: 'Estornar pagamento', texto: `Estornar ${brl(p.valor)} (recibo ${p.recibo_numero})? O valor volta a ficar em aberto.`, botao: 'Estornar', perigo: true, motivo: 'obrigatorio' })
    if (r.ok) rodar(() => supabase.rpc('estornar_pagamento', { p_id: p.id, p_motivo: r.motivo }), 'Pagamento estornado.')
  }
  async function marcarAssinado(arquivo: File | undefined) {
    if (!arquivo) return
    await rodar(async () => {
      const caminho = await enviarDocumento(`contratos/${id}`, arquivo)
      return supabase.rpc('contrato_marcar_assinado', { p_versao: versaoAssinar.current, p_arquivo_assinado: caminho })
    }, 'Versão marcada como assinada.')
    if (assinadoInput.current) assinadoInput.current.value = ''
  }
  async function assinarDigital(v: Versao) {
    setOcupado(true)
    try {
      const r = await integracao<{ links: { nome: string; url: string }[] }>('assinatura/enviar', { versao_id: v.id })
      avisar('ok', 'Documento enviado para assinatura digital.')
      await carregar()
      setLinksAssinatura({ versao: v.codigo, links: r.links })
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setOcupado(false)
    }
  }
  async function excluirVersao(v: Versao) {
    const r = await confirmar({ titulo: 'Excluir versão', texto: `Excluir a versão ${v.codigo}?`, botao: 'Excluir', perigo: true })
    if (r.ok) rodar(() => supabase.from('contrato_versoes').update({ excluido_em: new Date().toISOString() }).eq('id', v.id), 'Versão excluída.')
  }
  async function segundaVia(c: Cob) {
    const { data: calc } = await supabase.rpc('cobranca_valor_atualizado', { p_id: c.id })
    const cfg = await configuracoes()
    const doc = await novoPdf()
    const y = await cabecalhoPdf(doc, '2ª via de cobrança', ct!.numero)
    textoPdf(doc, [
      `## ${c.descricao}`,
      `Cliente: ${ct!.cliente.nome} — CPF ${cpf(ct!.cliente.cpf)}`,
      `Moto: ${ct!.moto.marca} ${ct!.moto.modelo} — placa ${placa(ct!.moto.placa)}`,
      `Vencimento: ${data(c.vencimento)}`,
      `Valor em aberto: ${brl(calc?.principal)}`,
      calc?.multa ? `Multa: ${brl(calc.multa)}` : '',
      calc?.juros ? `Juros (${calc.dias_atraso} dias): ${brl(calc.juros)}` : '',
      `## Total a pagar hoje: ${brl(calc?.total)}`,
      '',
      `Chave Pix: ${String(cfg?.financeiro?.chave_pix || '[cadastre a chave Pix em Configurações]')}`,
    ].filter((x) => x !== '').join('\n'), y + 4)
    rodapePdf(doc, `${cfg?.empresa?.razao_social ?? 'VIP LOC'} · ${cfg?.empresa?.telefones ?? ''}`)
    doc.save(`2via-${ct!.numero}-${c.numero_parcela ?? c.tipo}.pdf`)
  }
  async function enviarRecibo(p: Pag) {
    const cfg = await configuracoes()
    const msg = preencher(cfg?.mensagens?.recibo ?? 'Recebemos {{pagamento.valor}} — {{cobranca.descricao}}.', {
      'cliente.primeiro_nome': ct!.cliente.nome.split(' ')[0], 'pagamento.valor': brl(p.valor), 'cobranca.descricao': p.cobranca.descricao, 'contrato.numero': ct!.numero,
    })
    window.open(linkWhatsApp(ct!.cliente.telefone, `${msg}\nRecibo nº ${p.recibo_numero}.`), '_blank', 'noopener')
  }

  const st = ct.status
  const vEntrega = vistorias.find((v) => v.tipo === 'entrega')
  const vDevol = vistorias.find((v) => v.tipo === 'devolucao')
  const temAssinada = versoes.some((v) => v.assinado && v.modelo_tipo === 'contrato')
  const editavel = pode('contratos', 'editar')
  const hoje = hojeISO()
  const cobsVisiveis = filtroCob === 'abertas' ? cobs.filter((c) => ['pendente', 'parcial', 'vencida'].includes(c.status)) : cobs

  return (
    <>
      <Link to="/admin/contratos" className="mb-3 inline-flex min-h-10 items-center gap-1 text-[14px] text-cinza-2 hover:text-branco"><ArrowLeft size={16} /> Contratos</Link>

      {/* Cabeçalho */}
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-titulo text-2xl font-extrabold">{ct.numero}</h1>
            <SeloStatus mapa={STATUS_CONTRATO} valor={st} />
          </div>
          <p className="mt-1 text-[14px] text-cinza">
            <Link to={`/admin/clientes/${ct.cliente.id}`} className="font-semibold text-branco hover:text-ouro-claro">{ct.cliente.nome}</Link>
            {' · '}
            <Link to={`/admin/frota/${ct.moto.id}`} className="hover:text-ouro-claro">{placa(ct.moto.placa)} {ct.moto.marca} {ct.moto.modelo}</Link>
            {' · '}{MODALIDADE[ct.modalidade]}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-cinza-2">
            {ct.aprovado_em && <span>Aprovado: <strong className="text-cinza">{ct.aprovador?.nome}</strong> · {dataHora(ct.aprovado_em)}</span>}
            {ct.liberado_em && <span>Liberado: <strong className="text-cinza">{ct.liberador?.nome}</strong> · {dataHora(ct.liberado_em)}</span>}
            {ct.encerrado_em && <span>Encerrado: {dataHora(ct.encerrado_em)} — {ct.encerramento_motivo}</span>}
          </div>
        </div>

        {/* Ações conforme a etapa */}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="botao-sec" onClick={() => window.open(linkWhatsApp(ct.cliente.telefone, `Olá, ${ct.cliente.nome.split(' ')[0]}! Aqui é da VIP LOC, sobre o contrato ${ct.numero}.`), '_blank', 'noopener')}><WhatsIcone /> WhatsApp</button>
          {st === 'rascunho' && editavel && (
            <>
              <button type="button" className="botao-sec" onClick={() => setEditar(true)}><Pencil size={16} /> Editar condições</button>
              {pode('contratos', 'excluir') && <button type="button" className="botao-perigo" onClick={excluirRascunho}><Trash2 size={16} /> Excluir</button>}
              <button type="button" className="botao-ouro" disabled={ocupado} onClick={() => rodar(() => status('enviar_aprovacao'), 'Enviado para aprovação.')}><Send size={16} /> Enviar para aprovação</button>
            </>
          )}
          {st === 'aguardando_aprovacao' && gerencia && (
            <>
              <button type="button" className="botao-sec" onClick={reprovar}><XCircle size={16} /> Devolver</button>
              <button type="button" className="botao-ouro" disabled={ocupado} onClick={() => rodar(() => status('aprovar'), 'Contrato aprovado. Moto reservada.')}><CheckCircle2 size={16} /> Aprovar</button>
            </>
          )}
          {st === 'aguardando_aprovacao' && !gerencia && <Selo tom="alerta">Aguardando gerente</Selo>}
          {['aprovado', 'aguardando_assinatura'].includes(st) && editavel && (
            <button type="button" className={st === 'aprovado' ? 'botao-ouro' : 'botao-sec'} disabled={ocupado} onClick={() => rodar(() => gerarVersaoContrato(ct).then(() => undefined), 'Contrato gerado em PDF.')}>
              <FilePlus2 size={16} /> {st === 'aprovado' ? 'Gerar contrato (PDF)' : 'Nova versão do PDF'}
            </button>
          )}
          {st === 'aguardando_assinatura' && editavel && (
            <>
              <button type="button" className="botao-sec" onClick={() => setVistoria('entrega')}><ClipboardCheck size={16} /> Vistoria de entrega{vEntrega?.concluida ? ' ✓' : ''}</button>
              <button type="button" className="botao-ouro" disabled={ocupado || !vEntrega?.concluida || (!temAssinada && !gerencia)} title={!vEntrega?.concluida ? 'Conclua a vistoria de entrega' : !temAssinada && !gerencia ? 'Marque uma versão como assinada' : undefined} onClick={ativar}>
                <KeyRound size={16} /> Liberar moto
              </button>
            </>
          )}
          {['ativo', 'suspenso'].includes(st) && editavel && (
            <>
              <button type="button" className="botao-sec" onClick={() => setJanela('km')}><Gauge size={16} /> Atualizar km</button>
              {st === 'ativo' && gerencia && <button type="button" className="botao-sec" onClick={() => setJanela('renegociar')}><Handshake size={16} /> Renegociar</button>}
              <button type="button" className="botao-sec" onClick={() => setJanela('trocar')}><ArrowLeftRight size={16} /> Trocar moto</button>
              {st === 'ativo' && gerencia && <button type="button" className="botao-sec" onClick={suspender}><PauseCircle size={16} /> Suspender</button>}
              {st === 'suspenso' && <button type="button" className="botao-ouro" onClick={() => setJanela('reativar')}><PlayCircle size={16} /> Reativar</button>}
              <button type="button" className="botao-sec" onClick={() => baixarTermo(ct, 'termo_entrega', 'Termo de entrega').catch((e) => avisar('erro', mensagemErro(e)))}><Download size={16} /> Termo de entrega</button>
              <button type="button" className="botao-sec" onClick={() => setVistoria('devolucao')}><ClipboardCheck size={16} /> Vistoria de devolução{vDevol?.concluida ? ' ✓' : ''}</button>
              {ct.modalidade === 'locacao_compra' && st === 'ativo' && <button type="button" className="botao-sec" disabled={ocupado} onClick={quitar}><ReceiptText size={16} /> Quitação antecipada</button>}
              <button type="button" className="botao-sec" disabled={ocupado || !vDevol?.concluida} title={!vDevol?.concluida ? 'Faça a vistoria de devolução' : undefined} onClick={() => encerrar('encerrado')}><RotateCcw size={16} /> Encerrar (devolução)</button>
              {gerencia && <button type="button" className="botao-perigo" disabled={ocupado} onClick={() => encerrar('rescindido')}><Ban size={16} /> Rescindir</button>}
            </>
          )}
          {['aprovado', 'aguardando_assinatura'].includes(st) && editavel && <button type="button" className="botao-sec" onClick={() => setJanela('trocar')}><ArrowLeftRight size={16} /> Trocar moto</button>}
          {['aprovado', 'aguardando_assinatura'].includes(st) && gerencia && (
            <button type="button" className="botao-perigo" disabled={ocupado} onClick={() => encerrar('rescindido')}><Ban size={16} /> Cancelar</button>
          )}
          {st === 'quitado' && <button type="button" className="botao-ouro" onClick={() => baixarTermo(ct, 'termo_quitacao', 'Termo de quitação').catch((e) => avisar('erro', mensagemErro(e)))}><Download size={16} /> Termo de quitação</button>}
          {(st === 'encerrado' || st === 'rescindido') && vDevol?.concluida && <button type="button" className="botao-sec" onClick={() => baixarTermo(ct, 'termo_devolucao', 'Termo de devolução').catch((e) => avisar('erro', mensagemErro(e)))}><Download size={16} /> Termo de devolução</button>}
        </div>
      </div>

      {/* Passos para liberar a moto */}
      {['aprovado', 'aguardando_assinatura'].includes(st) && (
        <ol className="mb-5 grid gap-2 sm:grid-cols-3">
          {[
            ['Gerar o contrato em PDF', versoes.some((v) => v.modelo_tipo === 'contrato')],
            ['Anexar o contrato assinado', temAssinada],
            ['Concluir a vistoria de entrega', !!vEntrega?.concluida],
          ].map(([t, ok], i) => (
            <li key={i} className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-[14px] ${ok ? 'border-ok/30 bg-ok/5 text-ok' : 'border-borda-2 text-cinza'}`}>
              {ok ? <CheckCircle2 size={17} /> : <span className="flex size-[17px] items-center justify-center rounded-full border border-current text-[10px]">{i + 1}</span>} {t as string}
            </li>
          ))}
        </ol>
      )}

      {/* Resumo */}
      {resumo && (
        <div className={`mb-5 grid grid-cols-2 gap-3 ${ct.modalidade === 'locacao_compra' ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          <Kpi rotulo="Pago" valor={<span className="text-ok">{brl(resumo.pago)}</span>} />
          <Kpi rotulo="Em aberto" valor={brl(resumo.em_aberto)} />
          <Kpi rotulo="Vencido" valor={<span className={resumo.vencido > 0 ? 'text-erro' : ''}>{brl(resumo.vencido)}</span>} />
          {ct.modalidade === 'locacao_compra' && <Kpi rotulo="Crédito para compra" valor={brl(resumo.credito_compra)} detalhe={`Saldo para quitar: ${brl(resumo.saldo_quitacao)}`} destaque />}
        </div>
      )}

      <Abas
        abas={[['cobrancas', 'Cobranças', cobs.filter((c) => ['pendente', 'parcial', 'vencida'].includes(c.status)).length], ['pagamentos', 'Pagamentos', pags.length], ['condicoes', 'Condições'], ['documentos', 'Documentos', versoes.length], ['vistorias', 'Vistorias', vistorias.length], ['historico', 'Histórico']]}
        ativa={aba}
        onChange={setAba}
      />
      <div className="mt-5">
        {aba === 'cobrancas' && (
          cobs.length === 0 ? (
            <div className="cartao"><Vazio titulo="Nenhuma cobrança ainda" texto="O cronograma é gerado quando a moto é liberada (contrato ativo)." /></div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex gap-2">
                {(['abertas', 'todas'] as const).map((f) => (
                  <button key={f} type="button" aria-pressed={filtroCob === f} onClick={() => setFiltroCob(f)} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${filtroCob === f ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>
                    {f === 'abertas' ? 'Em aberto' : `Todas (${cobs.length})`}
                  </button>
                ))}
              </div>
              <ul className="cartao divide-y divide-borda">
                {cobsVisiveis.length === 0 && <li className="px-5 py-8 text-center text-[14px] text-cinza-2">Tudo pago por aqui.</li>}
                {cobsVisiveis.map((c) => {
                  const aberta = ['pendente', 'parcial', 'vencida'].includes(c.status)
                  return (
                    <li key={c.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className={`w-24 shrink-0 text-[14px] tabular-nums ${aberta && c.vencimento < hoje ? 'text-erro' : 'text-cinza'}`}>{data(c.vencimento)}</span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{c.descricao}</p>
                          <p className="text-[12px] text-cinza-2">
                            {brl(c.valor)}{c.valor_pago > 0 && c.status !== 'paga' ? ` · pago ${brl(c.valor_pago)}` : ''}{c.encargos_pagos > 0 ? ` · encargos ${brl(c.encargos_pagos)}` : ''}
                            {c.status === 'cancelada' && c.cancelada_motivo ? ` · ${c.cancelada_motivo}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <SeloStatus mapa={STATUS_COBRANCA} valor={c.status} />
                        {aberta && (
                          <>
                            <button type="button" className="flex size-10 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#25d366]" aria-label="Cobrar no WhatsApp" title="Cobrar no WhatsApp" onClick={() => cobrarNoWhatsApp(ct.cliente, c, ct, ct.moto, c.vencimento < hoje ? 'cobranca' : 'lembrete')}><WhatsIcone /></button>
                            <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => segundaVia(c)}>2ª via</button>
                            {pode('financeiro', 'criar') && c.tipo !== 'caucao' && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => setPix(c)}><QrCode size={14} /> Pix/boleto{pixAbertos.has(c.id) ? ' ✓' : ''}</button>}
                            {pode('financeiro', 'criar') && <button type="button" className="botao-ouro min-h-10 px-3 text-[13px]" onClick={() => setPagar(c)}>Registrar pagamento</button>}
                          </>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        )}

        {aba === 'pagamentos' && (pags.length === 0 ? <div className="cartao"><Vazio titulo="Nenhum pagamento registrado" /></div> : (
          <ul className="cartao divide-y divide-borda">
            {pags.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold"><span className={p.status === 'estornado' ? 'line-through opacity-60' : ''}>{brl(p.valor)}</span> · {FORMA_PAGAMENTO[p.forma]} · {data(p.data_pagamento)}</p>
                  <p className="text-[12px] text-cinza-2">
                    Recibo {p.recibo_numero} · {p.cobranca.descricao}{p.valor_encargos > 0 ? ` · encargos ${brl(p.valor_encargos)}` : ''} · recebido por {p.recebedor?.nome ?? '—'}
                    {p.status === 'estornado' ? ` · estornado: ${p.estorno_motivo}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Selo tom={p.status === 'confirmado' ? 'ok' : 'erro'}>{p.status === 'confirmado' ? 'Confirmado' : 'Estornado'}</Selo>
                  {p.comprovante_path && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => abrirDocumento(p.comprovante_path!).catch((e) => avisar('erro', mensagemErro(e)))}>Comprovante</button>}
                  {p.status === 'confirmado' && (
                    <>
                      <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => baixarRecibo(ct, p).catch((e) => avisar('erro', mensagemErro(e)))}><Download size={14} /> Recibo</button>
                      <button type="button" className="flex size-10 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#25d366]" aria-label="Enviar recibo no WhatsApp" onClick={() => enviarRecibo(p)}><WhatsIcone /></button>
                      {pode('financeiro', 'editar') && <button type="button" className="botao-perigo min-h-10 px-3 text-[13px]" onClick={() => estornar(p)}>Estornar</button>}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ))}

        {aba === 'condicoes' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <dl className="cartao px-5 py-2">
              <Linha k="Moto" v={`${placa(ct.moto.placa)} · ${ct.moto.marca} ${ct.moto.modelo} ${ct.moto.cor}`} />
              <Linha k="Modalidade" v={MODALIDADE[ct.modalidade]} />
              <Linha k="Início" v={data(ct.data_inicio)} />
              <Linha k="1º vencimento" v={data(ct.primeiro_vencimento)} />
              <Linha k="Duração" v={`${ct.num_periodos} período(s) ${PERIODICIDADE[ct.periodicidade].toLowerCase()}(s)`} />
              <Linha k="Valor por período" v={brl(ct.valor_periodo)} />
              <Linha k={ct.modalidade === 'venda_parcelada' ? 'Entrada' : 'Caução'} v={brl(ct.caucao)} />
              {ct.modalidade === 'locacao_compra' && <Linha k="Valor residual" v={brl(ct.valor_residual)} />}
            </dl>
            <dl className="cartao px-5 py-2">
              <Linha k="Km por semana" v={ct.km_semana_limite ? `${ct.km_semana_limite} km` : 'Sem limite'} />
              <Linha k="Multa / juros" v={`${String(ct.multa_percentual).replace('.', ',')}% · ${String(ct.juros_dia_percentual).replace('.', ',')}% ao dia`} />
              <Linha k="Criado por" v={`${ct.criador?.nome ?? '—'} · ${dataHora(ct.criado_em)}`} />
              <Linha k="Aprovado por" v={ct.aprovado_em ? `${ct.aprovador?.nome} · ${dataHora(ct.aprovado_em)}` : '—'} />
              <Linha k="Liberado por" v={ct.liberado_em ? `${ct.liberador?.nome} · ${dataHora(ct.liberado_em)}` : '—'} />
              {ct.cliente_liberado_justificativa && <Linha k="Liberação do cliente" v={ct.cliente_liberado_justificativa} />}
              {ct.caucao_retida != null && <Linha k="Caução retida / a devolver" v={`${brl(ct.caucao_retida)} / ${brl(ct.caucao_a_devolver)}`} />}
              <Linha k="Cliente" v={`${ct.cliente.nome} · ${telefone(ct.cliente.telefone)}`} />
              <Linha k="Observações" v={ct.observacoes} />
            </dl>
            <div className="lg:col-span-2"><PatrimonioContrato contratoId={id} status={st} versao={versaoExtra} onMudou={() => setVersaoExtra((v) => v + 1)} /></div>
          </div>
        )}

        {aba === 'documentos' && (
          <div className="flex flex-col gap-5">
            <Aditivos ct={ct} versao={versaoExtra} onMudou={carregar} />
            <div>
              <p className="rotulo mb-3">Versões geradas</p>
              <input ref={assinadoInput} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => marcarAssinado(e.target.files?.[0])} />
              {versoes.length === 0 ? <div className="cartao"><Vazio titulo="Nenhuma versão gerada" texto="Depois da aprovação, use “Gerar contrato (PDF)”." /></div> : (
                <ul className="cartao divide-y divide-borda">
                  {versoes.map((v) => (
                    <li key={v.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                      <FileSignature size={18} className="hidden shrink-0 text-ouro sm:block" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{v.modelo_tipo === 'contrato' ? 'Contrato' : v.modelo_tipo.replace(/_/g, ' ')} — versão {v.codigo}</p>
                        <p className="text-[12px] text-cinza-2">gerado {dataHora(v.gerado_em)} por {v.gerador?.nome ?? '—'}{v.assinado_em ? ` · assinado em ${dataHora(v.assinado_em)}` : ''}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Selo tom={v.assinado ? 'ok' : v.assinatura_status === 'recusado' ? 'erro' : v.assinatura_status === 'enviado' ? 'info' : 'alerta'}>
                          {v.assinado ? 'Assinado' : v.assinatura_status === 'enviado' ? 'Aguardando assinatura digital' : v.assinatura_status === 'recusado' ? 'Recusado' : 'Assinatura pendente'}
                        </Selo>
                        {!v.assinado && v.assinatura_status === 'enviado' && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => setLinksAssinatura({ versao: v.codigo, links: v.assinatura_links })}>Link de assinatura</button>}
                        {!v.assinado && editavel && assinaturaDigital && v.assinatura_status !== 'enviado' && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" disabled={ocupado} onClick={() => assinarDigital(v)}><PenLine size={14} /> Assinar digitalmente</button>}
                        <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => abrirDocumento(v.assinado && v.arquivo_assinado_path ? v.arquivo_assinado_path : v.arquivo_path).catch((e) => avisar('erro', mensagemErro(e)))}>Abrir</button>
                        {!v.assinado && editavel && (
                          <>
                            <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => { versaoAssinar.current = v.id; assinadoInput.current?.click() }}><Upload size={14} /> Marcar como assinado</button>
                            <button type="button" aria-label="Excluir versão" className="flex size-10 items-center justify-center rounded-lg text-cinza-2 hover:bg-erro/10 hover:text-erro" onClick={() => excluirVersao(v)}><Trash2 size={16} /></button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="rotulo mb-3">Outros documentos</p>
              <Documentos tabela="contrato_documentos" chave="contrato_id" valor={id} pasta="contratos" podeEditar={editavel} />
            </div>
          </div>
        )}

        {aba === 'vistorias' && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(['entrega', 'devolucao'] as const).map((t) => {
              const v = vistorias.find((x) => x.tipo === t)
              const permitida = t === 'entrega' ? ['aprovado', 'aguardando_assinatura'].includes(st) : ['ativo', 'suspenso'].includes(st)
              return (
                <div key={t} className="cartao flex flex-col gap-3 p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-titulo font-bold">{t === 'entrega' ? 'Entrega (check-out)' : 'Devolução (check-in)'}</h3>
                    {v ? <Selo tom={v.concluida ? 'ok' : 'alerta'}>{v.concluida ? 'Concluída' : 'Em andamento'}</Selo> : <Selo>Não iniciada</Selo>}
                  </div>
                  {v && <p className="text-[14px] text-cinza">{v.km.toLocaleString('pt-BR')} km · combustível {v.combustivel || '—'}{v.avarias ? ` · avarias: ${v.avarias}` : ''}{t === 'devolucao' && v.valor_avarias ? ` · ${brl(v.valor_avarias)}` : ''}</p>}
                  {(v || (permitida && editavel)) && (
                    <button type="button" className="botao-sec self-start" onClick={() => setVistoria(t)}>{v?.concluida ? 'Ver vistoria' : v ? 'Continuar vistoria' : 'Iniciar vistoria'}</button>
                  )}
                </div>
              )
            })}
            {vEntrega?.concluida && vDevol?.concluida && (
              <button type="button" className="botao-sec justify-self-start sm:col-span-2" onClick={() => setJanela('comparar')}><Columns2 size={16} /> Comparar fotos entrega × devolução</button>
            )}
            <div className="sm:col-span-2"><PatrimonioContrato contratoId={id} status={st} versao={versaoExtra} onMudou={() => setVersaoExtra((v) => v + 1)} /></div>
          </div>
        )}

        {aba === 'historico' && <div className="cartao p-5"><Historico entidade="contratos" id={id} /></div>}
      </div>

      {pagar && (
        <RegistrarPagamento
          cobranca={pagar}
          onFechar={() => setPagar(null)}
          onFeito={async (pid) => {
            setPagar(null)
            await carregar()
            const { data: p } = await supabase.from('pagamentos').select('*, cobranca:cobrancas(descricao), recebedor:profiles!pagamentos_recebido_por_fkey(nome)').eq('id', pid).single()
            setReciboFeito(p as unknown as Pag)
          }}
        />
      )}
      <Modal aberto={!!reciboFeito} onFechar={() => setReciboFeito(null)} titulo="Pagamento registrado" largura="sm"
        rodape={<button type="button" className="botao-sec" onClick={() => setReciboFeito(null)}>Fechar</button>}>
        {reciboFeito && (
          <div className="flex flex-col gap-3">
            <p className="text-[15px]">Recibo <strong>{reciboFeito.recibo_numero}</strong> de <strong>{brl(reciboFeito.valor)}</strong>.</p>
            <button type="button" className="botao-ouro" onClick={() => baixarRecibo(ct, reciboFeito).catch((e) => avisar('erro', mensagemErro(e)))}><Download size={16} /> Baixar recibo (PDF)</button>
            <button type="button" className="botao-sec" onClick={() => enviarRecibo(reciboFeito)}><WhatsIcone /> Enviar recibo no WhatsApp</button>
          </div>
        )}
      </Modal>
      {vistoria && (
        <Vistoria contratoId={id} motoId={ct.moto.id} tipo={vistoria} kmAtual={ct.moto.km_atual} clienteNome={ct.cliente.nome} onFechar={() => { setVistoria(null); carregar() }} onConcluida={() => { setVistoria(null); carregar() }} />
      )}
      {janela === 'renegociar' && (
        <Renegociar ct={ct} emAberto={cobs.filter((c) => c.tipo === 'parcela' && c.status === 'pendente' && c.valor_pago === 0).length} vencidas={cobs.filter((c) => c.tipo === 'parcela' && c.status === 'vencida' && c.valor_pago === 0).length}
          onFechar={() => setJanela(null)} onFeito={() => { setJanela(null); setVersaoExtra((v) => v + 1); setAba('documentos'); carregar() }} />
      )}
      {janela === 'trocar' && <TrocarMoto ct={ct} onFechar={() => setJanela(null)} onFeito={() => { setJanela(null); setVersaoExtra((v) => v + 1); carregar() }} />}
      {janela === 'reativar' && <Reativar ct={ct} onFechar={() => setJanela(null)} onFeito={() => { setJanela(null); setVersaoExtra((v) => v + 1); carregar() }} />}
      {janela === 'km' && <AtualizarKm moto={ct.moto} onFechar={() => setJanela(null)} onFeito={() => { setJanela(null); carregar() }} />}
      {janela === 'comparar' && vEntrega && vDevol && <ComparativoVistoria entregaId={vEntrega.id} devolucaoId={vDevol.id} onFechar={() => setJanela(null)} />}
      <Modal aberto={!!linksAssinatura} onFechar={() => setLinksAssinatura(null)} titulo={`Assinatura digital · versão ${linksAssinatura?.versao ?? ''}`}
        rodape={<button type="button" className="botao-sec" onClick={() => setLinksAssinatura(null)}>Fechar</button>}>
        <div className="flex flex-col gap-3">
          <p className="text-[14px] text-cinza">Envie o link para cada pessoa assinar na tela do celular. Quando todos assinarem, o PDF assinado volta sozinho para o contrato e a versão fica marcada como assinada.</p>
          {linksAssinatura?.links.map((l) => (
            <div key={l.url} className="cartao flex flex-wrap items-center gap-2 p-3">
              <span className="min-w-0 flex-1 font-semibold">{l.nome}</span>
              <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => navigator.clipboard.writeText(l.url).then(() => avisar('ok', 'Link copiado.'))}>Copiar link</button>
              {l.nome === ct.cliente.nome && <button type="button" className="botao-ouro min-h-10 px-3 text-[13px]" onClick={() => window.open(linkWhatsApp(ct.cliente.telefone, `Olá, ${ct.cliente.nome.split(' ')[0]}! Segue o link para assinar o contrato ${ct.numero} da VIP LOC: ${l.url}`), '_blank', 'noopener')}><WhatsIcone /> Enviar no WhatsApp</button>}
            </div>
          ))}
        </div>
      </Modal>
      {pix && <PixBoleto cobranca={pix} cliente={ct.cliente} onFechar={() => { setPix(null); carregar() }} />}
      {editar && <EditarCondicoes ct={ct} onFechar={() => setEditar(false)} onSalvo={() => { setEditar(false); carregar() }} />}
    </>
  )
}

function EditarCondicoes({ ct, onFechar, onSalvo }: { ct: Contrato; onFechar: () => void; onSalvo: () => void }) {
  const avisar = useAviso()
  const n = (v: number | null) => (v == null ? '' : String(v).replace('.', ','))
  const [f, setF] = useState({
    caucao: n(ct.caucao), valor_periodo: n(ct.valor_periodo), periodicidade: ct.periodicidade, num_periodos: String(ct.num_periodos), data_inicio: ct.data_inicio,
    primeiro_vencimento: ct.primeiro_vencimento, valor_residual: n(ct.valor_residual), km_semana_limite: ct.km_semana_limite ? String(ct.km_semana_limite) : '',
    multa_percentual: n(ct.multa_percentual), juros_dia_percentual: n(ct.juros_dia_percentual), observacoes: ct.observacoes,
  })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  async function salvar() {
    const { error } = await supabase.rpc('contrato_atualizar', {
      p_id: ct.id,
      p: { ...f, caucao: lerValor(f.caucao) ?? 0, valor_periodo: lerValor(f.valor_periodo), num_periodos: Number(f.num_periodos), valor_residual: lerValor(f.valor_residual) ?? 0, multa_percentual: lerValor(f.multa_percentual), juros_dia_percentual: lerValor(f.juros_dia_percentual) },
    })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Condições atualizadas.')
    onSalvo()
  }
  return (
    <Modal aberto onFechar={onFechar} titulo="Editar condições" largura="lg" rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvar}>Salvar</button></>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Caução / entrada (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.caucao} onChange={(e) => set('caucao', e.target.value)} />}</Campo>
        <Campo rotulo="Valor por período (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor_periodo} onChange={(e) => set('valor_periodo', e.target.value)} />}</Campo>
        <Campo rotulo="Periodicidade">{(p) => <select {...p} className="campo" value={f.periodicidade} onChange={(e) => set('periodicidade', e.target.value)}>{Object.entries(PERIODICIDADE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
        <Campo rotulo="Nº de períodos">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.num_periodos} onChange={(e) => set('num_periodos', e.target.value.replace(/\D/g, ''))} />}</Campo>
        <Campo rotulo="Início">{(p) => <input {...p} type="date" className="campo" value={f.data_inicio} onChange={(e) => set('data_inicio', e.target.value)} />}</Campo>
        <Campo rotulo="1º vencimento">{(p) => <input {...p} type="date" className="campo" value={f.primeiro_vencimento} onChange={(e) => set('primeiro_vencimento', e.target.value)} />}</Campo>
        {ct.modalidade === 'locacao_compra' && <Campo rotulo="Residual (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor_residual} onChange={(e) => set('valor_residual', e.target.value)} />}</Campo>}
        <Campo rotulo="Km por semana">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.km_semana_limite} onChange={(e) => set('km_semana_limite', e.target.value.replace(/\D/g, ''))} />}</Campo>
        <Campo rotulo="Multa (%)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.multa_percentual} onChange={(e) => set('multa_percentual', e.target.value)} />}</Campo>
        <Campo rotulo="Juros ao dia (%)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.juros_dia_percentual} onChange={(e) => set('juros_dia_percentual', e.target.value)} />}</Campo>
        <Campo rotulo="Observações" className="sm:col-span-3">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} />}</Campo>
      </div>
    </Modal>
  )
}

