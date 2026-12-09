import { supabase } from './supabase'

const LIMITE_DOC = 20 * 1024 * 1024 // 20 MB
const LIMITE_VIDEO = 50 * 1024 * 1024

// Converte imagem para WebP (máx. 1920px) antes de enviar.
export async function imagemParaWebp(arquivo: File | Blob, max = 1920, qualidade = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(arquivo)
  const escala = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * escala)
  const h = Math.round(bmp.height * escala)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return await new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error('Não foi possível converter a imagem.'))), 'image/webp', qualidade))
}

// Miniatura de vídeo (quadro em ~1s).
export async function miniaturaVideo(arquivo: File): Promise<Blob> {
  const url = URL.createObjectURL(arquivo)
  try {
    const video = document.createElement('video')
    video.muted = true
    video.preload = 'metadata'
    video.src = url
    await new Promise((ok, falha) => {
      video.onloadeddata = ok
      video.onerror = () => falha(new Error('Vídeo inválido.'))
    })
    video.currentTime = Math.min(1, video.duration / 2)
    await new Promise((ok) => (video.onseeked = ok))
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    return await imagemParaWebp(await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/png')), 960)
  } finally {
    URL.revokeObjectURL(url)
  }
}

const id = () => crypto.randomUUID().slice(0, 8)
const limpar = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').toLowerCase().slice(-60)

// Documento privado (bucket "documentos"). Imagens viram WebP; PDF vai como está.
export async function enviarDocumento(pasta: string, arquivo: File): Promise<string> {
  let corpo: Blob = arquivo
  let nome = limpar(arquivo.name)
  if (arquivo.type.startsWith('image/')) {
    corpo = await imagemParaWebp(arquivo, 2200, 0.85)
    nome = nome.replace(/\.\w+$/, '') + '.webp'
  } else if (arquivo.type !== 'application/pdf') {
    throw new Error('Envie um PDF ou uma imagem.')
  }
  if (corpo.size > LIMITE_DOC) throw new Error('O arquivo passa de 20 MB.')
  const caminho = `${pasta}/${Date.now()}-${id()}-${nome}`
  const { error } = await supabase.storage.from('documentos').upload(caminho, corpo, { contentType: corpo.type || arquivo.type })
  if (error) throw error
  return caminho
}

export async function enviarBlobDocumento(caminho: string, corpo: Blob, tipo: string) {
  const { error } = await supabase.storage.from('documentos').upload(caminho, corpo, { contentType: tipo, upsert: false })
  if (error) throw error
  return caminho
}

export async function urlDocumento(caminho: string, segundos = 600) {
  const { data, error } = await supabase.storage.from('documentos').createSignedUrl(caminho, segundos)
  if (error) throw error
  return data.signedUrl
}

export async function abrirDocumento(caminho: string) {
  const janela = window.open('', '_blank')
  try {
    const url = await urlDocumento(caminho)
    if (janela) janela.location.href = url
    else window.location.href = url
  } catch (e) {
    janela?.close()
    throw e
  }
}

// Mídia pública (bucket "site"): imagens viram WebP; vídeos MP4 até 50 MB com miniatura.
export async function enviarMidia(pasta: string, arquivo: File): Promise<{ caminho: string; miniatura?: string; tipo: 'imagem' | 'video' }> {
  if (arquivo.type.startsWith('image/')) {
    const webp = await imagemParaWebp(arquivo)
    const caminho = `${pasta}/${Date.now()}-${id()}.webp`
    const { error } = await supabase.storage.from('site').upload(caminho, webp, { contentType: 'image/webp' })
    if (error) throw error
    return { caminho, tipo: 'imagem' }
  }
  if (arquivo.type === 'video/mp4') {
    if (arquivo.size > LIMITE_VIDEO) throw new Error('O vídeo passa de 50 MB. Comprima antes de enviar.')
    const base = `${pasta}/${Date.now()}-${id()}`
    const { error } = await supabase.storage.from('site').upload(`${base}.mp4`, arquivo, { contentType: 'video/mp4' })
    if (error) throw error
    let miniatura: string | undefined
    try {
      const thumb = await miniaturaVideo(arquivo)
      await supabase.storage.from('site').upload(`${base}-capa.webp`, thumb, { contentType: 'image/webp' })
      miniatura = `${base}-capa.webp`
    } catch {
      /* sem miniatura: o site mostra o primeiro quadro */
    }
    return { caminho: `${base}.mp4`, miniatura, tipo: 'video' }
  }
  throw new Error('Envie imagens (JPG, PNG, WebP) ou vídeos MP4.')
}

// Caminhos que começam com "/" são arquivos que já vêm com o site (pasta public).
export const urlPublica = (caminho: string) => (caminho.startsWith('/') ? caminho : supabase.storage.from('site').getPublicUrl(caminho).data.publicUrl)
