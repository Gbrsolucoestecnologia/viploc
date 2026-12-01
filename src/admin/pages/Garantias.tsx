import { Download, Plus, ShieldAlert } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { abrirDocumento, enviarDocumento } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { type DadosContrato, variaveis } from '../lib/documentos'
import { mensagemErro } from '../lib/erros'
import { brl, data, hojeISO, lerValor, placa } from '../lib/formato'
import { baixarPdf, cabecalhoPdf, novoPdf, rodapePdf, textoPdf } from '../lib/pdf'
import { supabase } from '../lib/supabase'
import { COBERTURAS, SITUACAO_GARANTIA, STATUS_ACIONAMENTO } from '../lib/tipos'
import { preencher } from '../lib/whatsapp'
import { Abas, Cabecalho, Campo, Carregando, Kpi, Linha, Modal, SeloStatus, useAviso, useConfirmar } from '../ui/base'
import { Historico } from '../ui/Historico'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'

export type Garantia = {
  id: string; tipo: 'recebida' | 'concedida'; descricao: string; cobertura: string[]; fornecedor: string; nota_fiscal: string; nf_arquivo_path: string | null
  data_inicio: string; prazo_dias: number | null; prazo_km: number | null; km_inicial: number | null; vence_em: string | null; moto_id: string | null
  cliente_id: string | null; contrato_id: string | null; os_id: string | null; valor: number | null; status: string; observacoes: string
  placa: string | null; moto_modelo: string | null; km_atual: number | null; cliente_nome: string | null; contrato_numero: string | null; os_numero: string | null
  km_limite: number | null; dias_restantes: number | null; km_restantes: number | null; situacao: string
}
type Acionamento = { id: string; data: string; km: number | null; descricao: string; status: string; resultado: string; custo: number | null }

const prazoTexto = (g: Pick<Garantia, 'prazo_dias' | 'prazo_km'>) =>
  [g.prazo_dias ? `${g.prazo_dias} dias` : null, g.prazo_km ? `${g.prazo_km.toLocaleString('pt-BR')} km` : null].filter(Boolean).join(' ou ') + (g.prazo_dias && g.prazo_km ? ' (o que vier primeiro)' : '')

