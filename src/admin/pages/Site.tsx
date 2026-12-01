import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Play, Rocket, Save, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { enviarMidia, urlPublica } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { brl, dataHora, mascaraTelefone, placa, soDigitos } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { STATUS_MOTO } from '../lib/tipos'
import { Abas, Cabecalho, Campo, Carregando, Selo, SeloStatus, useAviso, useConfirmar, Vazio } from '../ui/base'

type Conteudo = {
  intro_ativa: boolean
  hero: { titulo: string; subtitulo: string; imagem: string; video: string }
  contatos: { whatsapp: string; whatsapp_exibicao: string; instagram: string; instagram_usuario: string; email: string; endereco: string; cidade: string; mapa_link: string }
  horarios: string[]
  sobre_texto: string
  seo: { titulo: string; descricao: string; imagem: string }
  vitrine_ativa: boolean
}
type Midia = { id: string; tipo: 'imagem' | 'video'; secao: string; arquivo_path: string; miniatura_path: string | null; legenda: string; ordem: number; ativo: boolean }
type Aba = 'conteudo' | 'galeria' | 'vitrine'

const SECOES: [string, string][] = [['estrutura', 'Fachada e estrutura'], ['clientes', 'Clientes satisfeitos'], ['galeria', 'Galeria geral']]

export default function Site() {
  const [aba, setAba] = useState<Aba>('conteudo')
  return (
    <>
      <Cabecalho titulo="Site" sub="Atualize textos, fotos, vídeos e a vitrine sem mexer em código." />
      <Abas abas={[['conteudo', 'Textos e banner'], ['galeria', 'Fotos e vídeos'], ['vitrine', 'Vitrine de motos']]} ativa={aba} onChange={setAba} />
      <div className="mt-5">
        {aba === 'conteudo' && <ConteudoSite />}
        {aba === 'galeria' && <Galeria />}
        {aba === 'vitrine' && <Vitrine />}
      </div>
    </>
  )
}

