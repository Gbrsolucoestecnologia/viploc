import { ChevronDown, ClipboardCheck, ExternalLink, FileText, Paperclip, Search, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { abrirDocumento, enviarDocumento, urlDocumento } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, dataHora, placa } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { ANEXO_VISTORIA, COMBUSTIVEL, ESTADO_PNEU, POSICOES_FOTO } from '../lib/tipos'
import { Cabecalho, Campo, Carregando, Selo, Vazio, useAviso, useConfirmar } from '../ui/base'
import { Vistoria, type VistoriaRow } from './Vistoria'

type Linha = VistoriaRow & {
  criado_em: string
  contrato: { id: string; numero: string; status: string; cliente: { nome: string } | null } | null
  moto: { placa: string; modelo: string; km_atual: number } | null
  realizador: { nome: string } | null
}
type Foto = { id: string; posicao: string; arquivo_path: string; url?: string }
type Anexo = { id: string; tipo: string; titulo: string; arquivo_path: string; criado_em: string; autor: { nome: string } | null }

const ROTULO_POS = Object.fromEntries(POSICOES_FOTO)
const pneu = (v: string) => ESTADO_PNEU[v] ?? '—'

export default function Vistorias() {
  const { pode } = useAuth()
  const [lista, setLista] = useState<Linha[] | null>(null)
  const [contrato, setContrato] = useState('')
  const [tipo, setTipo] = useState('')
  const [situacao, setSituacao] = useState('')
  const [busca, setBusca] = useState('')
  const [aberta, setAberta] = useState<Linha | null>(null)

  const carregar = useCallback(async () => {
    const { data } = await supabase
      .from('vistorias')
      .select('*, contrato:contratos(id, numero, status, cliente:clientes(nome)), moto:motos(placa, modelo, km_atual), realizador:profiles!vistorias_realizado_por_fkey(nome)')
      .order('criado_em', { ascending: false })
      .limit(500)
    setLista((data as unknown as Linha[]) ?? [])
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])

  const contratos = useMemo(() => {
    const m = new Map<string, string>()
    for (const v of lista ?? []) if (v.contrato) m.set(v.contrato.id, `${v.contrato.numero} · ${v.contrato.cliente?.nome ?? ''}`)
    return [...m.entries()].sort((a, b) => b[1].localeCompare(a[1]))
  }, [lista])

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return (lista ?? []).filter((v) =>
      (!contrato || v.contrato_id === contrato) && (!tipo || v.tipo === tipo)
      && (!situacao || (situacao === 'concluida') === v.concluida)
      && (!q || [v.contrato?.numero, v.contrato?.cliente?.nome, v.moto?.placa, v.cliente_termo].some((t) => t?.toLowerCase().includes(q))),
    )
  }, [lista, contrato, tipo, situacao, busca])

  const pendentes = (lista ?? []).filter((v) => !v.concluida).length

  return (
    <div className="flex flex-col gap-5">
      <Cabecalho titulo="Vistorias" sub="Todas as vistorias de entrega e devolução, com fotos, termo presencial e anexos." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.4fr]">
        <select aria-label="Contrato" className="campo" value={contrato} onChange={(e) => setContrato(e.target.value)}>
          <option value="">Todos os contratos</option>
          {contratos.map(([id, r]) => <option key={id} value={id}>{r}</option>)}
        </select>
        <select aria-label="Tipo" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Entrega e devolução</option>
          <option value="entrega">Só entrega</option>
          <option value="devolucao">Só devolução</option>
        </select>
        <select aria-label="Situação" className="campo" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Todas{pendentes ? ` (${pendentes} em andamento)` : ''}</option>
          <option value="andamento">Em andamento</option>
          <option value="concluida">Concluídas</option>
        </select>
        <label className="relative">
          <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-cinza-2" />
          <input aria-label="Buscar" className="campo pl-9" placeholder="Cliente, placa ou contrato" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
      </div>

      {!lista ? <Carregando /> : filtradas.length === 0 ? (
        <div className="cartao"><Vazio titulo="Nenhuma vistoria" texto={lista.length ? 'Nada com esses filtros.' : 'As vistorias começam pela ficha do contrato (Vistoria de entrega).'} /></div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtradas.map((v) => <Cartao key={v.id} v={v} podeEditar={pode('contratos', 'editar')} onAbrir={() => setAberta(v)} />)}
        </ul>
      )}

      {aberta && aberta.contrato && (
        <Vistoria
          contratoId={aberta.contrato_id}
          motoId={aberta.moto_id}
          tipo={aberta.tipo}
          kmAtual={aberta.moto?.km_atual ?? aberta.km}
          clienteNome={aberta.contrato.cliente?.nome ?? ''}
          onFechar={() => { setAberta(null); carregar() }}
          onConcluida={() => { setAberta(null); carregar() }}
        />
      )}
    </div>
  )
}

