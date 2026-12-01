// Gerador de PDF mínimo (sem dependências): texto Helvetica com acentos
// (WinAnsi), retângulos e linhas, várias páginas A4. Suficiente para relatórios.

const LARG: number[] = [ // larguras Helvetica (AFM) dos caracteres 32–126, em 1/1000
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833,
  556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]
const NEG: number[] = [ // Helvetica-Bold
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889,
  611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
]
const SEM_ACENTO = (c: string) => c.normalize('NFD').replace(/[̀-ͯ]/g, '')

export type Cor = [number, number, number]
export const PRETO: Cor = [0.03, 0.03, 0.03]
export const OURO: Cor = [0.83, 0.69, 0.22]
export const CINZA: Cor = [0.45, 0.45, 0.45]
export const BRANCO: Cor = [1, 1, 1]
export const VERDE: Cor = [0.13, 0.6, 0.33]
export const VERMELHO: Cor = [0.8, 0.2, 0.2]

export class Pdf {
  readonly W = 595.28
  readonly H = 841.89
  private paginas: string[][] = []
  private atual: string[] = []

  constructor() {
    this.novaPagina()
  }
  novaPagina() {
    this.atual = []
    this.paginas.push(this.atual)
  }
  largura(t: string, tam: number, negrito = false) {
    const tab = negrito ? NEG : LARG
    let w = 0
    for (const ch of t) {
      const c = SEM_ACENTO(ch).charCodeAt(0)
      w += c >= 32 && c <= 126 ? tab[c - 32] : 556
    }
    return (w * tam) / 1000
  }
  // y é medido a partir do TOPO da página (mais natural para relatórios).
  texto(x: number, y: number, t: string, o: { tam?: number; negrito?: boolean; cor?: Cor; alinhar?: 'esq' | 'dir' | 'centro' } = {}) {
    const tam = o.tam ?? 10
    const w = this.largura(t, tam, o.negrito)
    const px = o.alinhar === 'dir' ? x - w : o.alinhar === 'centro' ? x - w / 2 : x
    const [r, g, b] = o.cor ?? PRETO
    this.atual.push(`BT /${o.negrito ? 'F2' : 'F1'} ${tam} Tf ${r} ${g} ${b} rg ${px.toFixed(2)} ${(this.H - y).toFixed(2)} Td (${escapar(t)}) Tj ET`)
  }
  retangulo(x: number, y: number, w: number, h: number, cor: Cor) {
    this.atual.push(`${cor.join(' ')} rg ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)
  }
  linha(x1: number, y1: number, x2: number, y2: number, cor: Cor = [0.85, 0.85, 0.85], esp = 0.5) {
    this.atual.push(`${cor.join(' ')} RG ${esp} w ${x1.toFixed(2)} ${(this.H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(this.H - y2).toFixed(2)} l S`)
  }
  // Quebra o texto em linhas que cabem na largura.
  quebrar(t: string, larguraMax: number, tam: number) {
    const linhas: string[] = []
    let atual = ''
    for (const palavra of t.split(/\s+/)) {
      const teste = atual ? `${atual} ${palavra}` : palavra
      if (this.largura(teste, tam) > larguraMax && atual) {
        linhas.push(atual)
        atual = palavra
      } else atual = teste
    }
    if (atual) linhas.push(atual)
    return linhas
  }
  get numPaginas() {
    return this.paginas.length
  }
  irPara(i: number) {
    this.atual = this.paginas[i]
  }

  gerar(): Uint8Array {
    const objs: string[] = []
    const add = (s: string) => objs.push(s) // índice + 1 = número do objeto
    add('<< /Type /Catalog /Pages 2 0 R >>')
    add('') // Pages (preenchido depois)
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
    const kids: number[] = []
    for (const p of this.paginas) {
      const conteudo = p.join('\n')
      add(`<< /Length ${latin1(conteudo).length} >>\nstream\n${conteudo}\nendstream`)
      const nConteudo = objs.length
      add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${nConteudo} 0 R >>`)
      kids.push(objs.length)
    }
    objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`
    let saida = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'
    const offsets: number[] = []
    objs.forEach((o, i) => {
      offsets.push(latin1(saida).length)
      saida += `${i + 1} 0 obj\n${o}\nendobj\n`
    })
    const xref = latin1(saida).length
    saida += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
    saida += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
    return latin1(saida)
  }
}

// Texto para WinAnsi (Latin-1); caracteres fora viram "?".
function latin1(s: string) {
  const b = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    b[i] = c < 256 ? c : 63
  }
  return b
}
function escapar(t: string) {
  return t
    .replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/ /g, ' ')
    .replace(/[^\x20-\xFF]/g, '?')
    .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}