export default function Garantias() {
  const { pode } = useAuth()
  const [params, setParams] = useSearchParams()
  const [tipo, setTipo] = useState<'recebida' | 'concedida'>('recebida')
  const [situacao, setSituacao] = useState('')
  const [nova, setNova] = useState(params.get('nova') === '1')
  const [aberta, setAberta] = useState<string | null>(null)
  const [kpi, setKpi] = useState<{ ativas: number; vencendo: number; acionadas: number } | null>(null)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    supabase.from('v_garantias').select('situacao').then(({ data: d }) => {
      const l = (d ?? []) as { situacao: string }[]
      setKpi({ ativas: l.filter((x) => ['ativa', 'vencendo', 'acionada'].includes(x.situacao)).length, vencendo: l.filter((x) => x.situacao === 'vencendo').length, acionadas: l.filter((x) => x.situacao === 'acionada').length })
    })
  }, [versao])

  async function buscar(c: Consulta) {
    let q = supabase.from('v_garantias').select('*', { count: 'exact' }).eq('tipo', tipo)
    if (situacao) q = q.eq('situacao', situacao)
    if (c.busca) {
      const b = c.busca.replace(/[,()%*]/g, ' ').trim()
      q = q.or(`descricao.ilike.%${b}%,fornecedor.ilike.%${b}%,placa.ilike.%${b.toUpperCase().replace(/[^A-Z0-9]/g, '') || b}%,cliente_nome.ilike.%${b}%,nota_fiscal.ilike.%${b}%`)
    }
    const { data: d, count, error } = await aplicarConsulta(q, c, { coluna: 'vence_em', asc: true })
    if (error) throw error
    return { linhas: d as Garantia[], total: count ?? 0 }
  }

  return (
    <>
      <Cabecalho titulo="Garantias" sub="Garantias recebidas de fornecedores e concedidas nas motos vendidas."
        acoes={pode('garantias', 'criar') && <button type="button" className="botao-ouro" onClick={() => setNova(true)}><Plus size={16} /> Nova garantia</button>} />
      {kpi && (
        <div className="mb-5 grid grid-cols-3 gap-3">
          <Kpi rotulo="Ativas" valor={kpi.ativas} />
          <Kpi rotulo="Vencendo em 30 dias" valor={<span className={kpi.vencendo ? 'text-alerta' : ''}>{kpi.vencendo}</span>} />
          <Kpi rotulo="Acionadas" valor={<span className={kpi.acionadas ? 'text-info' : ''}>{kpi.acionadas}</span>} />
        </div>
      )}
      <Abas abas={[['recebida', 'Recebidas (fornecedores)'], ['concedida', 'Concedidas (clientes)']]} ativa={tipo} onChange={setTipo} />
      <div className="mt-5">
        <Tabela<Garantia>
          buscar={buscar}
          dependencias={[tipo, situacao, versao]}
          chaveLinha={(l) => l.id}
          onLinha={(l) => setAberta(l.id)}
          placeholderBusca="Descrição, fornecedor, placa, cliente ou NF"
          filtros={
            <select aria-label="Filtrar por situação" className="campo w-auto" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
              <option value="">Todas as situações</option>
              {Object.entries(SITUACAO_GARANTIA).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
            </select>
          }
          colunas={[
            { chave: 'descricao', titulo: tipo === 'recebida' ? 'Peça / serviço' : 'Cobertura', ordenar: 'descricao', mobile: 'titulo', render: (l) => <span className="font-semibold">{l.descricao}</span> },
            { chave: 'quem', titulo: tipo === 'recebida' ? 'Fornecedor' : 'Cliente', mobile: 'sub', render: (l) => <span className="text-cinza">{(tipo === 'recebida' ? l.fornecedor : l.cliente_nome) || '—'}{l.placa ? ` · ${placa(l.placa)}` : ''}</span> },
            { chave: 'prazo', titulo: 'Prazo', render: (l) => <span className="text-[13px] text-cinza">{prazoTexto(l)}</span> },
            { chave: 'vence', titulo: 'Vence', ordenar: 'vence_em', render: (l) => <span className="text-[13px]">{l.vence_em ? data(l.vence_em) : '—'}{l.km_limite ? ` · ${l.km_limite.toLocaleString('pt-BR')} km` : ''}</span> },
            { chave: 'sit', titulo: 'Situação', mobile: 'meta', render: (l) => <SeloStatus mapa={SITUACAO_GARANTIA} valor={l.situacao} /> },
          ]}
          exportar={{
            nome: `garantias-${tipo}s`,
            colunas: [['Descrição', (l) => l.descricao], ['Fornecedor', (l) => l.fornecedor], ['Cliente', (l) => l.cliente_nome], ['Placa', (l) => placa(l.placa)], ['NF', (l) => l.nota_fiscal],
              ['Início', (l) => data(l.data_inicio)], ['Prazo', (l) => prazoTexto(l)], ['Vence em', (l) => data(l.vence_em)], ['Km limite', (l) => l.km_limite], ['Situação', (l) => SITUACAO_GARANTIA[l.situacao]?.[0]]],
          }}
          vazio={{ titulo: 'Nenhuma garantia', texto: tipo === 'recebida' ? 'Registre a garantia de peças e serviços (dá para fazer direto da OS concluída).' : 'Registre a garantia dada ao cliente na venda da moto e gere o termo em PDF.' }}
        />
      </div>
      {nova && <NovaGarantia tipoInicial={tipo} osId={params.get('os') ?? undefined} motoId={params.get('moto') ?? undefined}
        onFechar={() => { setNova(false); setParams({}) }} onSalva={(id) => { setNova(false); setParams({}); setVersao((v) => v + 1); setAberta(id) }} />}
      {aberta && <FichaGarantia id={aberta} onFechar={() => { setAberta(null); setVersao((v) => v + 1) }} />}
    </>
  )
}

