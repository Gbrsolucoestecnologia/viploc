import { FileText, Paperclip, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { abrirDocumento, enviarDocumento } from '../lib/arquivos'
import { mensagemErro } from '../lib/erros'
import { data, dataHora, diasAte } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { Campo, Modal, Selo, useAviso, useConfirmar, Vazio } from './base'

type Doc = { id: string; tipo?: string; titulo: string; arquivo_path: string; validade: string | null; criado_em: string }

// Lista de documentos com envio (PDF/imagem até 20 MB), validade e exclusão lógica.
export function Documentos({
  tabela, chave, valor, pasta, tipos, podeEditar,
}: { tabela: 'cliente_documentos' | 'moto_documentos' | 'contrato_documentos'; chave: string; valor: string; pasta: string; tipos?: Record<string, string>; podeEditar: boolean }) {
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [docs, setDocs] = useState<Doc[]>([])
  const [aberto, setAberto] = useState(false)
  const [form, setForm] = useState({ tipo: tipos ? Object.keys(tipos)[0] : '', titulo: '', validade: '' })
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    const { data: d } = await supabase.from(tabela).select('*').eq(chave, valor).is('excluido_em', null).order('criado_em', { ascending: false })
    setDocs((d as Doc[]) ?? [])
  }, [tabela, chave, valor])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function salvar() {
    if (!arquivo) return avisar('erro', 'Escolha o arquivo.')
    if (!tipos && form.titulo.trim().length < 2) return avisar('erro', 'Dê um título ao documento.')
    setEnviando(true)
    try {
      const caminho = await enviarDocumento(`${pasta}/${valor}`, arquivo)
      const linha: Record<string, unknown> = { [chave]: valor, titulo: form.titulo.trim() || (tipos?.[form.tipo] ?? arquivo.name), arquivo_path: caminho, validade: form.validade || null }
      if (tipos) linha.tipo = form.tipo
      const { error } = await supabase.from(tabela).insert(linha)
      if (error) throw error
      avisar('ok', 'Documento enviado.')
      setAberto(false)
      setArquivo(null)
      setForm({ tipo: tipos ? Object.keys(tipos)[0] : '', titulo: '', validade: '' })
      carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  async function excluir(d: Doc) {
    const r = await confirmar({ titulo: 'Excluir documento', texto: `Excluir "${d.titulo}"? Ele sai da lista, mas fica registrado no histórico.`, botao: 'Excluir', perigo: true })
    if (!r.ok) return
    const { error } = await supabase.from(tabela).update({ excluido_em: new Date().toISOString() }).eq('id', d.id)
    if (error) return avisar('erro', mensagemErro(error))
    carregar()
  }

  return (
    <div className="flex flex-col gap-3">
      {podeEditar && (
        <div>
          <button type="button" className="botao-sec" onClick={() => setAberto(true)}><Upload size={16} /> Enviar documento</button>
        </div>
      )}
      {docs.length === 0 ? (
        <div className="cartao"><Vazio titulo="Nenhum documento" texto="Envie PDF ou imagem de até 20 MB." /></div>
      ) : (
        <ul className="cartao divide-y divide-borda">
          {docs.map((d) => {
            const dias = d.validade ? diasAte(d.validade) : null
            return (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <FileText size={18} className="shrink-0 text-ouro" />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => abrirDocumento(d.arquivo_path).catch((e) => avisar('erro', mensagemErro(e)))}>
                  <p className="truncate text-[14px] font-semibold hover:text-ouro-claro">{d.titulo}</p>
                  <p className="text-[12px] text-cinza-2">
                    {tipos && d.tipo ? `${tipos[d.tipo]} · ` : ''}enviado {dataHora(d.criado_em)}
                  </p>
                </button>
                {d.validade && <Selo tom={dias! < 0 ? 'erro' : dias! <= 30 ? 'alerta' : 'neutro'}>{dias! < 0 ? 'Vencido' : 'Validade'} {data(d.validade)}</Selo>}
                {podeEditar && (
                  <button type="button" aria-label="Excluir documento" onClick={() => excluir(d)} className="flex size-10 items-center justify-center rounded-lg text-cinza-2 hover:bg-erro/10 hover:text-erro">
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Modal
        aberto={aberto}
        onFechar={() => setAberto(false)}
        titulo="Enviar documento"
        largura="sm"
        rodape={<><button type="button" className="botao-sec" onClick={() => setAberto(false)}>Cancelar</button><button type="button" className="botao-ouro" disabled={enviando} onClick={salvar}>{enviando ? 'Enviando…' : 'Enviar'}</button></>}
      >
        <div className="flex flex-col gap-4">
          {tipos && (
            <Campo rotulo="Tipo">{(p) => <select {...p} className="campo" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>{Object.entries(tipos).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
          )}
          <Campo rotulo={tipos ? 'Título (opcional)' : 'Título'}>{(p) => <input {...p} className="campo" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />}</Campo>
          <Campo rotulo="Validade (opcional)" ajuda="Gera alerta antes de vencer.">{(p) => <input {...p} type="date" className="campo" value={form.validade} onChange={(e) => setForm({ ...form, validade: e.target.value })} />}</Campo>
          <input ref={input} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          <button type="button" onClick={() => input.current?.click()} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-borda-2 text-[14px] text-cinza hover:border-ouro/60">
            <Paperclip size={20} className="text-ouro" />
            {arquivo ? <span className="px-3 text-center font-semibold text-branco">{arquivo.name}</span> : 'Escolher PDF ou imagem (até 20 MB)'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
