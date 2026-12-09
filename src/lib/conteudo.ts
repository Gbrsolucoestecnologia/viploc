// Conteúdo do site gerenciado pelo painel (Supabase → site_publico).
// Sem Supabase configurado, ou se a chamada falhar, o site usa os dados fixos
// de src/config.ts e src/data/*.ts — nada quebra.
import { atualizarLinks, config } from '../config'
import { midiasFrota, motos, type Moto } from '../data/motos'

const URL_SB = import.meta.env.VITE_SUPABASE_URL as string | undefined
const CHAVE = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const CACHE = 'viploc-conteudo'

type Midia = { id: string; tipo: 'imagem' | 'video'; secao: string; arquivo: string; miniatura: string | null; legenda: string }
type MotoDb = {
  id: string; marca: string; modelo: string; cor: string; cilindrada: number | null; ano_modelo: number | null; titulo: string; descricao: string
  caracteristicas: string[]; fotos: string[]; valor_semanal: number | null; preco_venda: number | null; status: string; finalidade: string
}
type Publico = {
  config: {
    intro_ativa?: boolean
    hero?: { titulo?: string; subtitulo?: string; imagem?: string; video?: string }
    contatos?: Partial<{ whatsapp: string; whatsapp_exibicao: string; instagram: string; instagram_usuario: string; email: string; endereco: string; cidade: string; mapa_link: string }>
    horarios?: string[]
    sobre_texto?: string
    seo?: { titulo?: string; descricao?: string }
    vitrine_ativa?: boolean
  }
  midias: Midia[]
  motos: MotoDb[]
}

// Extras que não existem no config estático.
export const conteudo = {
  introAtiva: true,
  preview: false,
  clientes: null as { src: string; alt: string }[] | null,
}