function NovaGarantia({ tipoInicial, osId, motoId, onFechar, onSalva }: { tipoInicial: 'recebida' | 'concedida'; osId?: string; motoId?: string; onFechar: () => void; onSalva: (id: string) => void }) {
  const avisar = useAviso()
  const [motos, setMotos] = useState<{ id: string; placa: string; marca: string; modelo: string; km_atual: number }[]>([])
  const [clientes, setClientes] = useState<{ id: string; nome: string }[]>([])
  const [contratos, setContratos] = useState<{ id: string; numero: string; cliente_id: string; moto_id: string }[]>([])
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [f, setF] = useState({
    tipo: osId ? 'recebida' : tipoInicial, descricao: '', cobertura: [] as string[], fornecedor: '', nota_fiscal: '', data_inicio: hojeISO(),
    prazo_dias: '', prazo_km: '', km_inicial: '', moto_id: motoId ?? '', cliente_id: '', contrato_id: '', valor: '', observacoes: '',
  })
  const [salvando, setSalvando] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const carregar = useCallback(async () => {
    const [m, c, ct] = await Promise.all([
      supabase.from('motos').select('id,placa,marca,modelo,km_atual').is('excluido_em', null).order('placa'),
      supabase.from('clientes').select('id,nome').is('excluido_em', null).order('nome'),
      supabase.from('contratos').select('id,numero,cliente_id,moto_id').in('status', ['quitado', 'ativo']).is('excluido_em', null).order('numero', { ascending: false }),
    ])
    setMotos(m.data ?? [])
    setClientes(c.data ?? [])
    setContratos(ct.data ?? [])
    if (osId) {
      const { data: o } = await supabase.from('ordens_servico').select('oficina,km_saida,km,numero').eq('id', osId).single()
      if (o) set({ fornecedor: o.oficina, km_inicial: String(o.km_saida ?? o.km ?? ''), observacoes: `Garantia da ${o.numero}` })
    }
  }, [osId])
  useEffect(() => {
    carregar()
  }, [carregar])
  useEffect(() => {
    const m = motos.find((x) => x.id === f.moto_id)
    if (m && !f.km_inicial) set({ km_inicial: String(m.km_atual) })
  }, [f.moto_id, motos, f.km_inicial])

  async function salvar() {
    if (f.descricao.trim().length < 3) return avisar('erro', f.tipo === 'recebida' ? 'Descreva a peça ou o serviço.' : 'Descreva a cobertura.')
    if (!f.prazo_dias && !f.prazo_km) return avisar('erro', 'Informe o prazo em dias e/ou km.')
    if (f.tipo === 'concedida' && !f.cliente_id) return avisar('erro', 'Escolha o cliente.')
    setSalvando(true)
    try {
      const nf = arquivo ? await enviarDocumento(`garantias/${f.moto_id || 'geral'}`, arquivo) : null
      const { data: g, error } = await supabase.from('garantias').insert({
        tipo: f.tipo, descricao: f.descricao.trim(), cobertura: f.cobertura, fornecedor: f.fornecedor, nota_fiscal: f.nota_fiscal, nf_arquivo_path: nf,
        data_inicio: f.data_inicio, prazo_dias: f.prazo_dias ? Number(f.prazo_dias) : null, prazo_km: f.prazo_km ? Number(f.prazo_km) : null,
        km_inicial: f.km_inicial ? Number(f.km_inicial) : null, moto_id: f.moto_id || null, cliente_id: f.cliente_id || null,
        contrato_id: f.contrato_id || null, os_id: osId ?? null, valor: lerValor(f.valor), observacoes: f.observacoes,
      }).select('id').single()
      if (error) throw error
      avisar('ok', 'Garantia registrada.')
      onSalva(g.id)
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }
  const recebida = f.tipo === 'recebida'
  return (
    <Modal aberto onFechar={onFechar} titulo="Nova garantia" largura="lg"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando} onClick={salvar}>Salvar</button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Tipo" className="sm:col-span-2">{(p) => (
          <select {...p} className="campo" value={f.tipo} onChange={(e) => set({ tipo: e.target.value as 'recebida' })} disabled={!!osId}>
            <option value="recebida">Recebida — de fornecedor/oficina</option><option value="concedida">Concedida — ao cliente na venda da moto</option>
          </select>
        )}</Campo>
        <Campo rotulo={recebida ? 'Peça ou serviço' : 'Descrição da garantia'} obrigatorio className="sm:col-span-2">{(p) => <input {...p} className="campo" value={f.descricao} onChange={(e) => set({ descricao: e.target.value })} />}</Campo>
        {!recebida && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-[13px] font-semibold text-cinza">Cobertura</legend>
            <div className="flex flex-wrap gap-2">
              {COBERTURAS.map((c) => (
                <label key={c} className="flex min-h-10 items-center gap-2 rounded-full border border-borda-2 px-3 text-[13px]">
                  <input type="checkbox" className="accent-[#D4AF37]" checked={f.cobertura.includes(c)} onChange={(e) => set({ cobertura: e.target.checked ? [...f.cobertura, c] : f.cobertura.filter((x) => x !== c) })} /> {c}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {!recebida && (
          <>
            <Campo rotulo="Cliente" obrigatorio>{(p) => <select {...p} className="campo" value={f.cliente_id} onChange={(e) => set({ cliente_id: e.target.value })}><option value="">Escolha…</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>}</Campo>
            <Campo rotulo="Contrato (opcional)">{(p) => (
              <select {...p} className="campo" value={f.contrato_id} onChange={(e) => { const ct = contratos.find((x) => x.id === e.target.value); set({ contrato_id: e.target.value, ...(ct ? { cliente_id: ct.cliente_id, moto_id: ct.moto_id } : {}) }) }}>
                <option value="">—</option>{contratos.filter((c) => !f.cliente_id || c.cliente_id === f.cliente_id).map((c) => <option key={c.id} value={c.id}>{c.numero}</option>)}
              </select>
            )}</Campo>
          </>
        )}
        <Campo rotulo="Moto">{(p) => <select {...p} className="campo" value={f.moto_id} onChange={(e) => set({ moto_id: e.target.value, km_inicial: '' })}><option value="">—</option>{motos.map((m) => <option key={m.id} value={m.id}>{placa(m.placa)} — {m.marca} {m.modelo}</option>)}</select>}</Campo>
        {recebida && <Campo rotulo="Fornecedor / oficina">{(p) => <input {...p} className="campo" value={f.fornecedor} onChange={(e) => set({ fornecedor: e.target.value })} />}</Campo>}
        {recebida && <Campo rotulo="Nº da nota fiscal">{(p) => <input {...p} className="campo" value={f.nota_fiscal} onChange={(e) => set({ nota_fiscal: e.target.value })} />}</Campo>}
        {recebida && <Campo rotulo="Nota fiscal (PDF ou foto)">{(p) => <input {...p} type="file" accept="application/pdf,image/*" className="campo py-2" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />}</Campo>}
        <Campo rotulo={recebida ? 'Data da compra/serviço' : 'Data da venda'}>{(p) => <input {...p} type="date" className="campo" value={f.data_inicio} onChange={(e) => set({ data_inicio: e.target.value })} />}</Campo>
        <Campo rotulo="Prazo (dias)">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.prazo_dias} onChange={(e) => set({ prazo_dias: e.target.value.replace(/\D/g, '') })} />}</Campo>
        <Campo rotulo="Prazo (km)">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.prazo_km} onChange={(e) => set({ prazo_km: e.target.value.replace(/\D/g, '') })} />}</Campo>
        <Campo rotulo="Km no início" ajuda="Base para o prazo em km.">{(p) => <input {...p} inputMode="numeric" className="campo" value={f.km_inicial} onChange={(e) => set({ km_inicial: e.target.value.replace(/\D/g, '') })} />}</Campo>
        {recebida && <Campo rotulo="Valor (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" value={f.valor} onChange={(e) => set({ valor: e.target.value })} />}</Campo>}
        <Campo rotulo="Observações" className="sm:col-span-2">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.observacoes} onChange={(e) => set({ observacoes: e.target.value })} />}</Campo>
      </div>
    </Modal>
  )
}

