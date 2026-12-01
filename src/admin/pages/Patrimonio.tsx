import { ArrowLeft, ArrowRightLeft, Archive, PackageCheck, Pencil, Plus, Printer, QrCode, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { abrirDocumento, enviarDocumento, urlDocumento } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, dataHora, lerValor } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { ESTADO_PATRIMONIO, MOV_PATRIMONIO } from '../lib/tipos'
import { Abas, Cabecalho, Campo, Carregando, Kpi, Linha, Modal, Selo, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'
import { Historico } from '../ui/Historico'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'

export type Bem = {
  id: string; numero: string; categoria_id: string; categoria: string; vida_util_meses: number; descricao: string; marca_modelo: string; numero_serie: string
  foto_path: string | null; nota_fiscal: string; nf_arquivo_path: string | null; valor_compra: number | null; data_compra: string | null
  localizacao: string; responsavel: string; estado: string; contrato_id: string | null; contrato_numero: string | null; contrato_status: string | null
  cliente_nome: string | null; cliente_id: string | null; baixado_em: string | null; baixa_motivo: string; observacoes: string; valor_atual: number | null
}
type Categoria = { id: string; nome: string; vida_util_meses: number }

export default function Patrimonio() {
  const { pode } = useAuth()
  const ir = useNavigate()
  const [params, setParams] = useSearchParams()
  const [cats, setCats] = useState<Categoria[]>([])
  const [categoria, setCategoria] = useState('')
  const [situacao, setSituacao] = useState('ativos')
  const [novo, setNovo] = useState(params.get('novo') === '1')
  const [tot, setTot] = useState<{ itens: number; compra: number; atual: number; comCliente: number } | null>(null)

  useEffect(() => {
    supabase.from('categorias_patrimonio').select('id,nome,vida_util_meses').eq('ativo', true).order('nome').then(({ data: d }) => setCats(d ?? []))
    supabase.from('v_patrimonio').select('valor_compra,valor_atual,contrato_id,estado').neq('estado', 'baixado').then(({ data: d }) => {
      const l = (d ?? []) as { valor_compra: number | null; valor_atual: number | null; contrato_id: string | null }[]
      setTot({ itens: l.length, compra: l.reduce((s, x) => s + Number(x.valor_compra ?? 0), 0), atual: l.reduce((s, x) => s + Number(x.valor_atual ?? 0), 0), comCliente: l.filter((x) => x.contrato_id).length })
    })
  }, [])

  async function buscar(c: Consulta) {
    let q = supabase.from('v_patrimonio').select('*', { count: 'exact' })
    if (categoria) q = q.eq('categoria_id', categoria)
    if (situacao === 'ativos') q = q.neq('estado', 'baixado')
    if (situacao === 'cliente') q = q.not('contrato_id', 'is', null)
    if (situacao === 'loja') q = q.is('contrato_id', null).neq('estado', 'baixado')
    if (situacao === 'baixados') q = q.eq('estado', 'baixado')
    if (c.busca) {
      const b = c.busca.replace(/[,()%*]/g, ' ').trim()
      q = q.or(`numero.ilike.%${b}%,descricao.ilike.%${b}%,numero_serie.ilike.%${b}%,localizacao.ilike.%${b}%,responsavel.ilike.%${b}%,cliente_nome.ilike.%${b}%`)
    }
    const { data: d, count, error } = await aplicarConsulta(q, c, { coluna: 'numero', asc: true })
    if (error) throw error
    return { linhas: d as Bem[], total: count ?? 0 }
  }

  return (
    <>
      <Cabecalho titulo="Patrimônio" sub="Capacetes, baús, rastreadores, ferramentas, móveis e demais bens da empresa."
        acoes={pode('patrimonio', 'criar') && <button type="button" className="botao-ouro" onClick={() => setNovo(true)}><Plus size={16} /> Novo item</button>} />
      {tot && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi rotulo="Itens ativos" valor={tot.itens} />
          <Kpi rotulo="Com clientes" valor={tot.comCliente} detalhe="emprestados em contratos" />
          <Kpi rotulo="Valor de compra" valor={brl(tot.compra)} />
          <Kpi rotulo="Valor atual" valor={brl(tot.atual)} detalhe="depreciação linear pela vida útil" destaque />
        </div>
      )}
      <Tabela<Bem>
        buscar={buscar}
        dependencias={[categoria, situacao]}
        chaveLinha={(l) => l.id}
        onLinha={(l) => ir(`/admin/patrimonio/${l.id}`)}
        placeholderBusca="Nº, descrição, série, local ou cliente"
        filtros={
          <>
            <select aria-label="Filtrar por categoria" className="campo w-auto" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              <option value="">Todas as categorias</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <select aria-label="Filtrar por situação" className="campo w-auto" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
              <option value="ativos">Ativos</option><option value="loja">Na empresa</option><option value="cliente">Com clientes</option><option value="baixados">Baixados</option><option value="">Todos</option>
            </select>
          </>
        }
        colunas={[
          { chave: 'numero', titulo: 'Item', ordenar: 'numero', mobile: 'titulo', render: (l) => <span><span className="font-titulo font-bold text-ouro-claro">{l.numero}</span> <span className="font-semibold">{l.descricao}</span></span> },
          { chave: 'categoria', titulo: 'Categoria', mobile: 'sub', render: (l) => <span className="text-cinza">{l.categoria}</span> },
          { chave: 'onde', titulo: 'Onde está', render: (l) => l.contrato_id ? <span className="text-ouro-claro">{l.cliente_nome} · {l.contrato_numero}</span> : <span className="text-cinza">{[l.localizacao, l.responsavel].filter(Boolean).join(' · ') || '—'}</span> },
          { chave: 'valor', titulo: 'Valor atual', ordenar: 'valor_compra', render: (l) => <span className="tabular-nums">{brl(l.valor_atual)}</span> },
          { chave: 'estado', titulo: 'Estado', ordenar: 'estado', mobile: 'meta', render: (l) => <SeloStatus mapa={ESTADO_PATRIMONIO} valor={l.estado} /> },
        ]}
        exportar={{
          nome: 'patrimonio',
          colunas: [['Nº', (l) => l.numero], ['Descrição', (l) => l.descricao], ['Categoria', (l) => l.categoria], ['Série', (l) => l.numero_serie], ['Estado', (l) => ESTADO_PATRIMONIO[l.estado]?.[0]],
            ['Local', (l) => l.localizacao], ['Responsável', (l) => l.responsavel], ['Com cliente', (l) => l.cliente_nome], ['Contrato', (l) => l.contrato_numero],
            ['Compra', (l) => data(l.data_compra)], ['Valor de compra', (l) => (l.valor_compra == null ? null : Number(l.valor_compra))], ['Valor atual', (l) => (l.valor_atual == null ? null : Number(l.valor_atual))]],
        }}
        vazio={{ titulo: 'Nenhum item', texto: 'Cadastre capacetes, baús, rastreadores e outros bens para controlar onde estão.' }}
      />
      {novo && <FormBem cats={cats} onFechar={() => { setNovo(false); setParams({}) }} onSalvo={(id) => ir(`/admin/patrimonio/${id}`)} />}
    </>
  )
}

