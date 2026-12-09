import { Camera, Check, ImagePlus, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { enviarBlobDocumento, enviarDocumento, urlDocumento } from '../lib/arquivos'
import { mensagemErro } from '../lib/erros'
import { brl, dataHora, lerValor } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { ACESSORIOS, CHECKLIST, ESTADO_PNEU, POSICOES_FOTO } from '../lib/tipos'
import { Assinatura } from '../ui/Assinatura'
import { Campo, Carregando, Modal, useAviso } from '../ui/base'

export type VistoriaRow = {
  id: string; contrato_id: string; moto_id: string; tipo: 'entrega' | 'devolucao'; km: number; combustivel: string; checklist: Record<string, string>
  acessorios: Record<string, boolean>; pneu_dianteiro: string; pneu_traseiro: string; cliente_termo: string; avarias: string; valor_avarias: number; assinatura_path: string | null; concluida: boolean; concluida_em: string | null
}
type Foto = { id: string; posicao: string; arquivo_path: string; url?: string }

const ESTADOS: [string, string][] = [['ok', 'OK'], ['atencao', 'Atenção'], ['ruim', 'Ruim']]

// Vistoria de entrega (check-out) ou devolução (check-in).
export function Vistoria({ contratoId, motoId, tipo, kmAtual, clienteNome = '', onFechar, onConcluida }: { contratoId: string; motoId: string; tipo: 'entrega' | 'devolucao'; kmAtual: number; clienteNome?: string; onFechar: () => void; onConcluida: () => void }) {
  const avisar = useAviso()
  const [v, setV] = useState<VistoriaRow | null>(null)
  const [fotos, setFotos] = useState<Foto[]>([])
  const [entrega, setEntrega] = useState<VistoriaRow | null>(null)
  const [assinatura, setAssinatura] = useState<Blob | null>(null)
  const [valorAvarias, setValorAvarias] = useState('')
  const [enviando, setEnviando] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const posicaoAtual = useRef('frente')

  const carregarFotos = useCallback(async (id: string) => {
    const { data } = await supabase.from('vistoria_fotos').select('*').eq('vistoria_id', id).order('criado_em')
    const lista = (data as Foto[]) ?? []
    await Promise.all(lista.map(async (f) => (f.url = await urlDocumento(f.arquivo_path, 3600).catch(() => ''))))
    setFotos(lista)
  }, [])

  // Abre a vistoria existente ou cria o rascunho.
  useEffect(() => {
    ;(async () => {
      const buscar = () => supabase.from('vistorias').select('*').eq('contrato_id', contratoId).eq('tipo', tipo).maybeSingle()
      let { data } = await buscar()
      if (!data) {
        const r = await supabase.from('vistorias').insert({ contrato_id: contratoId, moto_id: motoId, tipo, km: kmAtual }).select().single()
        // Se a tela abriu duas vezes ao mesmo tempo, a outra já criou: usa a existente.
        if (r.error?.code === '23505') data = (await buscar()).data
        else if (r.error) return avisar('erro', mensagemErro(r.error))
        else data = r.data
      }
      if (!data) return
      setV({ ...(data as VistoriaRow), cliente_termo: (data as VistoriaRow).cliente_termo || clienteNome })
      setValorAvarias(data.valor_avarias ? String(data.valor_avarias).replace('.', ',') : '')
      carregarFotos(data.id)
      if (tipo === 'devolucao') {
        const { data: e } = await supabase.from('vistorias').select('*').eq('contrato_id', contratoId).eq('tipo', 'entrega').maybeSingle()
        setEntrega(e as VistoriaRow)
      }
    })()
  }, [contratoId, motoId, tipo, kmAtual, clienteNome, avisar, carregarFotos])

  if (!v) return <Modal aberto onFechar={onFechar} titulo="Vistoria"><Carregando /></Modal>
  const bloqueada = v.concluida
  const set = (patch: Partial<VistoriaRow>) => setV((x) => (x ? { ...x, ...patch } : x))

  async function salvarCampos(final = false) {
    if (!v) return false
    const { error } = await supabase.from('vistorias').update({
      km: v.km, combustivel: v.combustivel, checklist: v.checklist, acessorios: v.acessorios, avarias: v.avarias,
      pneu_dianteiro: v.pneu_dianteiro, pneu_traseiro: v.pneu_traseiro, cliente_termo: v.cliente_termo.trim(),
      valor_avarias: tipo === 'devolucao' ? lerValor(valorAvarias) ?? 0 : 0,
    }).eq('id', v.id)
    if (error) {
      avisar('erro', mensagemErro(error))
      return false
    }
    if (!final) avisar('ok', 'Vistoria salva.')
    return true
  }

  async function enviarFoto(arquivo: File | undefined) {
    if (!arquivo || !v) return
    setEnviando(posicaoAtual.current)
    try {
      const caminho = await enviarDocumento(`vistorias/${v.id}`, arquivo)
      const { error } = await supabase.from('vistoria_fotos').insert({ vistoria_id: v.id, posicao: posicaoAtual.current, arquivo_path: caminho })
      if (error) throw error
      await carregarFotos(v.id)
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setEnviando(null)
      if (input.current) input.current.value = ''
    }
  }

  async function removerFoto(f: Foto) {
    const { error } = await supabase.from('vistoria_fotos').delete().eq('id', f.id)
    if (error) return avisar('erro', mensagemErro(error))
    setFotos((x) => x.filter((y) => y.id !== f.id))
  }

  async function concluir() {
    if (!v) return
    setSalvando(true)
    try {
      if (!(await salvarCampos(true))) return
      if (assinatura) {
        const caminho = await enviarBlobDocumento(`vistorias/${v.id}/assinatura-${Date.now()}.png`, assinatura, 'image/png')
        const { error } = await supabase.from('vistorias').update({ assinatura_path: caminho }).eq('id', v.id)
        if (error) throw error
      }
      const { error } = await supabase.rpc('vistoria_concluir', { p_id: v.id })
      if (error) throw error
      avisar('ok', 'Vistoria concluída.')
      onConcluida()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  const fotoDe = (pos: string) => fotos.find((f) => f.posicao === pos)
  const escolher = (pos: string) => {
    posicaoAtual.current = pos
    input.current?.click()
  }

  return (
    <Modal
      aberto
      onFechar={onFechar}
      titulo={`Vistoria de ${tipo === 'entrega' ? 'entrega (check-out)' : 'devolução (check-in)'}`}
      largura="lg"
      rodape={
        bloqueada ? <button type="button" className="botao-sec" onClick={onFechar}>Fechar</button> : (
          <>
            <button type="button" className="botao-sec" onClick={() => salvarCampos()}>Salvar rascunho</button>
            <button type="button" className="botao-ouro" disabled={salvando} onClick={concluir}><Check size={16} /> {salvando ? 'Concluindo…' : 'Concluir vistoria'}</button>
          </>
        )
      }
    >
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => enviarFoto(e.target.files?.[0])} />
      <fieldset disabled={bloqueada} className="flex flex-col gap-6">
        {bloqueada && <p className="rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-[14px] text-ok">Vistoria concluída em {dataHora(v.concluida_em)}. Não pode mais ser alterada.</p>}
        {entrega && (
          <div className="rounded-xl border border-borda-2 bg-painel-2 p-4 text-[14px]">
            <p className="rotulo mb-2">Comparativo com a entrega</p>
            <p>Km na entrega: <strong>{entrega.km.toLocaleString('pt-BR')}</strong> · rodados: <strong>{Math.max(0, v.km - entrega.km).toLocaleString('pt-BR')} km</strong></p>
            <p className="mt-1 text-cinza">Avarias na entrega: {entrega.avarias || 'nenhuma registrada'}</p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Km no painel" obrigatorio>{(p) => <input {...p} inputMode="numeric" className="campo" value={v.km} onChange={(e) => set({ km: Number(e.target.value.replace(/\D/g, '')) || 0 })} />}</Campo>
          <Campo rotulo="Combustível">{(p) => <select {...p} className="campo" value={v.combustivel} onChange={(e) => set({ combustivel: e.target.value })}><option value="">—</option><option value="reserva">Reserva</option><option value="1/4">1/4</option><option value="1/2">1/2</option><option value="3/4">3/4</option><option value="cheio">Cheio</option></select>}</Campo>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Pneu dianteiro">{(p) => <select {...p} className="campo" value={v.pneu_dianteiro} onChange={(e) => set({ pneu_dianteiro: e.target.value })}><option value="">—</option>{Object.entries(ESTADO_PNEU).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
          <Campo rotulo="Pneu traseiro">{(p) => <select {...p} className="campo" value={v.pneu_traseiro} onChange={(e) => set({ pneu_traseiro: e.target.value })}><option value="">—</option>{Object.entries(ESTADO_PNEU).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
        </div>

        <div>
          <p className="rotulo mb-3">Checklist</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {CHECKLIST.map(([k, rot]) => (
              <div key={k} className="flex items-center justify-between gap-2 rounded-xl border border-borda px-3 py-2">
                <span className="text-[14px]">{rot}</span>
                <div className="flex gap-1" role="radiogroup" aria-label={rot}>
                  {ESTADOS.map(([e, er]) => (
                    <button key={e} type="button" role="radio" aria-checked={v.checklist[k] === e} onClick={() => set({ checklist: { ...v.checklist, [k]: e } })}
                      className={`min-h-9 rounded-lg px-2.5 text-[12px] font-semibold ${v.checklist[k] === e ? (e === 'ok' ? 'bg-ok/20 text-ok' : e === 'atencao' ? 'bg-alerta/20 text-alerta' : 'bg-erro/20 text-erro') : 'text-cinza-2 hover:bg-white/5'}`}>
                      {er}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="rotulo mb-3">Acessórios entregues</p>
          <div className="flex flex-wrap gap-2">
            {ACESSORIOS.map(([k, rot]) => (
              <button key={k} type="button" aria-pressed={!!v.acessorios[k]} onClick={() => set({ acessorios: { ...v.acessorios, [k]: !v.acessorios[k] } })} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${v.acessorios[k] ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>
                {rot}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="rotulo mb-3">Fotos obrigatórias</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {POSICOES_FOTO.map(([pos, rot]) => {
              const f = fotoDe(pos)
              return (
                <div key={pos} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-borda-2 bg-painel-2">
                  {f?.url ? (
                    <>
                      <img src={f.url} alt={rot} className="h-full w-full object-cover" />
                      {!bloqueada && <button type="button" aria-label={`Remover foto ${rot}`} onClick={() => removerFoto(f)} className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full bg-black/70 text-white"><X size={14} /></button>}
                    </>
                  ) : (
                    <button type="button" onClick={() => escolher(pos)} className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[13px] text-cinza hover:text-branco">
                      <Camera size={22} className="text-ouro" /> {enviando === pos ? 'Enviando…' : 'Tirar foto'}
                    </button>
                  )}
                  <span className="absolute bottom-0 left-0 rounded-tr-lg bg-black/70 px-2 py-1 text-[11px] font-semibold">{rot}</span>
                </div>
              )
            })}
            {fotos.filter((f) => f.posicao === 'extra').map((f) => (
              <div key={f.id} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-borda-2">
                {f.url && <img src={f.url} alt="Foto extra (avaria)" className="h-full w-full object-cover" />}
                {!bloqueada && <button type="button" aria-label="Remover foto" onClick={() => removerFoto(f)} className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full bg-black/70 text-white"><X size={14} /></button>}
              </div>
            ))}
            {!bloqueada && (
              <button type="button" onClick={() => escolher('extra')} className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-borda-2 text-[13px] text-cinza hover:border-ouro/60">
                <ImagePlus size={20} className="text-ouro" /> Foto de avaria
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Campo rotulo="Riscos e avarias">{(p) => <textarea {...p} rows={3} className="campo resize-none" placeholder="Descreva riscos, amassados, peças faltando…" value={v.avarias} onChange={(e) => set({ avarias: e.target.value })} />}</Campo>
          {tipo === 'devolucao' && (
            <Campo rotulo="Valor das avarias (R$)" ajuda="Descontado da caução no encerramento.">{(p) => <input {...p} inputMode="decimal" className="campo" placeholder="0,00" value={valorAvarias} onChange={(e) => setValorAvarias(e.target.value)} />}</Campo>
          )}
        </div>

        <Campo rotulo="Cliente no termo" ajuda="Nome de quem assina o termo de vistoria.">{(p) => <input {...p} className="campo" maxLength={120} value={v.cliente_termo} onChange={(e) => set({ cliente_termo: e.target.value })} />}</Campo>

        {!bloqueada && (
          <div>
            <p className="rotulo mb-3">Assinatura do cliente</p>
            {v.assinatura_path && !assinatura ? <p className="mb-2 text-[13px] text-ok">Assinatura já coletada. Assine de novo para substituir.</p> : null}
            <Assinatura onPronta={setAssinatura} />
          </div>
        )}
        {bloqueada && tipo === 'devolucao' && <p className="text-[14px]">Avarias cobradas: <strong>{brl(v.valor_avarias)}</strong></p>}
      </fieldset>
    </Modal>
  )
}
