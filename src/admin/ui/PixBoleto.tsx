import { Copy, ExternalLink, QrCode, Send, XCircle } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, data, dataHora, primeiroNome } from '../lib/formato'
import { integracao, type CobrancaGateway } from '../lib/integracoes'
import { supabase } from '../lib/supabase'
import { linkWhatsApp } from '../lib/whatsapp'
import { Carregando, Modal, Selo, useAviso } from './base'
import { WhatsIcone } from './icones'

type Msg = { id: string; tipo: string; modelo: string; status: string; erro: string; automatica: boolean; criado_em: string }
const STATUS_MSG: Record<string, [string, 'ok' | 'info' | 'alerta' | 'erro']> = {
  enviando: ['Enviando', 'alerta'], enviada: ['Enviada', 'info'], entregue: ['Entregue', 'ok'], lida: ['Lida', 'ok'], erro: ['Erro', 'erro'],
}

// Pix com QR Code, copia e cola e boleto de uma cobrança (gateway), com envio ao cliente.
export function PixBoleto({ cobranca, cliente, onFechar }: {
  cobranca: { id: string; descricao: string; valor: number; valor_pago: number; vencimento: string }
  cliente: { nome: string; telefone: string }
  onFechar: () => void
}) {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [g, setG] = useState<CobrancaGateway | null>(null)
  const [erro, setErro] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [enviando, setEnviando] = useState(false)

  const carregarMsgs = useCallback(async () => {
    const { data: d } = await supabase.from('whatsapp_mensagens').select('*').eq('cobranca_id', cobranca.id).order('criado_em', { ascending: false }).limit(10)
    setMsgs((d as Msg[]) ?? [])
  }, [cobranca.id])
  useEffect(() => {
    integracao<CobrancaGateway>('pagamentos/gerar', { cobranca_id: cobranca.id }).then(setG).catch((e) => setErro(mensagemErro(e)))
    carregarMsgs()
  }, [cobranca.id, carregarMsgs])

  const copiar = async (t: string, o: string) => {
    try {
      await navigator.clipboard.writeText(t)
      avisar('ok', `${o} copiado.`)
    } catch {
      avisar('erro', 'Não foi possível copiar. Selecione o texto e copie.')
    }
  }
  const mensagem = () => `Olá, ${primeiroNome(cliente.nome)}! Segue o pagamento da ${cobranca.descricao} (${brl(cobranca.valor - cobranca.valor_pago)}, vencimento ${data(cobranca.vencimento)}).\n\n${g?.link_pagamento ? `Pagar com Pix ou boleto: ${g.link_pagamento}\n\n` : ''}${g?.pix_copia_cola ? `Pix copia e cola:\n${g.pix_copia_cola}` : ''}`
  async function enviarApi() {
    setEnviando(true)
    try {
      await integracao('whatsapp/enviar', { cobranca_id: cobranca.id })
      avisar('ok', 'Mensagem enviada pelo WhatsApp oficial.')
      carregarMsgs()
    } catch (e) {
      avisar('erro', mensagemErro(e))
      carregarMsgs()
    } finally {
      setEnviando(false)
    }
  }
  async function cancelar() {
    try {
      await integracao('pagamentos/cancelar', { cobranca_id: cobranca.id })
      avisar('ok', 'Pix/boleto cancelado no gateway.')
      onFechar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    }
  }

  return (
    <Modal aberto onFechar={onFechar} titulo={`Pix e boleto · ${cobranca.descricao}`} largura="lg"
      rodape={<>
        {g && pode('financeiro', 'editar') && <button type="button" className="botao-perigo" onClick={cancelar}><XCircle size={16} /> Cancelar Pix/boleto</button>}
        {g && <button type="button" className="botao-sec" onClick={() => window.open(linkWhatsApp(cliente.telefone, mensagem()), '_blank', 'noopener')}><WhatsIcone /> Enviar pelo meu WhatsApp</button>}
        {pode('financeiro', 'criar') && <button type="button" className="botao-ouro" disabled={enviando} onClick={enviarApi}><Send size={16} /> {enviando ? 'Enviando…' : 'Enviar pelo WhatsApp oficial'}</button>}
      </>}>
      {erro ? (
        <div className="flex flex-col gap-3">
          <p className="rounded-xl border border-alerta/40 bg-alerta/10 px-4 py-3 text-[14px] text-alerta">{erro}</p>
          <p className="text-[13px] text-cinza-2">Configure o gateway em Configurações → Integrações. Enquanto isso, use a cobrança pelo WhatsApp com a chave Pix.</p>
        </div>
      ) : !g ? <Carregando texto="Gerando Pix e boleto…" /> : (
        <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
          <div className="flex flex-col items-center gap-2">
            {g.pix_qrcode ? <img src={g.pix_qrcode} alt="QR Code do Pix" className="size-52 rounded-xl bg-white p-2 [image-rendering:pixelated]" /> : <div className="flex size-52 items-center justify-center rounded-xl border border-borda-2 text-cinza-2"><QrCode size={40} /></div>}
            <p className="font-titulo text-xl font-extrabold">{brl(g.valor)}</p>
            <p className="text-[13px] text-cinza">vence {data(g.vencimento)}</p>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            {g.pix_copia_cola && (
              <div>
                <p className="rotulo mb-2">Pix copia e cola</p>
                <div className="flex gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg border border-borda-2 bg-fundo px-3 py-2.5 text-[12px] text-cinza">{g.pix_copia_cola}</code>
                  <button type="button" className="botao-sec shrink-0" onClick={() => copiar(g.pix_copia_cola!, 'Pix copia e cola')}><Copy size={15} /> Copiar</button>
                </div>
              </div>
            )}
            {g.linha_digitavel && (
              <div>
                <p className="rotulo mb-2">Boleto — linha digitável</p>
                <div className="flex gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg border border-borda-2 bg-fundo px-3 py-2.5 text-[12px] text-cinza">{g.linha_digitavel}</code>
                  <button type="button" className="botao-sec shrink-0" onClick={() => copiar(g.linha_digitavel!, 'Linha digitável')}><Copy size={15} /> Copiar</button>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {g.boleto_url && <a className="botao-sec" href={g.boleto_url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Boleto (PDF)</a>}
              {g.link_pagamento && <a className="botao-sec" href={g.link_pagamento} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Página de pagamento</a>}
              {g.link_pagamento && <button type="button" className="botao-sec" onClick={() => copiar(g.link_pagamento!, 'Link')}><Copy size={15} /> Copiar link</button>}
            </div>
            <p className="text-[13px] text-cinza-2">Quando o cliente pagar, a baixa é automática: a parcela fica paga, o recibo é gerado e o pagamento entra no caixa.</p>
          </div>
        </div>
      )}
      {msgs.length > 0 && (
        <div className="mt-5">
          <p className="rotulo mb-2">Mensagens pelo WhatsApp oficial</p>
          <ul className="cartao divide-y divide-borda">
            {msgs.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13px]">
                <span className="flex-1">{dataHora(m.criado_em)} · {m.modelo}{m.automatica ? ' · automática' : ''}{m.erro ? <span className="text-erro"> · {m.erro}</span> : ''}</span>
                <Selo tom={STATUS_MSG[m.status]?.[1] ?? 'neutro'}>{STATUS_MSG[m.status]?.[0] ?? m.status}</Selo>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  )
}
