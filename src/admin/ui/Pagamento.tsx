import { Paperclip } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { enviarDocumento } from '../lib/arquivos'
import { mensagemErro } from '../lib/erros'
import { brl, data, hojeISO, lerValor } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { FORMA_PAGAMENTO } from '../lib/tipos'
import { Campo, Modal, useAviso } from './base'

export type CobrancaPagar = { id: string; descricao: string; valor: number; valor_pago: number; vencimento: string; contrato_id: string | null }
type Calc = { principal: number; multa: number; juros: number; dias_atraso: number; total: number }

// Registrar pagamento: calcula multa e juros na data informada.
export function RegistrarPagamento({ cobranca, onFechar, onFeito }: { cobranca: CobrancaPagar; onFechar: () => void; onFeito: (pagamentoId: string) => void }) {
  const avisar = useAviso()
  const [dia, setDia] = useState(hojeISO())
  const [calc, setCalc] = useState<Calc | null>(null)
  const [valor, setValor] = useState('')
  const [forma, setForma] = useState('pix')
  const [obs, setObs] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase.rpc('cobranca_valor_atualizado', { p_id: cobranca.id, p_data: dia }).then(({ data: d, error }) => {
      if (error) return avisar('erro', mensagemErro(error))
      setCalc(d as Calc)
      setValor(Number((d as Calc).total).toFixed(2).replace('.', ','))
    })
  }, [cobranca.id, dia, avisar])

  async function salvar() {
    const v = lerValor(valor)
    if (!v || v <= 0) return avisar('erro', 'Informe o valor recebido.')
    setSalvando(true)
    try {
      let comprovante: string | null = null
      if (arquivo) comprovante = await enviarDocumento(`pagamentos/${cobranca.contrato_id ?? 'avulsos'}`, arquivo)
      const { data: id, error } = await supabase.rpc('registrar_pagamento', {
        p_cobranca: cobranca.id, p_valor: v, p_forma: forma, p_data: dia, p_comprovante: comprovante, p_observacao: obs,
      })
      if (error) throw error
      avisar('ok', 'Pagamento registrado.')
      onFeito(id as string)
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal aberto onFechar={onFechar} titulo="Registrar pagamento" largura="sm"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando || !calc} onClick={salvar}>{salvando ? 'Salvando…' : 'Confirmar pagamento'}</button></>}>
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-borda-2 bg-painel-2 p-4 text-[14px]">
          <p className="font-semibold">{cobranca.descricao}</p>
          <p className="text-cinza-2">Vencimento {data(cobranca.vencimento)} · valor {brl(cobranca.valor)}{cobranca.valor_pago > 0 ? ` · já pago ${brl(cobranca.valor_pago)}` : ''}</p>
          {calc && (
            <dl className="mt-3 grid grid-cols-2 gap-y-1">
              <dt className="text-cinza">Em aberto</dt><dd className="m-0 text-right tabular-nums">{brl(calc.principal)}</dd>
              {calc.multa > 0 && (<><dt className="text-cinza">Multa</dt><dd className="m-0 text-right tabular-nums text-alerta">{brl(calc.multa)}</dd></>)}
              {calc.juros > 0 && (<><dt className="text-cinza">Juros ({calc.dias_atraso} dias)</dt><dd className="m-0 text-right tabular-nums text-alerta">{brl(calc.juros)}</dd></>)}
              <dt className="font-semibold">Total</dt><dd className="m-0 text-right font-titulo text-lg font-bold tabular-nums">{brl(calc.total)}</dd>
            </dl>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Data do pagamento">{(p) => <input {...p} type="date" max={hojeISO()} className="campo" value={dia} onChange={(e) => setDia(e.target.value)} />}</Campo>
          <Campo rotulo="Valor recebido (R$)" ajuda="Menor que o total = pagamento parcial.">{(p) => <input {...p} inputMode="decimal" className="campo" value={valor} onChange={(e) => setValor(e.target.value)} />}</Campo>
          <Campo rotulo="Forma" className="sm:col-span-2">{(p) => <select {...p} className="campo" value={forma} onChange={(e) => setForma(e.target.value)}>{Object.entries(FORMA_PAGAMENTO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
          <Campo rotulo="Observação" className="sm:col-span-2">{(p) => <input {...p} className="campo" value={obs} onChange={(e) => setObs(e.target.value)} />}</Campo>
        </div>
        <input ref={input} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
        <button type="button" onClick={() => input.current?.click()} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-borda-2 text-[14px] text-cinza hover:border-ouro/60">
          <Paperclip size={16} className="text-ouro" /> {arquivo ? arquivo.name : 'Anexar comprovante (opcional)'}
        </button>
      </div>
    </Modal>
  )
}