function ConteudoSite() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [c, setC] = useState<Conteudo | null>(null)
  const [publicadoEm, setPublicadoEm] = useState<string | null>(null)
  const [mudou, setMudou] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const imagem = useRef<HTMLInputElement>(null)
  const podeEditar = pode('site', 'editar')

  useEffect(() => {
    supabase.from('site_config').select('rascunho,publicado_em,publicado,atualizado_em').eq('id', 1).single().then(({ data: d }) => {
      const r = (d?.rascunho ?? {}) as Partial<Conteudo>
      const hero: Partial<Conteudo['hero']> = r.hero ?? {}
      const seo: Partial<Conteudo['seo']> = r.seo ?? {}
      setC({
        ...(r as Conteudo),
        hero: { titulo: hero.titulo ?? '', subtitulo: hero.subtitulo ?? '', imagem: hero.imagem ?? '', video: hero.video ?? '' },
        seo: { titulo: seo.titulo ?? '', descricao: seo.descricao ?? '', imagem: seo.imagem ?? '' },
        horarios: r.horarios ?? [],
      })
      setPublicadoEm(d?.publicado_em ?? null)
      setMudou(JSON.stringify(d?.rascunho) !== JSON.stringify(d?.publicado))
    })
  }, [])

  if (!c) return <Carregando />
  const set = (patch: Partial<Conteudo>) => {
    setC({ ...c, ...patch })
    setMudou(true)
  }

  async function salvar(publicar = false) {
    const { error } = await supabase.from('site_config').update({ rascunho: c }).eq('id', 1)
    if (error) return avisar('erro', mensagemErro(error))
    if (publicar) {
      const r = await confirmar({ titulo: 'Publicar no site', texto: 'As alterações aparecem para todos os visitantes.', botao: 'Publicar' })
      if (!r.ok) return avisar('info', 'Rascunho salvo, ainda não publicado.')
      const { error: e2 } = await supabase.rpc('site_publicar')
      if (e2) return avisar('erro', mensagemErro(e2))
      setPublicadoEm(new Date().toISOString())
      setMudou(false)
      return avisar('ok', 'Site publicado.')
    }
    avisar('ok', 'Rascunho salvo.')
  }

  async function trocarImagem(arquivo: File | undefined) {
    if (!arquivo || !c) return
    setEnviando(true)
    try {
      const r = await enviarMidia('banner', arquivo)
      set(r.tipo === 'video' ? { hero: { ...c.hero, video: r.caminho, imagem: r.miniatura ?? c.hero.imagem } } : { hero: { ...c.hero, imagem: r.caminho } })
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="cartao flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] text-cinza">
          {mudou ? <Selo tom="alerta">Rascunho com alterações não publicadas</Selo> : <Selo tom="ok">Tudo publicado</Selo>}
          <span className="ml-2">Última publicação: {dataHora(publicadoEm)}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <a href="/?preview=1" target="_blank" rel="noopener" className="botao-sec" onClick={() => podeEditar && salvar()}><Eye size={16} /> Pré-visualizar</a>
          {podeEditar && <button type="button" className="botao-sec" onClick={() => salvar()}><Save size={16} /> Salvar rascunho</button>}
          {podeEditar && <button type="button" className="botao-ouro" onClick={() => salvar(true)}><Rocket size={16} /> Publicar</button>}
        </div>
      </div>

      <fieldset disabled={!podeEditar} className="grid gap-5 lg:grid-cols-2">
        <section className="cartao flex flex-col gap-4 p-5">
          <p className="rotulo">Banner principal</p>
          <Campo rotulo="Título">{(p) => <input {...p} className="campo" value={c.hero.titulo} onChange={(e) => set({ hero: { ...c.hero, titulo: e.target.value } })} />}</Campo>
          <Campo rotulo="Subtítulo">{(p) => <textarea {...p} rows={3} className="campo resize-none" value={c.hero.subtitulo} onChange={(e) => set({ hero: { ...c.hero, subtitulo: e.target.value } })} />}</Campo>
          <div className="flex items-center gap-4">
            <div className="aspect-video w-40 shrink-0 overflow-hidden rounded-xl border border-borda-2 bg-painel-2">
              {c.hero.imagem ? <img src={urlPublica(c.hero.imagem)} alt="Imagem do banner" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center p-2 text-center text-[12px] text-cinza-2">Usando a foto da fachada</span>}
            </div>
            <div className="flex flex-col gap-2">
              <input ref={imagem} type="file" accept="image/*,video/mp4" className="hidden" onChange={(e) => trocarImagem(e.target.files?.[0])} />
              <button type="button" className="botao-sec" disabled={enviando} onClick={() => imagem.current?.click()}><Upload size={16} /> {enviando ? 'Enviando…' : 'Trocar imagem ou vídeo'}</button>
              {(c.hero.imagem || c.hero.video) && <button type="button" className="text-left text-[13px] text-cinza-2 hover:text-erro" onClick={() => set({ hero: { ...c.hero, imagem: '', video: '' } })}>Voltar à foto padrão</button>}
              {c.hero.video && <span className="flex items-center gap-1 text-[12px] text-ouro"><Play size={12} /> Vídeo de fundo ativo</span>}
            </div>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-[14px]">
            <input type="checkbox" className="size-5 accent-[#d4af37]" checked={c.intro_ativa} onChange={(e) => set({ intro_ativa: e.target.checked })} />
            Mostrar a intro animada na abertura do site
          </label>
        </section>

        <section className="cartao flex flex-col gap-4 p-5">
          <p className="rotulo">Contatos e horário</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="WhatsApp" ajuda="Com DDD. Recebe as solicitações do site.">
              {(p) => <input {...p} className="campo" value={mascaraTelefone(c.contatos.whatsapp.replace(/^55/, ''))} onChange={(e) => { const d = soDigitos(e.target.value); set({ contatos: { ...c.contatos, whatsapp: d ? `55${d}` : '', whatsapp_exibicao: mascaraTelefone(d) } }) }} />}
            </Campo>
            <Campo rotulo="E-mail">{(p) => <input {...p} type="email" className="campo" value={c.contatos.email} onChange={(e) => set({ contatos: { ...c.contatos, email: e.target.value } })} />}</Campo>
            <Campo rotulo="Instagram (link)">{(p) => <input {...p} className="campo" value={c.contatos.instagram} onChange={(e) => set({ contatos: { ...c.contatos, instagram: e.target.value } })} />}</Campo>
            <Campo rotulo="Instagram (@)">{(p) => <input {...p} className="campo" value={c.contatos.instagram_usuario} onChange={(e) => set({ contatos: { ...c.contatos, instagram_usuario: e.target.value } })} />}</Campo>
            <Campo rotulo="Endereço">{(p) => <input {...p} className="campo" value={c.contatos.endereco} onChange={(e) => set({ contatos: { ...c.contatos, endereco: e.target.value } })} />}</Campo>
            <Campo rotulo="Cidade">{(p) => <input {...p} className="campo" value={c.contatos.cidade} onChange={(e) => set({ contatos: { ...c.contatos, cidade: e.target.value } })} />}</Campo>
            <Campo rotulo="Link do Google Maps (opcional)" className="sm:col-span-2">{(p) => <input {...p} className="campo" value={c.contatos.mapa_link} onChange={(e) => set({ contatos: { ...c.contatos, mapa_link: e.target.value } })} />}</Campo>
            <Campo rotulo="Horário de funcionamento (uma linha por dia/turno)" className="sm:col-span-2">
              {(p) => <textarea {...p} rows={3} className="campo resize-none" value={c.horarios.join('\n')} onChange={(e) => set({ horarios: e.target.value.split('\n') })} onBlur={() => set({ horarios: c.horarios.map((h) => h.trim()).filter(Boolean) })} />}
            </Campo>
          </div>
        </section>

        <section className="cartao flex flex-col gap-4 p-5 lg:col-span-2">
          <p className="rotulo">SEO e compartilhamento</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Título da página" ajuda={`${c.seo.titulo.length}/60 caracteres. Vazio = título atual.`}>{(p) => <input {...p} className="campo" value={c.seo.titulo} onChange={(e) => set({ seo: { ...c.seo, titulo: e.target.value } })} />}</Campo>
            <Campo rotulo="Descrição" ajuda={`${c.seo.descricao.length}/160 caracteres.`}>{(p) => <input {...p} className="campo" value={c.seo.descricao} onChange={(e) => set({ seo: { ...c.seo, descricao: e.target.value } })} />}</Campo>
          </div>
          <Campo rotulo="Texto da seção Sobre (vazio = texto atual)">{(p) => <textarea {...p} rows={3} className="campo resize-none" value={c.sobre_texto} onChange={(e) => set({ sobre_texto: e.target.value })} />}</Campo>
        </section>
      </fieldset>
    </div>
  )
}

function Galeria() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [secao, setSecao] = useState('estrutura')
  const [midias, setMidias] = useState<Midia[] | null>(null)
  const [enviando, setEnviando] = useState(0)
  const [arrastando, setArrastando] = useState(false)
  const arrastado = useRef<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const podeEditar = pode('site', 'editar')

  const carregar = useCallback(async () => {
    const { data: d } = await supabase.from('site_midias').select('*').eq('secao', secao).order('ordem')
    setMidias((d as Midia[]) ?? [])
  }, [secao])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function enviar(lista: FileList | File[] | null) {
    const arquivos = Array.from(lista ?? [])
    if (!arquivos.length) return
    setEnviando(arquivos.length)
    let ordem = (midias?.at(-1)?.ordem ?? 0) + 1
    for (const a of arquivos) {
      try {
        const r = await enviarMidia(`galeria/${secao}`, a)
        const { error } = await supabase.from('site_midias').insert({ tipo: r.tipo, secao, arquivo_path: r.caminho, miniatura_path: r.miniatura ?? null, ordem: ordem++ })
        if (error) throw error
      } catch (e) {
        avisar('erro', `${a.name}: ${mensagemErro(e)}`)
      }
      setEnviando((n) => n - 1)
    }
    carregar()
  }

  async function atualizar(m: Midia, patch: Partial<Midia>) {
    setMidias((x) => x?.map((y) => (y.id === m.id ? { ...y, ...patch } : y)) ?? null)
    const { error } = await supabase.from('site_midias').update(patch).eq('id', m.id)
    if (error) avisar('erro', mensagemErro(error))
  }

  async function reordenar(lista: Midia[]) {
    setMidias(lista)
    await Promise.all(lista.map((m, i) => (m.ordem !== i + 1 ? supabase.from('site_midias').update({ ordem: i + 1 }).eq('id', m.id) : null)))
  }
  const mover = (i: number, d: number) => {
    if (!midias) return
    const lista = [...midias]
    const [x] = lista.splice(i, 1)
    lista.splice(i + d, 0, x)
    reordenar(lista)
  }
  const soltarSobre = (alvo: string) => {
    if (!midias || !arrastado.current || arrastado.current === alvo) return
    const lista = [...midias]
    const de = lista.findIndex((m) => m.id === arrastado.current)
    const para = lista.findIndex((m) => m.id === alvo)
    const [x] = lista.splice(de, 1)
    lista.splice(para, 0, x)
    arrastado.current = null
    reordenar(lista)
  }

  async function excluir(m: Midia) {
    const r = await confirmar({ titulo: 'Excluir mídia', texto: 'A foto/vídeo sai do site e do armazenamento.', botao: 'Excluir', perigo: true })
    if (!r.ok) return
    const { error } = await supabase.from('site_midias').delete().eq('id', m.id)
    if (error) return avisar('erro', mensagemErro(error))
    await supabase.storage.from('site').remove([m.arquivo_path, ...(m.miniatura_path ? [m.miniatura_path] : [])])
    carregar()
  }

  const soltar = (e: DragEvent) => {
    e.preventDefault()
    setArrastando(false)
    if (e.dataTransfer.files.length) enviar(e.dataTransfer.files)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {SECOES.map(([k, r]) => (
          <button key={k} type="button" aria-pressed={secao === k} onClick={() => setSecao(k)} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${secao === k ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>{r}</button>
        ))}
      </div>
      {podeEditar && (
        <div
          onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setArrastando(true) } }}
          onDragLeave={() => setArrastando(false)}
          onDrop={soltar}
          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${arrastando ? 'border-ouro bg-ouro/5' : 'border-borda-2'}`}
        >
          <ImagePlus size={26} className="text-ouro" />
          <p className="text-[14px] text-cinza">Arraste fotos (JPG, PNG, WebP) ou vídeos MP4 até 50 MB para cá</p>
          <input ref={input} type="file" accept="image/*,video/mp4" multiple className="hidden" onChange={(e) => enviar(e.target.files)} />
          <button type="button" className="botao-sec" onClick={() => input.current?.click()}>{enviando ? `Enviando ${enviando}…` : 'Escolher arquivos'}</button>
          <p className="text-[12px] text-cinza-2">As imagens são convertidas para WebP. Os vídeos ganham uma capa automática.</p>
        </div>
      )}
      {!midias ? <Carregando /> : midias.length === 0 ? <div className="cartao"><Vazio titulo="Nenhuma mídia nesta seção" texto="Enquanto não houver mídias aqui, o site mostra as fotos atuais." /></div> : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {midias.map((m, i) => (
            <li
              key={m.id}
              draggable={podeEditar}
              onDragStart={() => (arrastado.current = m.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); soltarSobre(m.id) }}
              className={`cartao flex flex-col overflow-hidden ${m.ativo ? '' : 'opacity-50'} ${podeEditar ? 'cursor-grab active:cursor-grabbing' : ''}`}
            >
              <div className="relative aspect-[4/3] bg-painel-2">
                {m.tipo === 'video' ? (
                  <>
                    {m.miniatura_path ? <img src={urlPublica(m.miniatura_path)} alt="" className="h-full w-full object-cover" /> : <video src={urlPublica(m.arquivo_path)} muted className="h-full w-full object-cover" />}
                    <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-[11px] font-semibold"><Play size={11} /> Vídeo</span>
                  </>
                ) : <img src={urlPublica(m.arquivo_path)} alt={m.legenda} loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <div className="flex flex-col gap-2 p-3">
                <input aria-label="Legenda" disabled={!podeEditar} className="campo min-h-10 text-[14px]" placeholder="Legenda / texto alternativo" defaultValue={m.legenda} onBlur={(e) => e.target.value !== m.legenda && atualizar(m, { legenda: e.target.value })} />
                {podeEditar && (
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="Mover para cima" disabled={i === 0} onClick={() => mover(i, -1)} className="flex size-10 items-center justify-center rounded-lg text-cinza hover:bg-white/5 disabled:opacity-30"><ArrowUp size={16} /></button>
                    <button type="button" aria-label="Mover para baixo" disabled={i === midias.length - 1} onClick={() => mover(i, 1)} className="flex size-10 items-center justify-center rounded-lg text-cinza hover:bg-white/5 disabled:opacity-30"><ArrowDown size={16} /></button>
                    <button type="button" aria-label={m.ativo ? 'Desativar' : 'Ativar'} onClick={() => atualizar(m, { ativo: !m.ativo })} className="flex size-10 items-center justify-center rounded-lg text-cinza hover:bg-white/5">{m.ativo ? <Eye size={16} /> : <EyeOff size={16} />}</button>
                    <button type="button" aria-label="Excluir" onClick={() => excluir(m)} className="ml-auto flex size-10 items-center justify-center rounded-lg text-cinza-2 hover:bg-erro/10 hover:text-erro"><Trash2 size={16} /></button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Vitrine() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [motos, setMotos] = useState<{ id: string; placa: string; marca: string; modelo: string; cor: string; status: string; finalidade: string; exibir_no_site: boolean; fotos: string[]; valor_semanal_site: number | null; preco_venda: number | null }[] | null>(null)
  const [ativa, setAtiva] = useState(false)

  const carregar = useCallback(async () => {
    const [{ data: m }, { data: s }] = await Promise.all([
      supabase.from('motos').select('id,placa,marca,modelo,cor,status,finalidade,exibir_no_site,fotos,valor_semanal_site,preco_venda').is('excluido_em', null).neq('status', 'vendida').order('modelo'),
      supabase.from('site_config').select('rascunho').eq('id', 1).single(),
    ])
    setMotos(m ?? [])
    setAtiva(!!(s?.rascunho as Conteudo | undefined)?.vitrine_ativa)
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function alternarVitrine(v: boolean) {
    setAtiva(v)
    const falhou = (e: unknown) => {
      setAtiva(!v)
      avisar('erro', mensagemErro(e))
    }
    const { data: s } = await supabase.from('site_config').select('rascunho').eq('id', 1).single()
    const { error } = await supabase.from('site_config').update({ rascunho: { ...(s?.rascunho as object), vitrine_ativa: v } }).eq('id', 1)
    if (error) return falhou(error)
    const { error: e2 } = await supabase.rpc('site_publicar')
    if (e2) return falhou(e2)
    avisar('ok', v ? 'O site agora mostra a frota cadastrada no painel.' : 'O site voltou a mostrar a frota fixa.')
  }

  async function exibir(id: string, v: boolean) {
    setMotos((l) => l?.map((m) => (m.id === id ? { ...m, exibir_no_site: v } : m)) ?? null)
    const { error } = await supabase.from('motos').update({ exibir_no_site: v }).eq('id', id)
    if (error) return avisar('erro', mensagemErro(error))
    carregar()
  }

  if (!motos) return <Carregando />
  return (
    <div className="flex flex-col gap-4">
      <div className="cartao flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-titulo font-bold">Vitrine sincronizada com a frota</p>
          <p className="mt-1 text-[14px] text-cinza">Ligada, o site mostra as motos marcadas aqui: disponíveis com o selo “Disponível”, alugadas com “Indisponível”. Vendidas saem sozinhas.</p>
        </div>
        {pode('site', 'editar') && (
          <label className="flex min-h-11 shrink-0 items-center gap-3 text-[14px] font-semibold">
            <input type="checkbox" className="size-5 accent-[#d4af37]" checked={ativa} onChange={(e) => alternarVitrine(e.target.checked)} />
            {ativa ? 'Ligada' : 'Desligada'}
          </label>
        )}
      </div>
      {motos.length === 0 ? <div className="cartao"><Vazio titulo="Nenhuma moto cadastrada" acao={<Link to="/admin/frota?novo=1" className="botao-ouro">Cadastrar moto</Link>} /></div> : (
        <ul className="cartao divide-y divide-borda">
          {motos.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="size-12 shrink-0 overflow-hidden rounded-lg bg-painel-2">{m.fotos[0] && <img src={urlPublica(m.fotos[0])} alt="" className="h-full w-full object-cover" />}</span>
              <Link to={`/admin/frota/${m.id}`} className="min-w-0 flex-1">
                <p className="truncate font-semibold">{m.marca} {m.modelo} {m.cor}</p>
                <p className="text-[12px] text-cinza-2">{placa(m.placa)} · {m.finalidade === 'venda' ? brl(m.preco_venda) : `${brl(m.valor_semanal_site)}/semana`}{m.fotos.length === 0 ? ' · sem foto' : ''}</p>
              </Link>
              <SeloStatus mapa={STATUS_MOTO} valor={m.status} />
              {pode('frota', 'editar') && (
                <label className="flex min-h-11 items-center gap-2 text-[13px]">
                  <input type="checkbox" className="size-5 accent-[#d4af37]" checked={m.exibir_no_site} onChange={(e) => exibir(m.id, e.target.checked)} />
                  No site
                </label>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
