import { cabecalhoPdf, novoPdf, rodapePdf } from './pdf'

export type ColunaExport<T> = [titulo: string, valor: (linha: T) => string | number | null | undefined]

export async function exportarExcel<T>(nome: string, colunas: ColunaExport<T>[], linhas: T[]) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const cabecalho = colunas.map(([t]) => ({ value: t, fontWeight: 'bold' as const }))
  const dados = linhas.map((l) =>
    colunas.map(([, f]) => {
      const v = f(l)
      return v == null || v === '' ? null : { value: v }
    }),
  )
  await writeXlsxFile([cabecalho, ...dados]).toFile(`${nome}.xlsx`)
}

export async function exportarPdf<T>(titulo: string, colunas: ColunaExport<T>[], linhas: T[], filtro?: string) {
  const doc = await novoPdf(colunas.length > 6 ? 'l' : 'p')
  const { default: autoTable } = await import('jspdf-autotable')
  const y = await cabecalhoPdf(doc, titulo, filtro)
  autoTable(doc, {
    startY: y,
    head: [colunas.map(([t]) => t)],
    body: linhas.map((l) => colunas.map(([, f]) => String(f(l) ?? ''))),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [18, 18, 18], textColor: [245, 217, 122] },
    alternateRowStyles: { fillColor: [246, 246, 246] },
    margin: { left: 12, right: 12 },
  })
  rodapePdf(doc, `VIP LOC · gerado em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' })}`)
  doc.save(`${titulo.toLowerCase().replace(/\s+/g, '-')}.pdf`)
}
