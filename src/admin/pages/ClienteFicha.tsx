import { ArrowLeft, Ban, CheckCircle2, FileText, MessageCircleWarning, Pencil, Plus, Unlock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, cpf, data, dataHora, diasAte, lerValor, telefone } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { DOC_CLIENTE, MODALIDADE, STATUS_CLIENTE, STATUS_COBRANCA, STATUS_CONTRATO } from '../lib/tipos'
import { linkWhatsApp } from '../lib/whatsapp'
import { Abas, Campo, Carregando, Kpi, Linha, Modal, Selo, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'
import { Documentos } from '../ui/Documentos'
import { Historico } from '../ui/Historico'
import { WhatsIcone } from '../ui/icones'
import { ClienteForm, type Cliente } from './ClienteForm'

type Aba = 'dados' | 'contratos' | 'financeiro' | 'documentos' | 'ocorrencias' | 'historico'
type ContratoLinha = { id: string; numero: string; status: string; modalidade: string; valor_periodo: number; criado_em: string; moto: { placa: string; modelo: string } }
type CobLinha = { id: string; descricao: string; vencimento: string; valor: number; valor_pago: number; status: string; contrato: { numero: string } | null }
type Ocorrencia = { id: string; tipo: string; data: string; descricao: string; valor: number | null }

export default function ClienteFicha() {
  const { id = '' } = useParams()
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const ir = useNavigate()
  const [c, setC] = useState<Cliente | null>(null)
  const [aba, setAba] = useState<Aba>('dados')
  const [editar, setEditar] = useState(false)
  const [contratos, setContratos] = useState<ContratoLinha[]>([])
  const [cobs, setCobs] = useState<CobLinha[]>([])
  const [ocorr, setOcorr] = useState<Ocorrencia[]>([])
  const [novaOc, setNovaOc] = useState(false)
  const [oc, setOc] = useState({ tipo: 'multa', data: '', descricao: '', valor: '' })

  const carregar = useCallback(async () => {
    const { data: d, error } = await supabase.from('clientes').select('*').eq('id', id).single()
    if (error) return avisar('erro', mensagemErro(error))
    setC(d as Cliente)
    const [ct, cb, o] = await Promise.all([
      supabase.from('contratos').select('id,numero,status,modalidade,valor_periodo,criado_em,moto:motos(placa,modelo)').eq('cliente_id', id).is('excluido_em', null).order('criado_em', { ascending: false }),
      supabase.from('cobrancas').select('id,descricao,vencimento,valor,valor_pago,status,contrato:contratos(numero)').eq('cliente_id', id).neq('status', 'cancelada').order('vencimento', { ascending: false }).limit(300),
      supabase.from('cliente_ocorrencias').select('*').eq('cliente_id', id).order('data', { ascending: false }),
    ])
    setContratos((ct.data as unknown as ContratoLinha[]) ?? [])
    setCobs((cb.data as unknown as CobLinha[]) ?? [])
    setOcorr((o.data as Ocorrencia[]) ?? [])
  }, [id, avisar])
  useEffect(() => {
    carregar()
  }, [carregar])

  if (!c) return <Carregando />

  async function bloquear() {
    if (!c) return
    const bloq = c.status !== 'bloqueado'
    const r = await confirmar({
      titulo: bloq ? 'Bloquear cliente' : 'Desbloquear cliente',
      texto: bloq ? 'Cliente bloqueado não recebe novo contrato sem liberação da gerência.' : 'O cliente volta a poder receber contratos.',
      botao: bloq ? 'Bloquear' : 'Desbloquear', perigo: bloq, motivo: bloq ? 'obrigatorio' : undefined,
    })
    if (!r.ok) return
    const { error } = await supabase.from('clientes').update(bloq ? { status: 'bloqueado', motivo_bloqueio: r.motivo } : { status: 'ativo', motivo_bloqueio: '' }).eq('id', c.id)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', bloq ? 'Cliente bloqueado.' : 'Cliente desbloqueado.')
    carregar()
  }

  async function salvarOcorrencia() {
    if (oc.descricao.trim().length < 3) return avisar('erro', 'Descreva a ocorrência.')
    const { error } = await supabase.from('cliente_ocorrencias').insert({ cliente_id: id, tipo: oc.tipo, data: oc.data || undefined, descricao: oc.descricao, valor: lerValor(oc.valor) })
    if (error) return avisar('erro', mensagemErro(error))
    setNovaOc(false)
    setOc({ tipo: 'multa', data: '', descricao: '', valor: '' })
    carregar()
  }

  const pago = cobs.reduce((s, x) => s + Number(x.valor_pago), 0)
  const aberto = cobs.filter((x) => ['pendente', 'parcial', 'vencida'].includes(x.status)).reduce((s, x) => s + (x.valor - x.valor_pago), 0)
  const vencido = cobs.filter((x) => ['vencida', 'parcial'].includes(x.status) && diasAte(x.vencimento) < 0).reduce((s, x) => s + (x.valor - x.valor_pago), 0)
  const cnhDias = c.cnh_validade ? diasAte(c.cnh_validade) : null
  const faltando = [
    !c.data_nascimento && 'data de nascimento',
    !c.endereco && 'endereço',
    !(c.cnh_numero && c.cnh_categoria && c.cnh_validade) && 'CNH (número, categoria e validade)',
    !c.profissao && 'profissão / aplicativos',
    !c.referencia_nome && 'referência',
  ].filter(Boolean) as string[]

  async function finalizarCadastro() {
    if (!c) return
    const { error } = await supabase.from('clientes').update({ cadastro_pendente: false }).eq('id', c.id)
    if (error) return avisar('erro', mensagemErro(error))
    await supabase.from('leads').update({ status: 'em_contato' }).eq('cliente_id', c.id).eq('status', 'novo')
    avisar('ok', 'Cadastro marcado como finalizado.')
    carregar()
  }

  return (
    <>
      <Link to="/admin/clientes" className="mb-3 inline-flex min-h-10 items-center gap-1 text-[14px] text-cinza-2 hover:text-branco"><ArrowLeft size={16} /> Clientes</Link>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-titulo text-2xl font-extrabold">{c.nome}</h1>
            <SeloStatus mapa={STATUS_CLIENTE} valor={c.status} />
          </div>
          <p className="mt-1 text-[14px] text-cinza">{cpf(c.cpf)} · {telefone(c.telefone)}{c.email ? ` · ${c.email}` : ''}</p>
          {c.status === 'bloqueado' && c.motivo_bloqueio && <p className="mt-2 text-[13px] text-erro">Motivo do bloqueio: {c.motivo_bloqueio}</p>}
          {cnhDias != null && cnhDias <= 30 && <p className="mt-2 text-[13px] text-alerta">{cnhDias < 0 ? 'CNH vencida' : `CNH vence em ${cnhDias} dia(s)`} ({data(c.cnh_validade)})</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={linkWhatsApp(c.telefone, `Olá, ${c.nome.split(' ')[0]}! Aqui é da VIP LOC.`)} target="_blank" rel="noopener" className="botao-sec"><WhatsIcone /> WhatsApp</a>
          {pode('clientes', 'editar') && <button type="button" className="botao-sec" onClick={() => setEditar(true)}><Pencil size={16} /> Editar</button>}
          {gerencia && (
            <button type="button" className={c.status === 'bloqueado' ? 'botao-sec' : 'botao-perigo'} onClick={bloquear}>
              {c.status === 'bloqueado' ? <><Unlock size={16} /> Desbloquear</> : <><Ban size={16} /> Bloquear</>}
            </button>
          )}
          {pode('contratos', 'criar') && <button type="button" className="botao-ouro" onClick={() => ir(`/admin/contratos/novo?cliente=${c.id}`)}><Plus size={16} /> Novo contrato</button>}
        </div>
      </div>

      {c.cadastro_pendente && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-alerta/50 bg-alerta/10 p-4 sm:flex-row sm:items-center" role="alert">
          <MessageCircleWarning size={22} className="shrink-0 text-alerta" />
          <div className="min-w-0 flex-1 text-[14px]">
            <p className="font-semibold">Pré-cadastro feito pelo chat do site em {dataHora(c.criado_em)}. Entre em contato para finalizar o cadastro.</p>
            {faltando.length > 0 && <p className="mt-1 text-cinza">Falta: {faltando.join(', ')}; e os documentos (CNH, comprovante de residência e selfie).</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={linkWhatsApp(c.telefone, `Olá, ${c.nome.split(' ')[0]}! Aqui é da VIP LOC. Recebemos seu contato pelo nosso site e vamos finalizar o seu cadastro. Pode me enviar foto da sua CNH e um comprovante de residência?`)} target="_blank" rel="noopener" className="botao-sec"><WhatsIcone /> Chamar</a>
            {pode('clientes', 'editar') && <button type="button" className="botao-sec" onClick={() => setEditar(true)}><Pencil size={16} /> Completar dados</button>}
            {pode('clientes', 'editar') && <button type="button" className="botao-ouro" onClick={finalizarCadastro}><CheckCircle2 size={16} /> Cadastro finalizado</button>}
          </div>
        </div>
      )}

      <Abas
        abas={[['dados', 'Dados'], ['contratos', 'Contratos', contratos.length], ['financeiro', 'Financeiro'], ['documentos', 'Documentos'], ['ocorrencias', 'Ocorrências', ocorr.length], ['historico', 'Histórico']]}
        ativa={aba}
        onChange={setAba}
      />
      <div className="mt-5">
        {aba === 'dados' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <dl className="cartao px-5 py-2">
              <Linha k="Nome" v={c.nome} />
              <Linha k="CPF" v={cpf(c.cpf)} />
              <Linha k="RG" v={c.rg} />
              <Linha k="Nascimento" v={data(c.data_nascimento)} />
              <Linha k="Telefone" v={telefone(c.telefone)} />
              <Linha k="E-mail" v={c.email} />
              <Linha k="Endereço" v={[c.endereco, c.numero, c.complemento, c.bairro, `${c.cidade}/${c.uf}`, c.cep].filter(Boolean).join(', ')} />
            </dl>
            <dl className="cartao px-5 py-2">
              <Linha k="Profissão" v={c.profissao} />
              <Linha k="Aplicativos" v={c.aplicativos.join(', ')} />
              <Linha k="CNH" v={[c.cnh_numero, c.cnh_categoria && `categoria ${c.cnh_categoria}`].filter(Boolean).join(' · ')} />
              <Linha k="Validade da CNH" v={data(c.cnh_validade)} />
              <Linha k="Referência" v={[c.referencia_nome, telefone(c.referencia_telefone)].filter((x) => x && x !== '—').join(' · ')} />
              <Linha k="Consentimento LGPD" v={c.consentimento_lgpd_em ? dataHora(c.consentimento_lgpd_em) : 'Não registrado'} />
              <Linha k="Cliente desde" v={data(c.criado_em)} />
              <Linha k="Observações" v={c.observacoes} />
            </dl>
          </div>
        )}
        {aba === 'contratos' && (
          contratos.length === 0 ? <div className="cartao"><Vazio titulo="Nenhum contrato" /></div> : (
            <ul className="cartao divide-y divide-borda">
              {contratos.map((ct) => (
                <li key={ct.id}>
                  <Link to={`/admin/contratos/${ct.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-white/[0.02]">
                    <FileText size={17} className="text-ouro" />
                    <span className="font-semibold">{ct.numero}</span>
                    <span className="text-[14px] text-cinza">{ct.moto?.placa} · {MODALIDADE[ct.modalidade]} · {brl(ct.valor_periodo)}</span>
                    <span className="ml-auto"><SeloStatus mapa={STATUS_CONTRATO} valor={ct.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        )}
        {aba === 'financeiro' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Kpi rotulo="Total pago" valor={brl(pago)} />
              <Kpi rotulo="Em aberto" valor={brl(aberto)} />
              <Kpi rotulo="Vencido" valor={<span className={vencido > 0 ? 'text-erro' : ''}>{brl(vencido)}</span>} />
            </div>
            {cobs.length === 0 ? <div className="cartao"><Vazio titulo="Sem cobranças" /></div> : (
              <div className="cartao overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead><tr className="border-b border-borda text-[11px] tracking-wider text-cinza-2 uppercase"><th className="px-4 py-3">Vencimento</th><th className="px-4 py-3">Descrição</th><th className="px-4 py-3">Contrato</th><th className="px-4 py-3 text-right">Valor</th><th className="px-4 py-3 text-right">Pago</th><th className="px-4 py-3">Situação</th></tr></thead>
                  <tbody>
                    {cobs.map((x) => (
                      <tr key={x.id} className="border-b border-borda last:border-0">
                        <td className="px-4 py-2.5 whitespace-nowrap">{data(x.vencimento)}</td>
                        <td className="px-4 py-2.5">{x.descricao}</td>
                        <td className="px-4 py-2.5 text-cinza">{x.contrato?.numero ?? '—'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{brl(x.valor)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{brl(x.valor_pago)}</td>
                        <td className="px-4 py-2.5"><SeloStatus mapa={STATUS_COBRANCA} valor={x.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        {aba === 'documentos' && <Documentos tabela="cliente_documentos" chave="cliente_id" valor={id} pasta="clientes" tipos={DOC_CLIENTE} podeEditar={pode('clientes', 'editar')} />}
        {aba === 'ocorrencias' && (
          <div className="flex flex-col gap-3">
            {pode('clientes', 'editar') && <div><button type="button" className="botao-sec" onClick={() => setNovaOc(true)}><Plus size={16} /> Registrar ocorrência</button></div>}
            {ocorr.length === 0 ? <div className="cartao"><Vazio titulo="Nenhuma ocorrência" texto="Multas, avarias e atrasos registrados aparecem aqui." /></div> : (
              <ul className="cartao divide-y divide-borda">
                {ocorr.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <Selo tom={o.tipo === 'avaria' || o.tipo === 'multa' ? 'erro' : 'alerta'}>{o.tipo}</Selo>
                    <span className="min-w-0 flex-1 text-[14px]">{o.descricao}</span>
                    {o.valor != null && <span className="tabular-nums">{brl(o.valor)}</span>}
                    <span className="text-[13px] text-cinza-2">{data(o.data)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {aba === 'historico' && <div className="cartao p-5"><Historico entidade="clientes" id={id} /></div>}
      </div>

      {editar && <ClienteForm aberto cliente={c} onFechar={() => setEditar(false)} onSalvo={() => { setEditar(false); carregar() }} />}
      <Modal aberto={novaOc} onFechar={() => setNovaOc(false)} titulo="Registrar ocorrência" largura="sm"
        rodape={<><button type="button" className="botao-sec" onClick={() => setNovaOc(false)}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvarOcorrencia}>Salvar</button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Tipo">{(p) => <select {...p} className="campo" value={oc.tipo} onChange={(e) => setOc({ ...oc, tipo: e.target.value })}><option value="multa">Multa</option><option value="avaria">Avaria</option><option value="atraso">Atraso</option><option value="outro">Outro</option></select>}</Campo>
          <Campo rotulo="Data">{(p) => <input {...p} type="date" className="campo" value={oc.data} onChange={(e) => setOc({ ...oc, data: e.target.value })} />}</Campo>
          <Campo rotulo="Descrição" className="sm:col-span-2">{(p) => <textarea {...p} rows={3} className="campo resize-none" value={oc.descricao} onChange={(e) => setOc({ ...oc, descricao: e.target.value })} />}</Campo>
          <Campo rotulo="Valor (opcional)">{(p) => <input {...p} inputMode="decimal" className="campo" placeholder="0,00" value={oc.valor} onChange={(e) => setOc({ ...oc, valor: e.target.value })} />}</Campo>
        </div>
      </Modal>
    </>
  )
}
