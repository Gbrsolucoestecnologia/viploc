import { ArrowLeft, ArrowRight, Check, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { urlPublica } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, diaSemana, hojeISO, lerValor, placa } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { MODALIDADE, PERIODICIDADE, STATUS_CLIENTE } from '../lib/tipos'
import { configuracoes } from '../lib/whatsapp'
import { Cabecalho, Campo, Carregando, SeloStatus, useAviso, Vazio } from '../ui/base'

type Cli = { id: string; nome: string; cpf_mascarado: string; status: string; cnh_categoria: string; cnh_validade: string | null }
type Mt = { id: string; placa: string; marca: string; modelo: string; ano_modelo: number | null; cor: string; fotos: string[]; finalidade: string; valor_semanal_site: number | null; preco_venda: number | null }
type Parcela = { seq: number; tipo: string; descricao: string; vencimento: string; valor: number }

const PASSOS = ['Cliente', 'Moto', 'Modalidade', 'Condições', 'Cronograma']

export default function ContratoNovo() {
  const { gerencia } = useAuth()
  const avisar = useAviso()
  const ir = useNavigate()
  const [params] = useSearchParams()
  const [passo, setPasso] = useState(0)
  const [busca, setBusca] = useState('')
  const [clientes, setClientes] = useState<Cli[]>([])
  const [cli, setCli] = useState<Cli | null>(null)
  const [justificativa, setJustificativa] = useState('')
  const [motos, setMotos] = useState<Mt[] | null>(null)
  const [moto, setMoto] = useState<Mt | null>(null)
  const [modalidade, setModalidade] = useState('locacao_compra')
  const hoje = hojeISO()
  const [cond, setCond] = useState({
    caucao: '', valor_periodo: '', periodicidade: 'semanal', num_periodos: '208', data_inicio: hoje, primeiro_vencimento: hoje,
    valor_residual: '', km_semana_limite: '', multa_percentual: '', juros_dia_percentual: '', observacoes: '',
  })
  const [cronograma, setCronograma] = useState<Parcela[] | null>(null)
  const [salvando, setSalvando] = useState(false)

  // Cliente vindo da ficha (?cliente=id) e padrões das Configurações.
  useEffect(() => {
    const id = params.get('cliente')
    if (id) supabase.from('clientes').select('id,nome,cpf_mascarado,status,cnh_categoria,cnh_validade').eq('id', id).single().then(({ data: d }) => d && setCli(d as Cli))
    configuracoes().then((c) => {
      const f = (c?.financeiro ?? {}) as Record<string, number>
      setCond((x) => ({
        ...x,
        caucao: x.caucao || (f.caucao_padrao ? String(f.caucao_padrao).replace('.', ',') : ''),
        multa_percentual: String(f.multa_percentual ?? 0).replace('.', ','),
        juros_dia_percentual: String(f.juros_dia_percentual ?? 0).replace('.', ','),
      }))
    })
  }, [params])

  useEffect(() => {
    const t = setTimeout(async () => {
      let q = supabase.from('clientes').select('id,nome,cpf_mascarado,status,cnh_categoria,cnh_validade').is('excluido_em', null).order('nome').limit(20)
      const b = busca.replace(/[,()%*]/g, ' ').trim()
      if (b) {
        const d = b.replace(/\D/g, '')
        q = q.or([`nome.ilike.%${b}%`, d.length >= 3 ? `cpf.like.%${d}%` : '', d.length >= 3 ? `telefone.like.%${d}%` : ''].filter(Boolean).join(','))
      }
      const { data: r } = await q
      setClientes((r as Cli[]) ?? [])
    }, 250)
    return () => clearTimeout(t)
  }, [busca])

  useEffect(() => {
    if (passo === 1 && motos == null)
      supabase.from('motos').select('id,placa,marca,modelo,ano_modelo,cor,fotos,finalidade,valor_semanal_site,preco_venda').eq('status', 'disponivel').is('excluido_em', null).order('modelo')
        .then(({ data: r }) => setMotos((r as Mt[]) ?? []))
  }, [passo, motos])

  const bloqueado = cli && ['bloqueado', 'inadimplente'].includes(cli.status)
  const set = (k: keyof typeof cond, v: string) => setCond((x) => ({ ...x, [k]: v }))

  function validar(): string | null {
    if (passo === 0) {
      if (!cli) return 'Escolha o cliente.'
      if (bloqueado && !gerencia) return 'Cliente bloqueado ou inadimplente: só um gerente pode liberar.'
      if (bloqueado && justificativa.trim().length < 5) return 'Escreva a justificativa da liberação.'
      if (!/A/.test(cli.cnh_categoria)) return 'O cliente precisa ter CNH categoria A cadastrada. Atualize a ficha dele.'
      if (cli.cnh_validade && cli.cnh_validade < hoje) return 'A CNH do cliente está vencida.'
    }
    if (passo === 1 && !moto) return 'Escolha uma moto disponível.'
    if (passo === 3) {
      if (!lerValor(cond.valor_periodo)) return 'Informe o valor por período.'
      const n = Number(cond.num_periodos)
      if (!n || n < 1 || n > 600) return 'Número de períodos entre 1 e 600.'
      if (cond.primeiro_vencimento < cond.data_inicio) return 'O primeiro vencimento não pode ser antes do início.'
    }
    return null
  }

  async function avancar() {
    const e = validar()
    if (e) return avisar('erro', e)
    if (passo === 2 && moto) {
      if (!cond.valor_periodo && moto.valor_semanal_site) set('valor_periodo', String(moto.valor_semanal_site).replace('.', ','))
      if (modalidade === 'locacao_mensal') setCond((x) => ({ ...x, periodicidade: 'mensal', num_periodos: x.num_periodos === '208' ? '12' : x.num_periodos, primeiro_vencimento: x.data_inicio }))
    }
    if (passo === 3) {
      const { data: r, error } = await supabase.rpc('cronograma_preview', {
        p_modalidade: modalidade, p_caucao: lerValor(cond.caucao) ?? 0, p_valor_periodo: lerValor(cond.valor_periodo), p_periodicidade: cond.periodicidade,
        p_num_periodos: Number(cond.num_periodos), p_data_inicio: cond.data_inicio, p_primeiro_vencimento: cond.primeiro_vencimento,
      })
      if (error) return avisar('erro', mensagemErro(error))
      setCronograma(r as Parcela[])
    }
    setPasso((p) => p + 1)
  }

  async function criar(enviar: boolean) {
    if (!cli || !moto) return
    setSalvando(true)
    const { data: id, error } = await supabase.rpc('contrato_criar', {
      p: {
        cliente_id: cli.id, moto_id: moto.id, modalidade, caucao: lerValor(cond.caucao) ?? 0, valor_periodo: lerValor(cond.valor_periodo),
        periodicidade: cond.periodicidade, num_periodos: Number(cond.num_periodos), data_inicio: cond.data_inicio, primeiro_vencimento: cond.primeiro_vencimento,
        valor_residual: modalidade === 'locacao_compra' ? lerValor(cond.valor_residual) ?? 0 : 0, km_semana_limite: cond.km_semana_limite,
        multa_percentual: lerValor(cond.multa_percentual) ?? 0, juros_dia_percentual: lerValor(cond.juros_dia_percentual) ?? 0, observacoes: cond.observacoes,
        cliente_liberado_justificativa: justificativa,
      },
    })
    if (error) {
      setSalvando(false)
      return avisar('erro', mensagemErro(error))
    }
    if (enviar) {
      const r = await supabase.rpc('contrato_mudar_status', { p_id: id, p_acao: 'enviar_aprovacao' })
      if (r.error) avisar('erro', mensagemErro(r.error))
    }
    avisar('ok', enviar ? 'Contrato criado e enviado para aprovação.' : 'Rascunho criado.')
    ir(`/admin/contratos/${id}`)
  }

  const total = cronograma?.reduce((s, p) => s + Number(p.valor), 0) ?? 0

  return (
    <>
      <Link to="/admin/contratos" className="mb-3 inline-flex min-h-10 items-center gap-1 text-[14px] text-cinza-2 hover:text-branco"><ArrowLeft size={16} /> Contratos</Link>
      <Cabecalho titulo="Novo contrato" sub="Escolha cliente e moto, defina as condições e confira o cronograma." />
      <ol className="mb-6 grid grid-cols-5 gap-2" aria-label={`Passo ${passo + 1} de 5`}>
        {PASSOS.map((p, i) => (
          <li key={p} className="flex flex-col gap-1.5">
            <span className={`h-1.5 rounded-full ${i <= passo ? 'ouro-metal' : 'bg-borda-2'}`} />
            <span className={`hidden text-[12px] font-semibold sm:block ${i === passo ? 'text-branco' : 'text-cinza-2'}`}>{i + 1}. {p}</span>
          </li>
        ))}
      </ol>

      <div className="cartao p-5 sm:p-6">
        {passo === 0 && (
          <div className="flex flex-col gap-4">
            <label className="relative">
              <span className="sr-only">Buscar cliente</span>
              <Search size={17} className="absolute top-1/2 left-3 -translate-y-1/2 text-cinza-2" />
              <input className="campo pl-10" placeholder="Nome, CPF ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
            {cli && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-ouro/40 bg-ouro/5 p-3">
                <Check size={18} className="text-ouro" />
                <span className="font-semibold">{cli.nome}</span>
                <span className="text-[13px] text-cinza">{cli.cpf_mascarado}</span>
                <SeloStatus mapa={STATUS_CLIENTE} valor={cli.status} />
              </div>
            )}
            {bloqueado && (
              <div className="rounded-xl border border-erro/40 bg-erro/10 p-4 text-[14px]">
                <p className="font-semibold text-erro">Cliente {cli!.status === 'bloqueado' ? 'bloqueado' : 'inadimplente'}.</p>
                {gerencia ? (
                  <Campo rotulo="Justificativa da liberação (fica registrada)" className="mt-3">
                    {(p) => <textarea {...p} rows={2} className="campo resize-none" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} />}
                  </Campo>
                ) : <p className="mt-1 text-cinza">Só um gerente ou administrador pode liberar um novo contrato para este cliente.</p>}
              </div>
            )}
            <ul className="divide-y divide-borda rounded-xl border border-borda">
              {clientes.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setCli(c)} className={`flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03] ${cli?.id === c.id ? 'bg-ouro/5' : ''}`}>
                    <span className="font-semibold">{c.nome}</span>
                    <span className="text-[13px] text-cinza">{c.cpf_mascarado}</span>
                    <span className="ml-auto"><SeloStatus mapa={STATUS_CLIENTE} valor={c.status} /></span>
                  </button>
                </li>
              ))}
              {clientes.length === 0 && <li className="px-4 py-6 text-center text-[14px] text-cinza-2">Nenhum cliente. <Link to="/admin/clientes?novo=1" className="text-ouro underline">Cadastrar novo</Link></li>}
            </ul>
          </div>
        )}

        {passo === 1 && (motos == null ? <Carregando /> : motos.length === 0 ? <Vazio titulo="Nenhuma moto disponível" texto="Só motos com status Disponível podem entrar em um contrato." /> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {motos.map((m) => (
              <button key={m.id} type="button" onClick={() => setMoto(m)} aria-pressed={moto?.id === m.id} className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${moto?.id === m.id ? 'border-ouro bg-ouro/5' : 'border-borda-2 hover:border-ouro/50'}`}>
                <span className="size-16 shrink-0 overflow-hidden rounded-lg bg-painel-2">{m.fotos[0] && <img src={urlPublica(m.fotos[0])} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0">
                  <span className="block font-titulo font-bold tracking-wide">{placa(m.placa)}</span>
                  <span className="block truncate text-[13px] text-cinza">{m.marca} {m.modelo} {m.ano_modelo ?? ''} · {m.cor}</span>
                </span>
              </button>
            ))}
          </div>
        ))}

        {passo === 2 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(MODALIDADE).map(([k, v]) => (
              <button key={k} type="button" aria-pressed={modalidade === k} onClick={() => setModalidade(k)} className={`flex min-h-20 flex-col justify-center gap-1 rounded-xl border p-4 text-left ${modalidade === k ? 'border-ouro bg-ouro/5' : 'border-borda-2 hover:border-ouro/50'}`}>
                <span className="font-titulo font-bold">{v}</span>
                <span className="text-[13px] text-cinza">
                  {k === 'locacao_semanal' && 'Pagamento por semana, sem compra no final.'}
                  {k === 'locacao_mensal' && 'Pagamento por mês, sem compra no final.'}
                  {k === 'locacao_compra' && 'Paga por semana, acumula crédito e quita com o residual.'}
                  {k === 'venda_parcelada' && 'Entrada + parcelas; a moto é do cliente ao quitar.'}
                </span>
              </button>
            ))}
          </div>
        )}

        {passo === 3 && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo rotulo={modalidade === 'venda_parcelada' ? 'Entrada (R$)' : 'Caução (R$)'}>{(p) => <input {...p} inputMode="decimal" className="campo" placeholder="0,00" value={cond.caucao} onChange={(e) => set('caucao', e.target.value)} />}</Campo>
            <Campo rotulo="Valor por período (R$)" obrigatorio>{(p) => <input {...p} inputMode="decimal" className="campo" placeholder="0,00" value={cond.valor_periodo} onChange={(e) => set('valor_periodo', e.target.value)} />}</Campo>
            <Campo rotulo="Periodicidade">{(p) => <select {...p} className="campo" value={cond.periodicidade} onChange={(e) => set('periodicidade', e.target.value)}>{Object.entries(PERIODICIDADE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
            <Campo rotulo="Duração (nº de períodos)" obrigatorio>{(p) => <input {...p} inputMode="numeric" className="campo" value={cond.num_periodos} onChange={(e) => set('num_periodos', e.target.value.replace(/\D/g, ''))} />}</Campo>
            <Campo rotulo="Data de início">{(p) => <input {...p} type="date" className="campo" value={cond.data_inicio} onChange={(e) => { const v = e.target.value; setCond((x) => ({ ...x, data_inicio: v, primeiro_vencimento: x.primeiro_vencimento === x.data_inicio || x.primeiro_vencimento < v ? v : x.primeiro_vencimento })) }} />}</Campo>
            <Campo rotulo="1º vencimento" ajuda={`${cond.primeiro_vencimento === cond.data_inicio ? 'Paga no dia da retirada, junto com a caução. ' : ''}Cai ${/sábado|domingo/.test(diaSemana(cond.primeiro_vencimento)) ? 'num' : 'numa'} ${diaSemana(cond.primeiro_vencimento)}. As próximas seguem a periodicidade.`}>{(p) => <input {...p} type="date" className="campo" value={cond.primeiro_vencimento} onChange={(e) => set('primeiro_vencimento', e.target.value)} />}</Campo>
            {modalidade === 'locacao_compra' && <Campo rotulo="Valor residual para compra (R$)">{(p) => <input {...p} inputMode="decimal" className="campo" placeholder="0,00" value={cond.valor_residual} onChange={(e) => set('valor_residual', e.target.value)} />}</Campo>}
            <Campo rotulo="Km por semana (opcional)">{(p) => <input {...p} inputMode="numeric" className="campo" value={cond.km_semana_limite} onChange={(e) => set('km_semana_limite', e.target.value.replace(/\D/g, ''))} />}</Campo>
            <Campo rotulo="Multa por atraso (%)" ajuda="Padrão das Configurações.">{(p) => <input {...p} inputMode="decimal" className="campo" value={cond.multa_percentual} onChange={(e) => set('multa_percentual', e.target.value)} />}</Campo>
            <Campo rotulo="Juros ao dia (%)">{(p) => <input {...p} inputMode="decimal" className="campo" value={cond.juros_dia_percentual} onChange={(e) => set('juros_dia_percentual', e.target.value)} />}</Campo>
            <Campo rotulo="Observações" className="sm:col-span-3">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={cond.observacoes} onChange={(e) => set('observacoes', e.target.value)} />}</Campo>
          </div>
        )}

        {passo === 4 && cronograma && (
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 text-[14px] sm:grid-cols-3">
              <p><span className="text-cinza-2">Cliente</span><br /><strong>{cli?.nome}</strong></p>
              <p><span className="text-cinza-2">Moto</span><br /><strong>{moto && `${placa(moto.placa)} · ${moto.modelo}`}</strong></p>
              <p><span className="text-cinza-2">Modalidade</span><br /><strong>{MODALIDADE[modalidade]}</strong></p>
              <p><span className="text-cinza-2">Cobranças</span><br /><strong>{cronograma.length}</strong></p>
              <p><span className="text-cinza-2">Total previsto</span><br /><strong>{brl(total)}{modalidade === 'locacao_compra' && lerValor(cond.valor_residual) ? ` + residual ${brl(lerValor(cond.valor_residual))}` : ''}</strong></p>
              <p><span className="text-cinza-2">Última parcela</span><br /><strong>{data(cronograma[cronograma.length - 1]?.vencimento)}</strong></p>
            </div>
            <div className="max-h-[360px] overflow-y-auto rounded-xl border border-borda">
              <table className="w-full text-left text-[14px]">
                <thead className="sticky top-0 bg-painel"><tr className="border-b border-borda text-[11px] tracking-wider text-cinza-2 uppercase"><th className="px-4 py-2.5">Vencimento</th><th className="px-4 py-2.5">Descrição</th><th className="px-4 py-2.5 text-right">Valor</th></tr></thead>
                <tbody>
                  {cronograma.map((p) => (
                    <tr key={p.seq} className="border-b border-borda last:border-0">
                      <td className="px-4 py-2">{data(p.vencimento)}</td>
                      <td className="px-4 py-2">{p.descricao}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{brl(p.valor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[13px] text-cinza-2">As cobranças são geradas quando o contrato é ativado (moto entregue).</p>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap justify-between gap-2">
        <button type="button" className="botao-sec" disabled={passo === 0} onClick={() => setPasso((p) => p - 1)}><ArrowLeft size={16} /> Voltar</button>
        {passo < 4 ? (
          <button type="button" className="botao-ouro" onClick={avancar}>Continuar <ArrowRight size={16} /></button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="botao-sec" disabled={salvando} onClick={() => criar(false)}>Salvar rascunho</button>
            <button type="button" className="botao-ouro" disabled={salvando} onClick={() => criar(true)}>Criar e enviar para aprovação</button>
          </div>
        )}
      </div>
    </>
  )
}