export const urlMidia = (caminho: string) => (/^https?:|^\//.test(caminho) ? caminho : `${URL_SB}/storage/v1/object/public/site/${caminho}`)

const ESTRUTURA_PADRAO = [...config.estrutura]

function aplicar(d: Publico) {
  const c = d.config ?? {}
  if (typeof c.intro_ativa === 'boolean') conteudo.introAtiva = c.intro_ativa
  if (c.hero?.titulo?.trim()) config.hero.titulo = c.hero.titulo.trim()
  if (c.hero?.subtitulo?.trim()) config.hero.subtitulo = c.hero.subtitulo.trim()
  if (c.hero?.imagem) {
    config.hero.imagem = urlMidia(c.hero.imagem)
    config.hero.imagemCelular = ''
  }
  config.hero.video = c.hero?.video ? urlMidia(c.hero.video) : ''
  const k = c.contatos ?? {}
  if (k.whatsapp) config.whatsapp = k.whatsapp
  if (k.whatsapp_exibicao) config.whatsappExibicao = k.whatsapp_exibicao
  if (k.instagram) config.instagram = k.instagram
  if (k.instagram_usuario) config.instagramUsuario = k.instagram_usuario
  if (k.endereco) config.endereco = k.endereco
  if (k.cidade) config.cidade = k.cidade
  config.mapaLink = k.mapa_link ?? config.mapaLink
  atualizarLinks()
  const horarios = (c.horarios ?? []).map((h) => h.trim()).filter(Boolean)
  if (horarios.length) config.horarios = horarios
  if (c.sobre_texto?.trim()) config.sobre.texto = c.sobre_texto.trim()
  if (c.seo?.titulo?.trim()) document.title = c.seo.titulo.trim()
  if (c.seo?.descricao?.trim()) document.querySelector('meta[name="description"]')?.setAttribute('content', c.seo.descricao.trim())

  const estrutura = d.midias.filter((m) => m.secao === 'estrutura' && m.tipo === 'imagem')
  if (estrutura.length) {
    const fotos = estrutura.map((m, i) => ({ titulo: m.legenda || (i === 0 ? 'Fachada' : 'Nossa estrutura'), foto: urlMidia(m.arquivo), alt: m.legenda || 'Estrutura da loja VIPLOC Motos' }))
    // Completa até 4 espaços com os lugares reservados, para manter o mosaico.
    const reservados = ESTRUTURA_PADRAO.filter((e) => !e.foto).slice(0, Math.max(0, 4 - fotos.length))
    config.estrutura = [...fotos, ...reservados]
  }
  const frota = d.midias.filter((m) => m.secao === 'galeria')
  if (frota.length) {
    midiasFrota.splice(0, midiasFrota.length, ...frota.map((m) => ({
      tipo: m.tipo === 'video' ? ('video' as const) : ('foto' as const),
      src: urlMidia(m.arquivo),
      capa: m.miniatura ? urlMidia(m.miniatura) : m.tipo === 'imagem' ? urlMidia(m.arquivo) : undefined,
      legenda: m.legenda || 'Frota VIPLOC',
    })))
  }
  const clientes = d.midias.filter((m) => m.secao === 'clientes' && m.tipo === 'imagem')
  if (clientes.length) conteudo.clientes = clientes.map((m) => ({ src: urlMidia(m.arquivo), alt: m.legenda || 'Cliente VIPLOC recebendo a moto na loja' }))

  // Vitrine sincronizada: agrupa as motos físicas por modelo/cor e conta o estoque.
  const locacao = d.motos.filter((m) => m.finalidade !== 'venda')
  if (c.vitrine_ativa && locacao.length) {
    const grupos = new Map<string, Moto>()
    for (const m of locacao) {
      const chave = `${m.marca}|${m.titulo || m.modelo}|${m.cor}`.toLowerCase()
      let g = grupos.get(chave)
      if (!g) {
        g = {
          id: chave.replace(/[^a-z0-9]+/g, '-'),
          marca: m.marca,
          modelo: m.titulo || [m.modelo, m.cor].filter(Boolean).join(' '),
          cilindrada: m.cilindrada,
          descricao: m.descricao || `${m.marca} ${m.modelo} ${m.ano_modelo ?? ''}`.trim(),
          caracteristicas: m.caracteristicas.length ? m.caracteristicas : [m.cor && `Cor ${m.cor.toLowerCase()}`, m.ano_modelo && `Ano ${m.ano_modelo}`].filter(Boolean) as string[],
          fotos: [],
          precoSemanal: m.valor_semanal,
          unidades: { total: 0, disponiveis: 0, alugadas: 0, manutencao: 0 },
        }
        grupos.set(chave, g)
      }
      g.unidades.total++
      if (m.status === 'disponivel') g.unidades.disponiveis++
      else if (m.status === 'alugada' || m.status === 'reservada') g.unidades.alugadas++
      else g.unidades.manutencao++
      for (const f of m.fotos) if (g.fotos.length < 6) g.fotos.push(urlMidia(f))
      if (g.precoSemanal == null) g.precoSemanal = m.valor_semanal
    }
    motos.splice(0, motos.length, ...grupos.values())
  }
}

// Token do painel (para a pré-visualização do rascunho).
function tokenAdmin(): string | null {
  try {
    return JSON.parse(localStorage.getItem('viploc-admin') ?? 'null')?.access_token ?? null
  } catch {
    return null
  }
}

// Aplica o que estiver em cache (antes da primeira pintura) para evitar "piscar".
export function aplicarCache() {
  conteudo.preview = new URLSearchParams(location.search).has('preview')
  if (!URL_SB || conteudo.preview) return
  try {
    const c = localStorage.getItem(CACHE)
    if (c) aplicar(JSON.parse(c))
  } catch {
    /* cache inválido: ignora */
  }
}

// Busca o conteúdo publicado (ou o rascunho, na pré-visualização). true = mudou algo.
export async function carregarConteudo(): Promise<boolean> {
  if (!URL_SB || !CHAVE) return false
  const controle = new AbortController()
  const t = setTimeout(() => controle.abort(), 5000)
  try {
    const token = conteudo.preview ? tokenAdmin() : null
    const r = await fetch(`${URL_SB}/rest/v1/rpc/site_publico`, {
      method: 'POST',
      headers: { apikey: CHAVE, Authorization: `Bearer ${token ?? CHAVE}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_preview: conteudo.preview }),
      signal: controle.signal,
    })
    if (!r.ok) return false
    const texto = await r.text()
    if (!conteudo.preview) {
      if (localStorage.getItem(CACHE) === texto) return false
      try {
        localStorage.setItem(CACHE, texto)
      } catch {
        /* sem espaço: segue sem cache */
      }
    }
    aplicar(JSON.parse(texto))
    window.dispatchEvent(new Event('viploc:conteudo'))
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}