function FichaGarantia({ id, onFechar }: { id: string; onFechar: () => void }) {
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [g, setG] = useState<Garantia | null>(null)
  const [acs, setAcs] = useState<Acionamento[]>([])
  const [acionar, setAcionar] = useState(false)
  const [novoAc, setNovoAc] = useState({ descricao: '', km: '' })
  const [resultado, setResultado] = useState<{ ac: Acionamento; status: string; texto: string; custo: string } | null>(null)
  const [aba, setAba] = useState<'dados' | 'historico'>('dados')
  const carregar = useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.from('v_garantias').select('*').eq('id', id).single(),
      supabase.from('garantia_acionamentos').select('*').eq('garantia_id', id).order('data', { ascending: false }),
    ])
    setG(a.data as Garantia)
    setAcs((b.data as Acionamento[]) ?? [])
  }, [id])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function registrarAcionamento() {
    if (novoAc.descricao.trim().length < 3) return avisar('erro', 'Descreva o problema.')
    const { error } = await supabase.rpc('garantia_acionar', { p_id: id, p: { descricao: novoAc.descricao, km: novoAc.km || null } })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Garantia acionada.')
    setAcionar(false)
    setNovoAc({ descricao: '', km: '' })
    carregar()
  }
  async function salvarResultado() {
    if (!resultado) return
    const { error } = await supabase.rpc('garantia_resultado', { p_acionamento: resultado.ac.id, p_status: resultado.status, p_resultado: resultado.texto, p_custo: lerValor(resultado.custo) })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Resultado registrado.')
    setResultado(null)
    carregar()
  }
  async function encerrar(status: 'encerrada' | 'cancelada') {
    const r = await confirmar({ titulo: status === 'encerrada' ? 'Encerrar garantia' : 'Cancelar garantia', texto: 'A garantia sai da lista de ativas e para de gerar alertas.', botao: 'Confirmar', perigo: status === 'cancelada', motivo: 'obrigatorio' })
    if (!r.ok) return
    const { error } = await supabase.from('garantias').update({ status, observacoes: `${g?.observacoes ?? ''}\n${status === 'encerrada' ? 'Encerrada' : 'Cancelada'}: ${r.motivo}`.trim() }).eq('id', id)
    if (error) return avisar('erro', mensagemErro(error))
    carregar()
  }
  async function termo() {
    if (!g?.cliente_id) return
    const [{ data: cl }, { data: mo }] = await Promise.all([
      supabase.from('clientes').select('*').eq('id', g.cliente_id).single(),
      g.moto_id ? supabase.from('motos').select('*').eq('id', g.moto_id).single() : Promise.resolve({ data: null }),
    ])
    const base = { cliente: cl, moto: mo ?? { placa: '', marca: '', modelo: '', ano_modelo: null, ano_fabricacao: null, cor: '', renavam: '', chassi: '', km_atual: 0 } } as unknown as DadosContrato
    const vars = await variaveis({ ...base, numero: g.contrato_numero ?? '', modalidade: 'venda_parcelada', caucao: 0, valor_periodo: 0, periodicidade: 'mensal', num_periodos: 0, data_inicio: '', primeiro_vencimento: '', valor_residual: 0, km_semana_limite: null, multa_percentual: 0, juros_dia_percentual: 0, id: '' } as DadosContrato, {
      'garantia.cobertura': g.cobertura.length ? `Itens cobertos: ${g.cobertura.join(', ')}.` : '', 'garantia.descricao': g.descricao,
      'garantia.prazo': prazoTexto(g), 'garantia.data_inicio': data(g.data_inicio),
    })
    const { data: modelo, error } = await supabase.from('modelos_documento').select('titulo,conteudo').eq('tipo', 'termo_garantia').single()
    if (error) return avisar('erro', mensagemErro(error))
    const doc = await novoPdf()
    const y = await cabecalhoPdf(doc, modelo.titulo, cl?.nome)
    textoPdf(doc, preencher(modelo.conteudo, vars), y + 2)
    rodapePdf(doc, `${vars['empresa.razao_social']} · ${modelo.titulo}`)
    baixarPdf(doc, `termo-garantia-${placa(g.placa) || g.id.slice(0, 6)}`)
  }

  return (
    <Modal aberto onFechar={onFechar} titulo={g ? g.descricao : 'Garantia'} largura="lg"
      rodape={g && (
        <>
          {g.tipo === 'concedida' && <button type="button" className="botao-sec" onClick={() => termo().catch((e) => avisar('erro', mensagemErro(e)))}><Download size={16} /> Termo de garantia (PDF)</button>}
          {g.nf_arquivo_path && <button type="button" className="botao-sec" onClick={() => abrirDocumento(g.nf_arquivo_path!).catch((e) => avisar('erro', mensagemErro(e)))}>Nota fiscal</button>}
          {pode('garantias', 'editar') && !['encerrada', 'cancelada', 'vencida'].includes(g.situacao) && <button type="button" className="botao-ouro" onClick={() => setAcionar(true)}><ShieldAlert size={16} /> Acionar garantia</button>}
        </>
      )}>
      {!g ? <Carregando /> : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3"><SeloStatus mapa={SITUACAO_GARANTIA} valor={g.situacao} /><span className="text-[14px] text-cinza">{g.tipo === 'recebida' ? 'Recebida de fornecedor' : 'Concedida ao cliente'}</span></div>
          <Abas abas={[['dados', 'Dados'], ['historico', 'Histórico']]} ativa={aba} onChange={setAba} />
          {aba === 'dados' ? (
            <>
              <dl className="cartao px-5 py-2">
                {g.tipo === 'concedida' && <Linha k="Cliente" v={g.cliente_nome} />}
                {g.cobertura.length > 0 && <Linha k="Cobertura" v={g.cobertura.join(', ')} />}
                <Linha k="Moto" v={g.placa ? `${placa(g.placa)} · ${g.moto_modelo}` : ''} />
                {g.tipo === 'recebida' && <Linha k="Fornecedor" v={g.fornecedor} />}
                {g.nota_fiscal && <Linha k="Nota fiscal" v={g.nota_fiscal} />}
                <Linha k="Início" v={data(g.data_inicio)} />
                <Linha k="Prazo" v={prazoTexto(g)} />
                <Linha k="Vence" v={[g.vence_em ? `${data(g.vence_em)}${g.dias_restantes != null && g.dias_restantes >= 0 ? ` (${g.dias_restantes} dias)` : ''}` : null, g.km_limite ? `${g.km_limite.toLocaleString('pt-BR')} km${g.km_restantes != null ? ` (faltam ${g.km_restantes.toLocaleString('pt-BR')})` : ''}` : null].filter(Boolean).join(' · ')} />
                {g.os_numero && <Linha k="OS" v={g.os_numero} />}
                {g.contrato_numero && <Linha k="Contrato" v={g.contrato_numero} />}
                {g.valor != null && <Linha k="Valor" v={brl(g.valor)} />}
                <Linha k="Observações" v={g.observacoes} />
              </dl>
              <div>
                <p className="rotulo mb-2">Acionamentos</p>
                {acs.length === 0 ? <p className="text-[14px] text-cinza-2">Nenhum acionamento.</p> : (
                  <ul className="cartao divide-y divide-borda">
                    {acs.map((a) => (
                      <li key={a.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold">{data(a.data)} · {a.descricao}</p>
                          <p className="text-[12px] text-cinza-2">{a.km ? `${a.km.toLocaleString('pt-BR')} km · ` : ''}{a.resultado || 'Sem resultado ainda'}{a.custo != null ? ` · custo ${brl(a.custo)}` : ''}</p>
                        </div>
                        <SeloStatus mapa={STATUS_ACIONAMENTO} valor={a.status} />
                        {pode('garantias', 'editar') && ['em_analise', 'aprovado'].includes(a.status) && (
                          <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => setResultado({ ac: a, status: a.status === 'em_analise' ? 'aprovado' : 'resolvido', texto: a.resultado, custo: '' })}>Registrar resultado</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {pode('garantias', 'editar') && ['ativa', 'vencendo', 'vencida'].includes(g.situacao) && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="botao-sec" onClick={() => encerrar('encerrada')}>Encerrar</button>
                  {gerencia && <button type="button" className="botao-perigo" onClick={() => encerrar('cancelada')}>Cancelar garantia</button>}
                </div>
              )}
              {acionar && (
                <div className="cartao flex flex-col gap-3 border-ouro/40 p-4">
                  <p className="font-titulo font-bold">Acionar garantia</p>
                  <Campo rotulo="Problema">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={novoAc.descricao} onChange={(e) => setNovoAc({ ...novoAc, descricao: e.target.value })} />}</Campo>
                  <Campo rotulo="Km atual da moto">{(p) => <input {...p} inputMode="numeric" className="campo max-w-40" value={novoAc.km} onChange={(e) => setNovoAc({ ...novoAc, km: e.target.value.replace(/\D/g, '') })} />}</Campo>
                  <div className="flex gap-2"><button type="button" className="botao-sec" onClick={() => setAcionar(false)}>Cancelar</button><button type="button" className="botao-ouro" onClick={registrarAcionamento}>Registrar acionamento</button></div>
                </div>
              )}
              {resultado && (
                <div className="cartao flex flex-col gap-3 border-ouro/40 p-4">
                  <p className="font-titulo font-bold">Resultado do acionamento</p>
                  <Campo rotulo="Situação">{(p) => <select {...p} className="campo" value={resultado.status} onChange={(e) => setResultado({ ...resultado, status: e.target.value })}>{Object.entries(STATUS_ACIONAMENTO).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
                  <Campo rotulo="Resultado">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={resultado.texto} onChange={(e) => setResultado({ ...resultado, texto: e.target.value })} />}</Campo>
                  <Campo rotulo="Custo para a VIP LOC (R$, se houver)">{(p) => <input {...p} inputMode="decimal" className="campo max-w-40" value={resultado.custo} onChange={(e) => setResultado({ ...resultado, custo: e.target.value })} />}</Campo>
                  <div className="flex gap-2"><button type="button" className="botao-sec" onClick={() => setResultado(null)}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvarResultado}>Salvar</button></div>
                </div>
              )}
            </>
          ) : <Historico entidade="garantias" id={id} />}
        </div>
      )}
    </Modal>
  )
}
