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

type AutoTable = (typeof import('jspdf-autotable'))['default']
let autoTable: AutoTable | null = null

export async function novoPdf(orientacao: 'p' | 'l' = 'p') {
  const [{ jsPDF }, at] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  autoTable = at.default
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

// Texto corrido com quebra de página automática. Marcações aceitas nos modelos:
//   "# Título"            título central do documento
//   "## Título"           título de cláusula (com filete dourado)
//   "| A | B | C | D |"   linhas seguidas viram tabela; "|# Título|" vira faixa de cabeçalho
//   "PARÁGRAFO ...:"      o rótulo até os dois-pontos sai em negrito
//   "[[assinatura|Papel 1|Nome 1|Papel 2|Nome 2]]"  bloco de assinatura em duas colunas
const OURO: [number, number, number] = [212, 175, 55]
const ROTULO = /^((?:PARÁGRAFO|PARAGRAFO|Parágrafo) [^:]{1,40}:|(?:LOCADORA|LOCATÁRIO|LOCATÁRIO\(A\)|VEÍCULO|CONDIÇÕES|VENDEDORA|COMPRADOR\(A\)):)\s*/

function paragrafo(doc: jsPDF, linha: string, y: number, margem: number, w: number, h: number) {
  doc.setFontSize(10)
  const m = linha.match(ROTULO)
  const rotulo = m ? m[1] : ''
  let resto = m ? linha.slice(m[0].length) : linha
  const linhas: { pre: string; txt: string; larg: number }[] = []
  doc.setFont('helvetica', 'bold')
  const pw = rotulo ? doc.getTextWidth(rotulo) + 1.4 : 0
  doc.setFont('helvetica', 'normal')
  if (rotulo) {
    const primeira = (doc.splitTextToSize(resto, w - pw) as string[])[0] ?? ''
    linhas.push({ pre: rotulo, txt: primeira, larg: w - pw })
    resto = resto.slice(primeira.length).trim()
  }
  if (resto || !rotulo) for (const t of (resto.trim() === '' ? [''] : (doc.splitTextToSize(resto, w) as string[]))) linhas.push({ pre: '', txt: t, larg: w })
  linhas.forEach((l, i) => {
    if (y > h - 20) {
      doc.addPage()
      y = 20
    }
    let x = margem
    if (l.pre) {
      doc.setFont('helvetica', 'bold')
      doc.text(l.pre, x, y)
      x += pw
      doc.setFont('helvetica', 'normal')
    }
    const ultima = i === linhas.length - 1
    if (!ultima && l.txt.includes(' ')) doc.text(l.txt, x, y, { align: 'justify', maxWidth: l.larg })
    else doc.text(l.txt, x, y)
    y += 4.8
  })
  return y + 0.6
}

function tabela(doc: jsPDF, linhas: string[], y: number, margem: number) {
  const rows = linhas.map((l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()))
  const ncol = Math.max(2, ...rows.filter((r) => !r[0].startsWith('#')).map((r) => r.length))
  const corpo = rows.map((r) => {
    if (r[0].startsWith('#')) {
      return [{ content: r[0].replace(/^#\s*/, ''), colSpan: ncol, styles: { fillColor: [12, 12, 12] as [number, number, number], textColor: OURO, fontStyle: 'bold' as const, fontSize: 9, cellPadding: { top: 1.8, bottom: 1.8, left: 3, right: 3 } } }]
    }
    const cel = r.map((c, i) => (i % 2 === 0 && ncol > 1 ? { content: c, styles: { fontStyle: 'bold' as const, textColor: [70, 70, 70] as [number, number, number], fillColor: [246, 242, 230] as [number, number, number] } } : { content: c }))
    if (cel.length < ncol) (cel[cel.length - 1] as { colSpan?: number }).colSpan = ncol - cel.length + 1
    return cel
  })
  const larg = doc.internal.pageSize.getWidth() - margem * 2
  const colRot = ncol >= 4 ? 26 : 38
  const columnStyles: Record<number, { cellWidth: number }> = {}
  for (let i = 0; i < ncol; i += 2) columnStyles[i] = { cellWidth: colRot }
  if (!autoTable) return y
  autoTable(doc, {
    startY: y,
    margin: { left: margem, right: margem, top: 20, bottom: 18 },
    tableWidth: larg,
    body: corpo,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.6, cellPadding: { top: 1.5, bottom: 1.5, left: 2.4, right: 2.4 }, lineColor: [215, 205, 175], lineWidth: 0.2, textColor: [25, 25, 25], valign: 'middle' },
    columnStyles,
  })
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
}

function assinaturas(doc: jsPDF, partes: string[], y: number, margem: number, h: number) {
  const w = doc.internal.pageSize.getWidth()
  const col = (w - margem * 2 - 14) / 2
  if (y > h - 48) {
    doc.addPage()
    y = 24
  }
  y += 14
  let maxY = y
  for (let k = 0; k < 2; k++) {
    const papel = partes[k * 2] ?? ''
    const nome = partes[k * 2 + 1] ?? ''
    if (!papel && !nome) continue
    const x = margem + k * (col + 14)
    doc.setDrawColor(40, 40, 40)
    doc.setLineWidth(0.3)
    doc.line(x, y, x + col, y)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(20, 20, 20)
    doc.text(papel, x + col / 2, y + 4.5, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(70, 70, 70)
    let yy = y + 9
    for (const linha of nome.split(' / ')) for (const t of doc.splitTextToSize(linha, col) as string[]) {
      doc.text(t, x + col / 2, yy, { align: 'center' })
      yy += 4
    }
    maxY = Math.max(maxY, yy)
  }
  doc.setTextColor(20, 20, 20)
  return maxY + 4
}

export function textoPdf(doc: jsPDF, texto: string, y: number, margem = 16) {
  const pw = doc.internal.pageSize.getWidth()
  const w = pw - margem * 2
  const h = doc.internal.pageSize.getHeight()
  const linhas = texto.split('\n')
  doc.setTextColor(20, 20, 20)
  for (let i = 0; i < linhas.length; i++) {
    const bruto = linhas[i]
    if (bruto.trim().startsWith('|')) {
      const grupo: string[] = []
      while (i < linhas.length && linhas[i].trim().startsWith('|')) grupo.push(linhas[i++])
      i--
      y = tabela(doc, grupo, y, margem)
      continue
    }
    const ass = bruto.trim().match(/^\[\[assinatura\|(.*)\]\]$/)
    if (ass) {
      y = assinaturas(doc, ass[1].split('|').map((p) => p.trim()), y, margem, h)
      continue
    }
    if (bruto.startsWith('# ')) {
      if (y > h - 40) {
        doc.addPage()
        y = 20
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      for (const p of doc.splitTextToSize(bruto.slice(2), w) as string[]) {
        doc.text(p, pw / 2, y, { align: 'center' })
        y += 6.5
      }
      doc.setDrawColor(...OURO)
      doc.setLineWidth(0.5)
      doc.line(pw / 2 - 22, y - 3, pw / 2 + 22, y - 3)
      y += 2
      continue
    }
    if (bruto.startsWith('## ')) {
      if (y > h - 34) {
        doc.addPage()
        y = 20
      }
      y += 2
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10.5)
      const partes = doc.splitTextToSize(bruto.slice(3), w - 4) as string[]
      doc.setFillColor(...OURO)
      doc.rect(margem, y - 3.8, 1.2, partes.length * 5.6 - 0.6, 'F')
      for (const p of partes) {
        doc.text(p, margem + 3.5, y)
        y += 5.6
      }
      doc.setDrawColor(230, 222, 200)
      doc.setLineWidth(0.2)
      doc.line(margem, y - 3, margem + w, y - 3)
      y += 1.5
      continue
    }
    if (bruto.trim() === '') {
      y += 3
      continue
    }
    y = paragrafo(doc, bruto, y, margem, w, h)
  }
  return y
}

export function baixarPdf(doc: jsPDF, nome: string) {
  doc.save(nome.endsWith('.pdf') ? nome : `${nome}.pdf`)
}