function FormBem({ bem, cats, onFechar, onSalvo }: { bem?: Bem; cats: Categoria[]; onFechar: () => void; onSalvo: (id: string) => void }) {
  const avisar = useAviso()
  const [f, setF] = useState({
    categoria_id: bem?.categoria_id ?? cats[0]?.id ?? '', descricao: bem?.descricao ?? '', marca_modelo: bem?.marca_modelo ?? '', numero_serie: bem?.numero_serie ?? '',
    nota_fiscal: bem?.nota_fiscal ?? '', valor_compra: bem?.valor_compra != null ? String(bem.valor_compra).replace('.', ',') : '', data_compra: bem?.data_compra ?? '',
    localizacao: bem?.localizacao ?? 'Loja', responsavel: bem?.responsavel ?? '', estado: bem?.estado ?? 'novo', observacoes: bem?.observacoes ?? '',
  })
  const [foto, setFoto] = useState<File | null>(null)
  const [nf, setNf] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  // As categorias podem chegar depois de o formulário abrir.
  const categoria = f.categoria_id || cats[0]?.id || ''
  async function salvar() {
    if (!categoria) return avisar('erro', 'Escolha a categoria.')
    if (f.descricao.trim().length < 3) return avisar('erro', 'Descreva o item.')
    setSalvando(true)
    try {
      const linha: Record<string, unknown> = { ...f, categoria_id: categoria, valor_compra: lerValor(f.valor_compra), data_compra: f.data_compra || null }
      if (bem) delete linha.estado
      if (foto) linha.foto_path = await enviarDocumento('patrimonio/fotos', foto)
      if (nf) linha.nf_arquivo_path = await enviarDocumento('patrimonio/notas', nf)
      const r = bem ? await supabase.from('patrimonio').update(linha).eq('id', bem.id).select('id').single() : await supabase.from('patrimonio').insert(linha).select('id').single()
      if (r.error) throw r.error
      avisar('ok', bem ? 'Item atualizado.' : 'Item cadastrado.')
      onSalvo(r.data.id)
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={bem ? `Editar ${bem.numero}` : 'Novo item de patrimônio'} largura="lg"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando} onClick={salvar}>Salvar</button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Categoria" obrigatorio>{(p) => <select {...p} className="campo" value={categoria} onChange={(e) => set({ categoria_id: e.target.value })}>{cats.map((c) => <option key={c.id} value={c.id}>{c.nome} ({c.vida_util_meses} meses)</option>)}</select>}</Campo>
        <Campo rotulo="Descrição" obrigatorio>{(p) => <input {...p} className="campo" value={f.descricao} onChange={(e) => set({ descricao: e.target.value })} placeholder="Ex.: Capacete fechado preto 58" />}</Campo>
        <Campo rotulo="Marca / modelo">{(p) => <input {...p} className="campo" value={f.marca_modelo} onChange={(e) => set({ marca_modelo: e.target.value })} />}</Campo>
        <Campo rotulo="Nº de série">{(p) => <input {...p} className="campo" value={f.numero_serie} onChange={(e) => set({ numero_serie: e.target.value })} />}</Campo>
        <Campo rotulo="Valor de compra (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor_compra} onChange={(e) => set({ valor_compra: e.target.value })} />}</Campo>
        <Campo rotulo="Data de compra">{(p) => <input {...p} type="date" className="campo" value={f.data_compra} onChange={(e) => set({ data_compra: e.target.value })} />}</Campo>
        <Campo rotulo="Nº da nota fiscal">{(p) => <input {...p} className="campo" value={f.nota_fiscal} onChange={(e) => set({ nota_fiscal: e.target.value })} />}</Campo>
        <Campo rotulo="Nota fiscal (arquivo)">{(p) => <input {...p} type="file" accept="application/pdf,image/*" className="campo py-2" onChange={(e) => setNf(e.target.files?.[0] ?? null)} />}</Campo>
        {!bem?.contrato_id && <Campo rotulo="Localização">{(p) => <input {...p} className="campo" value={f.localizacao} onChange={(e) => set({ localizacao: e.target.value })} />}</Campo>}
        {!bem?.contrato_id && <Campo rotulo="Responsável">{(p) => <input {...p} className="campo" value={f.responsavel} onChange={(e) => set({ responsavel: e.target.value })} />}</Campo>}
        {!bem && <Campo rotulo="Estado">{(p) => <select {...p} className="campo" value={f.estado} onChange={(e) => set({ estado: e.target.value })}>{Object.entries(ESTADO_PATRIMONIO).filter(([k]) => k !== 'baixado').map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>}
        <Campo rotulo="Foto">{(p) => <input {...p} type="file" accept="image/*" capture="environment" className="campo py-2" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />}</Campo>
        <Campo rotulo="Observações" className="sm:col-span-2">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.observacoes} onChange={(e) => set({ observacoes: e.target.value })} />}</Campo>
      </div>
    </Modal>
  )
}