function Cartao({ v, podeEditar, onAbrir }: { v: Linha; podeEditar: boolean; onAbrir: () => void }) {
  const [aberto, setAberto] = useState(false)
  const quando = v.concluida_em ?? v.criado_em
  const danos = v.avarias.trim() || 'sem alteração'
  return (
    <li className="cartao overflow-hidden">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:p-5">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${v.tipo === 'entrega' ? 'bg-ouro/12 text-ouro' : 'bg-info/12 text-info'}`}>
          <ClipboardCheck size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-titulo text-[16px] font-bold">
              {v.tipo === 'entrega' ? 'Entrega' : 'Devolução'} · {v.contrato?.numero ?? '—'}
            </h3>
            <Selo tom={v.concluida ? 'ok' : 'alerta'}>{v.concluida ? 'Concluída' : 'Em andamento'}</Selo>
            {v.moto && <Selo>{placa(v.moto.placa)} · {v.moto.modelo}</Selo>}
          </div>
          <p className="mt-1 text-[14px] text-cinza">
            {dataHora(quando)} · {v.km.toLocaleString('pt-BR')} km · Combustível: {COMBUSTIVEL[v.combustivel] ?? '—'}
          </p>
          <dl className="mt-2 grid gap-x-6 gap-y-1 text-[14px] sm:grid-cols-2">
            <div><dt className="inline text-cinza-2">Pneus: </dt><dd className="inline">{pneu(v.pneu_dianteiro)} / {pneu(v.pneu_traseiro)}</dd></div>
            <div><dt className="inline text-cinza-2">Danos: </dt><dd className="inline">{danos}{v.tipo === 'devolucao' && v.valor_avarias ? ` (${brl(v.valor_avarias)})` : ''}</dd></div>
            <div><dt className="inline text-cinza-2">Cliente no termo: </dt><dd className="inline">{v.cliente_termo || v.contrato?.cliente?.nome || '—'}</dd></div>
            <div><dt className="inline text-cinza-2">Feita por: </dt><dd className="inline">{v.realizador?.nome ?? '—'}</dd></div>
          </dl>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" className="botao-sec" onClick={onAbrir}>{v.concluida ? 'Ver vistoria' : 'Continuar'}</button>
          {v.contrato && <Link to={`/admin/contratos/${v.contrato.id}`} className="botao-sec" aria-label={`Abrir contrato ${v.contrato.numero}`}><ExternalLink size={16} /> Contrato</Link>}
        </div>
      </div>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        className="flex min-h-11 w-full items-center gap-2 border-t border-borda px-5 text-left text-[14px] font-semibold text-ouro-claro hover:bg-white/[0.03]"
      >
        <ChevronDown size={17} className={`transition ${aberto ? 'rotate-180' : ''}`} /> Fotos e termo presencial
      </button>
      {aberto && <Anexos v={v} podeEditar={podeEditar} />}
    </li>
  )
}

