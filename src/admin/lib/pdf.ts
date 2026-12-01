import type { jsPDF } from 'jspdf'

// Base dos PDFs (contratos, recibos, relatórios): faixa preta com a logo.
let logoCache: string | null = null
async function logo(): Promise<string | null> {
  if (logoCache) return logoCache
  try {
    const r = await fetch('/img/logo-viploc.png')
    const b = await r.blob()
    logoCache = await new Promise<string>((ok) => {
      const fr = new FileReader()
      fr.onload = () => ok(fr.result as string)
      fr.readAsDataURL(b)
    })
    return logoCache
  } catch {
    return null
  }
}

export async function novoPdf(orientacao: 'p' | 'l' = 'p') {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: orientacao, unit: 'mm', format: 'a4' })
  return doc
}

export async function cabecalhoPdf(doc: jsPDF, titulo: string, sub?: string) {
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(8, 8, 8)
  doc.rect(0, 0, w, 26, 'F')
  const img = await logo()
  if (img) doc.addImage(img, 'PNG', 12, 5, 49, 16)
  doc.setDrawColor(212, 175, 55)
  doc.setLineWidth(0.6)
  doc.line(0, 26, w, 26)
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(titulo, w - 12, 13, { align: 'right' })
  if (sub) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(189, 189, 189)
    doc.text(sub, w - 12, 19, { align: 'right' })
  }
  doc.setTextColor(20, 20, 20)
  return 36
}

export function rodapePdf(doc: jsPDF, texto: string) {
  const n = doc.getNumberOfPages()
  const w = doc.internal.pageSize.getWidth()
  const h = doc.internal.pageSize.getHeight()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(120, 120, 120)
    doc.text(texto, 12, h - 8)
    doc.text(`Página ${i} de ${n}`, w - 12, h - 8, { align: 'right' })
  }
}

// Texto corrido com quebra de página automática. Linhas "## " viram títulos.
export function textoPdf(doc: jsPDF, texto: string, y: number, margem = 16) {
  const w = doc.internal.pageSize.getWidth() - margem * 2
  const h = doc.internal.pageSize.getHeight()
  for (const bruto of texto.split('\n')) {
    const titulo = bruto.startsWith('## ')
    const linha = titulo ? bruto.slice(3) : bruto
    doc.setFont('helvetica', titulo ? 'bold' : 'normal')
    doc.setFontSize(titulo ? 11 : 10)
    const partes = linha.trim() === '' ? [''] : doc.splitTextToSize(linha, w)
    for (const p of partes) {
      if (y > h - 20) {
        doc.addPage()
        y = 20
      }
      doc.text(p, margem, y)
      y += titulo ? 6.5 : 5
    }
    if (titulo) y += 1
  }
  return y
}

export function baixarPdf(doc: jsPDF, nome: string) {
  doc.save(nome.endsWith('.pdf') ? nome : `${nome}.pdf`)
}
