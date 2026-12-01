import { ImagePlus, Star, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { enviarMidia, urlPublica } from '../lib/arquivos'
import { mensagemErro } from '../lib/erros'
import { lerValor, mascaraPlaca } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { FINALIDADE, STATUS_MOTO } from '../lib/tipos'
import { placaValida } from '../lib/validacao'
import { Campo, Modal, useAviso } from '../ui/base'

export type Moto = {
  id: string; placa: string; marca: string; modelo: string; ano_fabricacao: number | null; ano_modelo: number | null; cor: string; cilindrada: number | null
  renavam: string; chassi: string; numero_motor: string; km_atual: number; fotos: string[]; valor_aquisicao: number | null; data_aquisicao: string | null
  fornecedor: string; valor_referencia: number | null; finalidade: string; rastreador_id: string; status: string; exibir_no_site: boolean
  titulo_site: string; descricao_site: string; caracteristicas_site: string[]; valor_semanal_site: number | null; preco_venda: number | null; observacoes: string
}

const num = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', ','))

export function MotoForm({ moto, onFechar, onSalvo }: { moto?: Moto | null; onFechar: () => void; onSalvo: (id: string) => void }) {
  const avisar = useAviso()
  const [f, setF] = useState({
    placa: moto?.placa ?? '', marca: moto?.marca ?? 'Honda', modelo: moto?.modelo ?? '', ano_fabricacao: moto?.ano_fabricacao?.toString() ?? '',
    ano_modelo: moto?.ano_modelo?.toString() ?? '', cor: moto?.cor ?? '', cilindrada: moto?.cilindrada?.toString() ?? '', renavam: moto?.renavam ?? '',
    chassi: moto?.chassi ?? '', numero_motor: moto?.numero_motor ?? '', km_atual: moto?.km_atual?.toString() ?? '0', valor_aquisicao: num(moto?.valor_aquisicao),
    data_aquisicao: moto?.data_aquisicao ?? '', fornecedor: moto?.fornecedor ?? '', valor_referencia: num(moto?.valor_referencia),
    finalidade: moto?.finalidade ?? 'locacao_compra', rastreador_id: moto?.rastreador_id ?? '', status: moto?.status ?? 'disponivel',
    exibir_no_site: moto?.exibir_no_site ?? false, titulo_site: moto?.titulo_site ?? '', descricao_site: moto?.descricao_site ?? '',
    caracteristicas_site: (moto?.caracteristicas_site ?? []).join(', '), valor_semanal_site: num(moto?.valor_semanal_site), preco_venda: num(moto?.preco_venda),
    observacoes: moto?.observacoes ?? '',
  })
  const [fotos, setFotos] = useState<string[]>(moto?.fotos ?? [])
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const set = (k: keyof typeof f, v: unknown) => setF((x) => ({ ...x, [k]: v }))

  async function adicionarFotos(lista: FileList | null) {
    if (!lista?.length) return
    setEnviando(true)
    try {
      const novas: string[] = []
      for (const a of Array.from(lista)) {
        if (!a.type.startsWith('image/')) continue
        const r = await enviarMidia(`motos/${moto?.id ?? 'nova'}`, a)
        novas.push(r.caminho)
      }
      setFotos((x) => [...x, ...novas])
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  async function salvar() {
    const e: Record<string, string> = {}
    if (!placaValida(f.placa)) e.placa = 'Use ABC1234 ou ABC1D23.'
    if (f.marca.trim().length < 2) e.marca = 'Informe a marca.'
    if (f.modelo.trim().length < 1) e.modelo = 'Informe o modelo.'
    if (f.renavam && !/^\d{9,11}$/.test(f.renavam)) e.renavam = 'RENAVAM tem 9 a 11 dígitos.'
    if (f.chassi && f.chassi.length !== 17) e.chassi = 'Chassi tem 17 caracteres.'
    setErros(e)
    if (Object.keys(e).length) return avisar('erro', 'Confira os campos destacados.')
    setSalvando(true)
    const dados = {
      placa: f.placa, marca: f.marca.trim(), modelo: f.modelo.trim(), ano_fabricacao: Number(f.ano_fabricacao) || null, ano_modelo: Number(f.ano_modelo) || null,
      cor: f.cor, cilindrada: Number(f.cilindrada) || null, renavam: f.renavam, chassi: f.chassi.toUpperCase(), numero_motor: f.numero_motor,
      km_atual: Number(f.km_atual) || 0, valor_aquisicao: lerValor(f.valor_aquisicao), data_aquisicao: f.data_aquisicao || null, fornecedor: f.fornecedor,
      valor_referencia: lerValor(f.valor_referencia), finalidade: f.finalidade, rastreador_id: f.rastreador_id, fotos,
      exibir_no_site: f.exibir_no_site, titulo_site: f.titulo_site, descricao_site: f.descricao_site,
      caracteristicas_site: f.caracteristicas_site.split(',').map((x) => x.trim()).filter(Boolean),
      valor_semanal_site: lerValor(f.valor_semanal_site), preco_venda: lerValor(f.preco_venda), observacoes: f.observacoes,
      // Status manual só para os casos que não dependem de contrato.
      ...(['disponivel', 'parada', 'a_venda', 'manutencao'].includes(f.status) && (!moto || ['disponivel', 'parada', 'a_venda', 'manutencao'].includes(moto.status)) ? { status: f.status } : {}),
    }
    const r = moto
      ? await supabase.from('motos').update(dados).eq('id', moto.id).select('id').single()
      : await supabase.from('motos').insert(dados).select('id').single()
    setSalvando(false)
    if (r.error) return avisar('erro', mensagemErro(r.error))
    avisar('ok', moto ? 'Moto atualizada.' : 'Moto cadastrada.')
    onSalvo(r.data.id)
  }

  const statusLivre = !moto || ['disponivel', 'parada', 'a_venda', 'manutencao'].includes(moto.status)
  const campo = (k: keyof typeof f, rotulo: string, o: { classe?: string; mascara?: (v: string) => string; tipo?: string; ajuda?: string; obrigatorio?: boolean; modo?: 'numeric' | 'decimal' } = {}) => (
    <Campo rotulo={rotulo} erro={erros[k]} className={o.classe} ajuda={o.ajuda} obrigatorio={o.obrigatorio}>
      {(p) => <input {...p} type={o.tipo ?? 'text'} inputMode={o.modo} className="campo" value={String(f[k])} onChange={(e) => set(k, o.mascara ? o.mascara(e.target.value) : e.target.value)} />}
    </Campo>
  )

  return (
    <Modal aberto onFechar={onFechar} titulo={moto ? `Editar ${moto.placa}` : 'Nova moto'} largura="lg"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando || enviando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 sm:grid-cols-4">
          <p className="rotulo sm:col-span-4">Identificação</p>
          {campo('placa', 'Placa', { mascara: mascaraPlaca, obrigatorio: true, ajuda: 'ABC1234 ou ABC1D23' })}
          {campo('marca', 'Marca', { obrigatorio: true })}
          {campo('modelo', 'Modelo', { classe: 'sm:col-span-2', obrigatorio: true })}
          {campo('ano_fabricacao', 'Ano de fabricação', { modo: 'numeric', mascara: (v) => v.replace(/\D/g, '').slice(0, 4) })}
          {campo('ano_modelo', 'Ano do modelo', { modo: 'numeric', mascara: (v) => v.replace(/\D/g, '').slice(0, 4) })}
          {campo('cor', 'Cor')}
          {campo('cilindrada', 'Cilindrada (cc)', { modo: 'numeric', mascara: (v) => v.replace(/\D/g, '').slice(0, 4) })}
          {campo('renavam', 'RENAVAM', { modo: 'numeric', mascara: (v) => v.replace(/\D/g, '').slice(0, 11) })}
          {campo('chassi', 'Chassi', { classe: 'sm:col-span-2', mascara: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17) })}
          {campo('numero_motor', 'Nº do motor')}
          {campo('km_atual', 'Km atual', { modo: 'numeric', mascara: (v) => v.replace(/\D/g, '') })}
          {campo('rastreador_id', 'ID do rastreador GPS', { ajuda: 'Para a integração com o Traccar (Fase 3).' })}
          <Campo rotulo="Finalidade">{(p) => <select {...p} className="campo" value={f.finalidade} onChange={(e) => set('finalidade', e.target.value)}>{Object.entries(FINALIDADE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
          <Campo rotulo="Status" ajuda={statusLivre ? 'Alugada, reservada e vendida mudam pelos contratos.' : 'Este status muda pelo contrato.'}>
            {(p) => (
              <select {...p} className="campo" value={f.status} disabled={!statusLivre} onChange={(e) => set('status', e.target.value)}>
                {Object.entries(STATUS_MOTO).filter(([k]) => !statusLivre || ['disponivel', 'parada', 'a_venda', 'manutencao'].includes(k)).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
              </select>
            )}
          </Campo>
        </section>
        <section className="grid gap-4 sm:grid-cols-4">
          <p className="rotulo sm:col-span-4">Aquisição</p>
          {campo('valor_aquisicao', 'Valor de aquisição (R$)', { modo: 'decimal' })}
          {campo('data_aquisicao', 'Data de aquisição', { tipo: 'date' })}
          {campo('fornecedor', 'Fornecedor')}
          {campo('valor_referencia', 'Valor de referência (FIPE)', { modo: 'decimal' })}
        </section>
        <section className="flex flex-col gap-3">
          <p className="rotulo">Fotos</p>
          <div className="flex flex-wrap gap-3">
            {fotos.map((ft, i) => (
              <div key={ft} className="group relative size-28 overflow-hidden rounded-xl border border-borda-2">
                <img src={urlPublica(ft)} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/70 p-1">
                  <button type="button" title="Usar como principal" aria-label="Usar como foto principal" onClick={() => setFotos((x) => [ft, ...x.filter((y) => y !== ft)])} className={`flex size-8 items-center justify-center rounded ${i === 0 ? 'text-ouro' : 'text-cinza'}`}>
                    <Star size={15} fill={i === 0 ? 'currentColor' : 'none'} />
                  </button>
                  <button type="button" aria-label="Remover foto" onClick={() => setFotos((x) => x.filter((y) => y !== ft))} className="flex size-8 items-center justify-center rounded text-cinza hover:text-erro"><X size={15} /></button>
                </div>
              </div>
            ))}
            <button type="button" onClick={() => input.current?.click()} disabled={enviando} className="flex size-28 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-borda-2 text-[12px] text-cinza hover:border-ouro/60">
              <ImagePlus size={20} className="text-ouro" /> {enviando ? 'Enviando…' : 'Adicionar'}
            </button>
            <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => adicionarFotos(e.target.files)} />
          </div>
          <p className="text-[12px] text-cinza-2">A primeira foto é a principal. As imagens são convertidas para WebP.</p>
        </section>
        <section className="grid gap-4 sm:grid-cols-2">
          <label className="flex min-h-11 items-center gap-3 text-[14px] font-semibold sm:col-span-2">
            <input type="checkbox" className="size-5 accent-[#d4af37]" checked={f.exibir_no_site} onChange={(e) => set('exibir_no_site', e.target.checked)} />
            Exibir no site (vitrine)
          </label>
          {f.exibir_no_site && (
            <>
              {campo('titulo_site', 'Título no site', { ajuda: 'Ex.: CG 160 Start Preta' })}
              {f.finalidade === 'venda' ? campo('preco_venda', 'Preço de venda (R$)', { modo: 'decimal' }) : campo('valor_semanal_site', 'Valor semanal no site (R$)', { modo: 'decimal' })}
              {campo('caracteristicas_site', 'Características (separadas por vírgula)', { classe: 'sm:col-span-2' })}
              <Campo rotulo="Descrição no site" className="sm:col-span-2">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.descricao_site} onChange={(e) => set('descricao_site', e.target.value)} />}</Campo>
            </>
          )}
          <Campo rotulo="Observações internas" className="sm:col-span-2">{(p) => <textarea {...p} rows={2} className="campo resize-none" value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} />}</Campo>
        </section>
      </div>
    </Modal>
  )
}
