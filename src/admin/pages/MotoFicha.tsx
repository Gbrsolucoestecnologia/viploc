import { Archive, ArrowLeft, Pencil, Printer, QrCode } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { urlPublica } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, placa } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { DOC_MOTO, FINALIDADE, MODALIDADE, STATUS_CONTRATO, STATUS_MOTO } from '../lib/tipos'
import { Abas, Carregando, Kpi, Linha, Modal, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'
import { Documentos } from '../ui/Documentos'
import { Historico } from '../ui/Historico'
import { MotoForm, type Moto } from './MotoForm'
import { MotoManutencao, MotoMultas } from './MotoManutencao'
import { Localizacao } from './Rastreio'

type Aba = 'dados' | 'contratos' | 'documentos' | 'rentabilidade' | 'manutencao' | 'multas' | 'historico'

export default function MotoFicha() {
  const { id = '' } = useParams()
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const ir = useNavigate()
  const [m, setM] = useState<Moto | null>(null)
  const [aba, setAba] = useState<Aba>('dados')
  const [editar, setEditar] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const [foto, setFoto] = useState(0)
  const [contratos, setContratos] = useState<{ id: string; numero: string; status: string; modalidade: string; cliente: { nome: string } | null; criado_em: string }[]>([])
  const [rent, setRent] = useState<{ receita: number; custos: number; custosAbertos: number; contas: { descricao: string; valor: number; status: string; vencimento: string }[] } | null>(null)

  const carregar = useCallback(async () => {
    const { data: d, error } = await supabase.from('motos').select('*').eq('id', id).single()
    if (error) return avisar('erro', mensagemErro(error))
    setM(d as Moto)
    if (pode('contratos')) {
      const { data: c } = await supabase.from('contratos').select('id,numero,status,modalidade,criado_em,cliente:clientes(nome)').eq('moto_id', id).is('excluido_em', null).order('criado_em', { ascending: false })
      setContratos((c as unknown as typeof contratos) ?? [])
    }
    if (pode('financeiro')) {
      const [{ data: pg }, { data: cp }] = await Promise.all([
        supabase.from('pagamentos').select('valor,contrato:contratos!inner(moto_id)').eq('status', 'confirmado').eq('contrato.moto_id', id),
        supabase.from('contas_pagar').select('descricao,valor,pago_valor,status,vencimento').eq('moto_id', id).neq('status', 'cancelada').order('vencimento', { ascending: false }),
      ])
      setRent({
        receita: (pg ?? []).reduce((s, x) => s + Number(x.valor), 0),
        custos: (cp ?? []).filter((x) => x.status === 'paga').reduce((s, x) => s + Number(x.pago_valor ?? x.valor), 0),
        custosAbertos: (cp ?? []).filter((x) => x.status === 'aberta').reduce((s, x) => s + Number(x.valor), 0),
        contas: (cp ?? []) as never,
      })
    }
  }, [id, pode, avisar])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function gerarQr() {
    const QRCode = (await import('qrcode')).default
    setQr(await QRCode.toDataURL(`${location.origin}${import.meta.env.BASE_URL}admin/frota/${id}`, { width: 512, margin: 1, color: { dark: '#000000', light: '#ffffff' } }))
  }

  async function arquivar() {
    if (!m) return
    if (['alugada', 'reservada'].includes(m.status)) return avisar('erro', 'Moto em contrato não pode ser arquivada.')
    const r = await confirmar({ titulo: 'Arquivar moto', texto: `Arquivar ${placa(m.placa)}? Ela sai da frota e da vitrine, mas o histórico continua guardado.`, botao: 'Arquivar', perigo: true, motivo: 'obrigatorio' })
    if (!r.ok) return
    const { error } = await supabase.from('motos').update({ excluido_em: new Date().toISOString(), exibir_no_site: false, observacoes: `${m.observacoes}\nArquivada: ${r.motivo}`.trim() }).eq('id', m.id)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Moto arquivada.')
    ir('/admin/frota')
  }

  if (!m) return <Carregando />
  const lucro = rent ? rent.receita - rent.custos : 0
  const roi = rent && m.valor_aquisicao ? (lucro / m.valor_aquisicao) * 100 : null

  return (
    <>
      <Link to="/admin/frota" className="mb-3 inline-flex min-h-10 items-center gap-1 text-[14px] text-cinza-2 hover:text-branco"><ArrowLeft size={16} /> Frota</Link>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="size-20 shrink-0 overflow-hidden rounded-2xl border border-borda-2 bg-painel-2">
            {m.fotos[0] && <img src={urlPublica(m.fotos[0])} alt="" className="h-full w-full object-cover" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-titulo text-2xl font-extrabold tracking-wide">{placa(m.placa)}</h1>
              <SeloStatus mapa={STATUS_MOTO} valor={m.status} />
            </div>
            <p className="mt-1 text-[14px] text-cinza">{m.marca} {m.modelo} {m.ano_fabricacao ?? ''}/{m.ano_modelo ?? ''} · {m.cor} · {m.km_atual.toLocaleString('pt-BR')} km</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="botao-sec" onClick={gerarQr}><QrCode size={16} /> QR Code</button>
          {pode('frota', 'editar') && <button type="button" className="botao-sec" onClick={() => setEditar(true)}><Pencil size={16} /> Editar</button>}
          {gerencia && <button type="button" className="botao-perigo" onClick={arquivar}><Archive size={16} /> Arquivar</button>}
        </div>
      </div>

      <Abas
        abas={[['dados', 'Dados'], ...(pode('contratos') ? [['contratos', 'Contratos', contratos.length] as ['contratos', string, number]] : []), ['documentos', 'Documentos'],
          ...(pode('financeiro') ? [['rentabilidade', 'Rentabilidade'] as ['rentabilidade', string]] : []), ['manutencao', 'Revisões/OS'], ['multas', 'Multas e sinistros'], ['historico', 'Histórico']]}
        ativa={aba}
        onChange={setAba}
      />
      <div className="mt-5">
        {aba === 'dados' && (
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
            <div className="flex flex-col gap-3">
              <div className="cartao aspect-[4/3] overflow-hidden">
                {m.fotos.length ? <img src={urlPublica(m.fotos[foto] ?? m.fotos[0])} alt={`${m.modelo} ${m.cor}`} className="h-full w-full object-cover" /> : <Vazio titulo="Sem fotos" />}
              </div>
              {m.fotos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto">
                  {m.fotos.map((f, i) => (
                    <button key={f} type="button" onClick={() => setFoto(i)} aria-label={`Ver foto ${i + 1}`} className={`size-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === foto ? 'border-ouro' : 'border-transparent'}`}>
                      <img src={urlPublica(f)} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <dl className="cartao px-5 py-2">
              <Linha k="Marca / modelo" v={`${m.marca} ${m.modelo}`} />
              <Linha k="Ano" v={`${m.ano_fabricacao ?? '—'} / ${m.ano_modelo ?? '—'}`} />
              <Linha k="Cor" v={m.cor} />
              <Linha k="Cilindrada" v={m.cilindrada ? `${m.cilindrada} cc` : ''} />
              <Linha k="RENAVAM" v={m.renavam} />
              <Linha k="Chassi" v={m.chassi} />
              <Linha k="Nº do motor" v={m.numero_motor} />
              <Linha k="Finalidade" v={FINALIDADE[m.finalidade]} />
              <Linha k="Rastreador" v={m.rastreador_id} />
              <Linha k="Aquisição" v={[brl(m.valor_aquisicao), data(m.data_aquisicao), m.fornecedor].filter((x) => x && x !== '—').join(' · ')} />
              <Linha k="Referência (FIPE)" v={brl(m.valor_referencia)} />
              <Linha k="Vitrine do site" v={m.exibir_no_site ? `Sim · ${m.finalidade === 'venda' ? brl(m.preco_venda) : `${brl(m.valor_semanal_site)}/semana`}` : 'Não'} />
            </dl>
            <Localizacao moto={m} />
          </div>
        )}
        {aba === 'contratos' && (contratos.length === 0 ? <div className="cartao"><Vazio titulo="Esta moto ainda não teve contratos" /></div> : (
          <ul className="cartao divide-y divide-borda">
            {contratos.map((c) => (
              <li key={c.id}>
                <Link to={`/admin/contratos/${c.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-white/[0.02]">
                  <span className="font-semibold">{c.numero}</span>
                  <span className="text-[14px] text-cinza">{c.cliente?.nome} · {MODALIDADE[c.modalidade]}</span>
                  <span className="ml-auto"><SeloStatus mapa={STATUS_CONTRATO} valor={c.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
        {aba === 'documentos' && <Documentos tabela="moto_documentos" chave="moto_id" valor={id} pasta="motos" tipos={DOC_MOTO} podeEditar={pode('frota', 'editar')} />}
        {aba === 'rentabilidade' && rent && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi rotulo="Receita gerada" valor={brl(rent.receita)} />
              <Kpi rotulo="Custos pagos" valor={brl(rent.custos)} detalhe={rent.custosAbertos ? `+ ${brl(rent.custosAbertos)} em aberto` : undefined} />
              <Kpi rotulo="Lucro" valor={<span className={lucro < 0 ? 'text-erro' : 'text-ok'}>{brl(lucro)}</span>} destaque />
              <Kpi rotulo="Retorno sobre a compra" valor={roi == null ? '—' : `${roi.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} detalhe={m.valor_aquisicao ? `compra: ${brl(m.valor_aquisicao)}` : 'informe o valor de aquisição'} />
            </div>
            <div className="cartao">
              <p className="border-b border-borda px-5 py-3 font-titulo font-bold">Custos lançados para esta moto</p>
              {rent.contas.length === 0 ? <Vazio titulo="Nenhum custo" texto="Em Financeiro → Contas a pagar, vincule IPVA, seguro, peças etc. a esta moto." /> : (
                <ul className="divide-y divide-borda">
                  {rent.contas.map((c, i) => (
                    <li key={i} className="flex items-center gap-3 px-5 py-3 text-[14px]">
                      <span className="min-w-0 flex-1 truncate">{c.descricao}</span>
                      <span className="text-cinza-2">{data(c.vencimento)}</span>
                      <span className="tabular-nums">{brl(c.valor)}</span>
                      <span className={c.status === 'paga' ? 'text-ok' : 'text-alerta'}>{c.status === 'paga' ? 'paga' : 'em aberto'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
        {aba === 'manutencao' && <MotoManutencao moto={m} onMudou={carregar} />}
        {aba === 'multas' && <MotoMultas moto={m} />}
        {aba === 'historico' && <div className="cartao p-5"><Historico entidade="motos" id={id} /></div>}
      </div>

      {editar && <MotoForm moto={m} onFechar={() => setEditar(false)} onSalvo={() => { setEditar(false); carregar() }} />}
      <Modal aberto={!!qr} onFechar={() => setQr(null)} titulo="QR Code da moto" largura="sm"
        rodape={<button type="button" className="botao-ouro" onClick={() => window.print()}><Printer size={16} /> Imprimir</button>}>
        <div className="flex flex-col items-center gap-3 bg-white p-6 text-center text-black" id="etiqueta-qr">
          {qr && <img src={qr} alt={`QR Code da moto ${m.placa}`} className="w-56" />}
          <p className="font-titulo text-2xl font-extrabold tracking-widest">{placa(m.placa)}</p>
          <p className="text-[12px]">VIP LOC · {m.marca} {m.modelo}</p>
        </div>
        <p className="mt-3 text-center text-[12px] text-cinza-2">Ao escanear, abre a ficha da moto (só para quem está logado no painel).</p>
      </Modal>
    </>
  )
}