function Anexos({ v, podeEditar }: { v: Linha; podeEditar: boolean }) {
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [fotos, setFotos] = useState<Foto[] | null>(null)
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [assinatura, setAssinatura] = useState<string | null>(null)
  const [form, setForm] = useState({ tipo: 'foto', titulo: '' })
  const [arquivos, setArquivos] = useState<File[]>([])
  const [enviando, setEnviando] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    const [{ data: f }, { data: a }] = await Promise.all([
      supabase.from('vistoria_fotos').select('*').eq('vistoria_id', v.id).order('criado_em'),
      supabase.from('vistoria_anexos').select('id, tipo, titulo, arquivo_path, criado_em, autor:profiles!vistoria_anexos_criado_por_fkey(nome)').eq('vistoria_id', v.id).is('excluido_em', null).order('criado_em', { ascending: false }),
    ])
    const lista = (f as Foto[]) ?? []
    await Promise.all(lista.map(async (x) => (x.url = await urlDocumento(x.arquivo_path, 3600).catch(() => ''))))
    setFotos(lista)
    setAnexos((a as unknown as Anexo[]) ?? [])
    setAssinatura(v.assinatura_path ? await urlDocumento(v.assinatura_path, 3600).catch(() => null) : null)
  }, [v.id, v.assinatura_path])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function enviar() {
    if (!arquivos.length) return avisar('erro', 'Escolha o arquivo.')
    setEnviando(true)
    try {
      for (const arq of arquivos) {
        const caminho = await enviarDocumento(`vistorias/${v.id}/anexos`, arq)
        const titulo = (arquivos.length === 1 && form.titulo.trim()) || arq.name
        const { error } = await supabase.from('vistoria_anexos').insert({ vistoria_id: v.id, tipo: form.tipo, titulo: titulo.slice(0, 160), arquivo_path: caminho })
        if (error) throw error
      }
      avisar('ok', arquivos.length > 1 ? `${arquivos.length} arquivos enviados.` : 'Arquivo enviado.')
      setArquivos([])
      setForm((x) => ({ ...x, titulo: '' }))
      if (input.current) input.current.value = ''
      carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  async function excluir(a: Anexo) {
    const r = await confirmar({ titulo: 'Excluir anexo', texto: `Excluir "${a.titulo}"? Ele sai da lista, mas fica registrado no histórico.`, botao: 'Excluir', perigo: true })
    if (!r.ok) return
    const { error } = await supabase.from('vistoria_anexos').update({ excluido_em: new Date().toISOString() }).eq('id', a.id)
    if (error) return avisar('erro', mensagemErro(error))
    carregar()
  }

  if (!fotos) return <div className="border-t border-borda p-5"><Carregando /></div>
  const temTermo = anexos.some((a) => a.tipo === 'termo_presencial')

  return (
    <div className="flex flex-col gap-5 border-t border-borda bg-painel-2/40 p-4 sm:p-5">
      <div>
        <p className="rotulo mb-3">Fotos da vistoria ({fotos.length})</p>
        {fotos.length === 0 ? <p className="text-[14px] text-cinza-2">Nenhuma foto tirada ainda.</p> : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {fotos.map((f) => (
              <button key={f.id} type="button" onClick={() => abrirDocumento(f.arquivo_path).catch((e) => avisar('erro', mensagemErro(e)))} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-borda-2 bg-painel-2" aria-label={`Abrir foto ${ROTULO_POS[f.posicao] ?? 'de avaria'}`}>
                {f.url && <img src={f.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-105" />}
                <span className="absolute bottom-0 left-0 rounded-tr-lg bg-black/70 px-2 py-1 text-[11px] font-semibold">{ROTULO_POS[f.posicao] ?? 'Avaria'}</span>
              </button>
            ))}
            {assinatura && (
              <a href={assinatura} target="_blank" rel="noopener noreferrer" className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-borda-2 bg-white p-2">
                <img src={assinatura} alt="Assinatura do cliente na vistoria" className="max-h-full max-w-full object-contain" />
                <span className="absolute bottom-0 left-0 rounded-tr-lg bg-black/70 px-2 py-1 text-[11px] font-semibold">Assinatura</span>
              </a>
            )}
          </div>
        )}
      </div>

      {podeEditar && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="rotulo">Enviar foto ou termo presencial</p>
            <Selo tom={temTermo ? 'ok' : 'alerta'}>{temTermo ? 'Termo presencial anexado' : 'Termo presencial pendente'}</Selo>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
            <Campo rotulo="Tipo">{(p) => <select {...p} className="campo" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>{Object.entries(ANEXO_VISTORIA).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
            <Campo rotulo="Título (opcional)">{(p) => <input {...p} className="campo" maxLength={160} placeholder={arquivos.length > 1 ? 'Usa o nome de cada arquivo' : 'Ex.: Termo assinado na loja'} disabled={arquivos.length > 1} value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />}</Campo>
          </div>
          <input ref={input} type="file" multiple accept="application/pdf,image/*" className="hidden" onChange={(e) => setArquivos(Array.from(e.target.files ?? []))} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={() => input.current?.click()} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-borda-2 px-3 text-[14px] text-cinza hover:border-ouro/60">
              <Paperclip size={18} className="text-ouro" />
              {arquivos.length === 0 ? 'Escolher arquivos (fotos ou PDF)' : arquivos.length === 1 ? <span className="truncate font-semibold text-branco">{arquivos[0].name}</span> : <span className="font-semibold text-branco">{arquivos.length} arquivos escolhidos</span>}
            </button>
            <button type="button" className="botao-ouro" disabled={enviando || !arquivos.length} onClick={enviar}><Upload size={16} /> {enviando ? 'Enviando…' : 'Enviar'}</button>
          </div>
          <p className="text-[12px] text-cinza-2">Arquivos ficam em armazenamento privado; o acesso é registrado na auditoria. PDF ou imagem, até 20 MB cada. Pode anexar mesmo depois da vistoria concluída.</p>
        </div>
      )}

      <div>
        <p className="rotulo mb-3">Anexos ({anexos.length})</p>
        {anexos.length === 0 ? <p className="text-[14px] text-cinza-2">Nenhum anexo enviado.</p> : (
          <ul className="cartao divide-y divide-borda">
            {anexos.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <FileText size={18} className="shrink-0 text-ouro" />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => abrirDocumento(a.arquivo_path).catch((e) => avisar('erro', mensagemErro(e)))}>
                  <p className="truncate text-[14px] font-semibold hover:text-ouro-claro">{a.titulo}</p>
                  <p className="truncate text-[12px] text-cinza-2">enviado por {a.autor?.nome ?? '—'} em {dataHora(a.criado_em)}</p>
                </button>
                <Selo tom={a.tipo === 'termo_presencial' ? 'ok' : 'neutro'}>{ANEXO_VISTORIA[a.tipo] ?? a.tipo}</Selo>
                {podeEditar && (
                  <button type="button" aria-label={`Excluir ${a.titulo}`} onClick={() => excluir(a)} className="flex size-10 items-center justify-center rounded-lg text-cinza-2 hover:bg-erro/10 hover:text-erro">
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