type Mov = { id: string; tipo: string; de: string; para: string; estado: string | null; observacao: string; criado_em: string; contrato: { numero: string } | null; autor: { nome: string } | null }

export function PatrimonioFicha() {
  const { id = '' } = useParams()
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [b, setB] = useState<Bem | null>(null)
  const [movs, setMovs] = useState<Mov[]>([])
  const [foto, setFoto] = useState('')
  const [qr, setQr] = useState<string | null>(null)
  const [editar, setEditar] = useState(false)
  const [cats, setCats] = useState<Categoria[]>([])
  const [acao, setAcao] = useState<null | 'emprestar' | 'transferir' | 'estado' | 'devolver'>(null)
  const [aba, setAba] = useState<'movimentos' | 'historico'>('movimentos')

  const carregar = useCallback(async () => {
    const { data: d, error } = await supabase.from('v_patrimonio').select('*').eq('id', id).single()
    if (error) return avisar('erro', mensagemErro(error))
    setB(d as Bem)
    if (d.foto_path) setFoto(await urlDocumento(d.foto_path, 3600).catch(() => ''))
    const { data: m } = await supabase.from('patrimonio_movimentos').select('*, contrato:contratos(numero), autor:profiles!patrimonio_movimentos_criado_por_fkey(nome)').eq('patrimonio_id', id).order('criado_em', { ascending: false })
    setMovs((m as unknown as Mov[]) ?? [])
  }, [id, avisar])
  useEffect(() => {
    carregar()
    supabase.from('categorias_patrimonio').select('id,nome,vida_util_meses').eq('ativo', true).order('nome').then(({ data: d }) => setCats(d ?? []))
  }, [carregar])

  if (!b) return <Carregando />
  const ed = pode('patrimonio', 'editar') && b.estado !== 'baixado'
  async function gerarQr() {
    const QRCode = (await import('qrcode')).default
    setQr(await QRCode.toDataURL(`${location.origin}${import.meta.env.BASE_URL}admin/patrimonio/${id}`, { width: 512, margin: 1 }))
  }
  async function baixar() {
    const r = await confirmar({ titulo: `Dar baixa em ${b!.numero}`, texto: 'O item sai do patrimônio ativo (perda, quebra, venda ou descarte). O histórico continua.', botao: 'Dar baixa', perigo: true, motivo: 'obrigatorio' })
    if (!r.ok) return
    const { error } = await supabase.rpc('patrimonio_acao', { p_id: id, p_acao: 'baixar', p: { observacao: r.motivo } })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Baixa registrada.')
    carregar()
  }
  const depreciado = b.valor_compra ? Number(b.valor_compra) - Number(b.valor_atual ?? 0) : 0

  return (
    <>
      <Link to="/admin/patrimonio" className="mb-3 inline-flex min-h-10 items-center gap-1 text-[14px] text-cinza-2 hover:text-branco"><ArrowLeft size={16} /> Patrimônio</Link>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="size-20 shrink-0 overflow-hidden rounded-2xl border border-borda-2 bg-painel-2">{foto && <img src={foto} alt="" className="h-full w-full object-cover" />}</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-titulo text-2xl font-extrabold text-ouro-claro">{b.numero}</h1>
              <SeloStatus mapa={ESTADO_PATRIMONIO} valor={b.estado} />
            </div>
            <p className="mt-1 text-[14px] text-cinza">{b.descricao} · {b.categoria}</p>
            <p className="mt-1 text-[13px]">
              {b.contrato_id ? <>Com <Link to={`/admin/clientes/${b.cliente_id}`} className="font-semibold text-ouro-claro">{b.cliente_nome}</Link> no contrato <Link to={`/admin/contratos/${b.contrato_id}`} className="font-semibold text-ouro-claro">{b.contrato_numero}</Link></> : <span className="text-cinza-2">{[b.localizacao, b.responsavel].filter(Boolean).join(' · ')}</span>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="botao-sec" onClick={gerarQr}><QrCode size={16} /> Etiqueta</button>
          {ed && <button type="button" className="botao-sec" onClick={() => setEditar(true)}><Pencil size={16} /> Editar</button>}
          {b.estado !== 'baixado' && !b.contrato_id && (pode('patrimonio', 'editar') || pode('contratos', 'editar')) && <button type="button" className="botao-ouro" onClick={() => setAcao('emprestar')}><PackageCheck size={16} /> Entregar a cliente</button>}
          {b.contrato_id && (pode('patrimonio', 'editar') || pode('contratos', 'editar')) && <button type="button" className="botao-ouro" onClick={() => setAcao('devolver')}><Undo2 size={16} /> Registrar devolução</button>}
          {ed && !b.contrato_id && <button type="button" className="botao-sec" onClick={() => setAcao('transferir')}><ArrowRightLeft size={16} /> Transferir</button>}
          {ed && <button type="button" className="botao-sec" onClick={() => setAcao('estado')}>Mudar estado</button>}
          {gerencia && b.estado !== 'baixado' && !b.contrato_id && <button type="button" className="botao-perigo" onClick={baixar}><Archive size={16} /> Dar baixa</button>}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Valor de compra" valor={brl(b.valor_compra)} detalhe={b.data_compra ? `em ${data(b.data_compra)}` : 'data não informada'} />
        <Kpi rotulo="Valor atual" valor={brl(b.valor_atual)} destaque detalhe={`vida útil ${b.vida_util_meses} meses`} />
        <Kpi rotulo="Depreciação acumulada" valor={brl(depreciado)} />
        <Kpi rotulo="Movimentações" valor={movs.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <dl className="cartao h-fit px-5 py-2">
          <Linha k="Marca / modelo" v={b.marca_modelo} />
          <Linha k="Nº de série" v={b.numero_serie} />
          <Linha k="Nota fiscal" v={b.nf_arquivo_path ? <button type="button" className="text-ouro-claro underline" onClick={() => abrirDocumento(b.nf_arquivo_path!).catch((e) => avisar('erro', mensagemErro(e)))}>{b.nota_fiscal || 'Abrir arquivo'}</button> : b.nota_fiscal} />
          <Linha k="Localização" v={b.localizacao} />
          <Linha k="Responsável" v={b.responsavel} />
          {b.baixado_em && <Linha k="Baixa" v={`${dataHora(b.baixado_em)} — ${b.baixa_motivo}`} />}
          <Linha k="Observações" v={b.observacoes} />
        </dl>
        <div>
          <Abas abas={[['movimentos', 'Movimentações', movs.length], ['historico', 'Histórico']]} ativa={aba} onChange={setAba} />
          <div className="mt-4">
            {aba === 'movimentos' ? (movs.length === 0 ? <div className="cartao"><Vazio titulo="Sem movimentações" /></div> : (
              <ul className="cartao divide-y divide-borda">
                {movs.map((m) => (
                  <li key={m.id} className="flex flex-col gap-1 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{MOV_PATRIMONIO[m.tipo] ?? m.tipo}</span>
                      {m.contrato && <Selo tom="ouro">{m.contrato.numero}</Selo>}
                      {m.estado && <SeloStatus mapa={ESTADO_PATRIMONIO} valor={m.estado} />}
                    </div>
                    <p className="text-[13px] text-cinza">{[m.de && `de ${m.de}`, m.para && `para ${m.para}`, m.observacao].filter(Boolean).join(' · ')}</p>
                    <p className="text-[12px] text-cinza-2">{dataHora(m.criado_em)} · {m.autor?.nome ?? 'Sistema'}</p>
                  </li>
                ))}
              </ul>
            )) : <div className="cartao p-5"><Historico entidade="patrimonio" id={id} /></div>}
          </div>
        </div>
      </div>

      {editar && <FormBem bem={b} cats={cats} onFechar={() => setEditar(false)} onSalvo={() => { setEditar(false); carregar() }} />}
      {acao && <AcaoPatrimonio bem={b} acao={acao} onFechar={() => setAcao(null)} onFeito={() => { setAcao(null); carregar() }} />}
      <Modal aberto={!!qr} onFechar={() => setQr(null)} titulo="Etiqueta de patrimônio" largura="sm"
        rodape={<button type="button" className="botao-ouro" onClick={() => window.print()}><Printer size={16} /> Imprimir</button>}>
        <div className="flex flex-col items-center gap-2 bg-white p-6 text-center text-black" id="etiqueta-qr">
          {qr && <img src={qr} alt={`QR Code do item ${b.numero}`} className="w-48" />}
          <p className="font-titulo text-2xl font-extrabold tracking-widest">{b.numero}</p>
          <p className="text-[12px]">VIP LOC · {b.descricao}</p>
        </div>
      </Modal>
    </>
  )
}

// Ações com movimentação: entregar ao cliente, devolver, transferir, mudar estado.
export function AcaoPatrimonio({ bem, acao, onFechar, onFeito, contratoId }: { bem: Pick<Bem, 'id' | 'numero' | 'descricao' | 'estado' | 'localizacao' | 'responsavel'>; acao: 'emprestar' | 'transferir' | 'estado' | 'devolver'; onFechar: () => void; onFeito: () => void; contratoId?: string }) {
  const avisar = useAviso()
  const [contratos, setContratos] = useState<{ id: string; numero: string; cliente: { nome: string } | null }[]>([])
  const [f, setF] = useState({ contrato_id: contratoId ?? '', estado: bem.estado === 'novo' ? 'bom' : bem.estado, localizacao: bem.localizacao || 'Loja', responsavel: bem.responsavel, observacao: '', naoVoltou: false })
  useEffect(() => {
    if (acao === 'emprestar' && !contratoId)
      supabase.from('contratos').select('id,numero,cliente:clientes(nome)').in('status', ['aprovado', 'aguardando_assinatura', 'ativo', 'suspenso']).is('excluido_em', null).order('numero', { ascending: false })
        .then(({ data: d }) => setContratos((d as unknown as typeof contratos) ?? []))
  }, [acao, contratoId])
  const titulos = { emprestar: 'Entregar ao cliente', devolver: 'Registrar devolução', transferir: 'Transferir', estado: 'Mudar estado' }
  async function salvar() {
    const p = acao === 'devolver' && f.naoVoltou ? 'nao_devolvido' : acao
    if (acao === 'emprestar' && !f.contrato_id) return avisar('erro', 'Escolha o contrato.')
    const { error } = await supabase.rpc('patrimonio_acao', { p_id: bem.id, p_acao: p, p: { contrato_id: f.contrato_id || null, estado: f.estado, localizacao: f.localizacao, responsavel: f.responsavel, observacao: f.observacao } })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Movimentação registrada.')
    onFeito()
  }
  return (
    <Modal aberto onFechar={onFechar} titulo={`${titulos[acao]} · ${bem.numero}`}
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className={f.naoVoltou ? 'botao-perigo' : 'botao-ouro'} onClick={salvar}>Confirmar</button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-[14px] text-cinza">{bem.descricao}</p>
        {acao === 'emprestar' && !contratoId && (
          <Campo rotulo="Contrato">{(p) => <select {...p} className="campo" value={f.contrato_id} onChange={(e) => setF({ ...f, contrato_id: e.target.value })}><option value="">Escolha…</option>{contratos.map((c) => <option key={c.id} value={c.id}>{c.numero} — {c.cliente?.nome}</option>)}</select>}</Campo>
        )}
        {acao === 'devolver' && (
          <label className="flex min-h-11 items-center gap-3 text-[14px]"><input type="checkbox" className="size-4 accent-[#EF4444]" checked={f.naoVoltou} onChange={(e) => setF({ ...f, naoVoltou: e.target.checked })} /> O item <strong>não voltou</strong> (perdido/não devolvido — dá baixa)</label>
        )}
        {((acao === 'devolver' && !f.naoVoltou) || acao === 'estado') && (
          <Campo rotulo={acao === 'devolver' ? 'Estado na devolução' : 'Novo estado'}>{(p) => <select {...p} className="campo" value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value })}>{Object.entries(ESTADO_PATRIMONIO).filter(([k]) => k !== 'baixado').map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
        )}
        {(acao === 'transferir' || (acao === 'devolver' && !f.naoVoltou)) && <Campo rotulo="Localização">{(p) => <input {...p} className="campo" value={f.localizacao} onChange={(e) => setF({ ...f, localizacao: e.target.value })} />}</Campo>}
        {acao === 'transferir' && <Campo rotulo="Responsável">{(p) => <input {...p} className="campo" value={f.responsavel} onChange={(e) => setF({ ...f, responsavel: e.target.value })} />}</Campo>}
        <Campo rotulo={f.naoVoltou ? 'O que aconteceu (obrigatório)' : 'Observação'}>{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} />}</Campo>
      </div>
    </Modal>
  )
}
