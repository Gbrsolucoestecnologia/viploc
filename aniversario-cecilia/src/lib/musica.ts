// Música de fundo gerada com Web Audio: nenhum arquivo para baixar.
const f = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const NOTA: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const m = (n: string) => 12 * (Number(n.at(-1)) + 1) + NOTA[n[0]] + (n.includes('#') ? 1 : 0)

// Balada mágica "de gelo" (melodia original): acordes Lá menor–Fá–Dó–Sol,
// arpejos de piano e brilhinhos de sino, crescendo no refrão.
const COMPASSOS: [string, string][] = [
  // estrofe (calma)
  ['Am', 'E5:1 A5:1 B5:1 C6:1'], ['F', 'C6:1.5 B5:0.5 A5:2'], ['C', 'G5:1 C6:1 D6:1 E6:1'], ['G', 'D6:3 R:1'],
  ['Am', 'E5:1 A5:1 B5:1 C6:1'], ['F', 'D6:1.5 C6:0.5 A5:2'], ['C', 'G5:1 E6:1 D6:1 C6:1'], ['G', 'B5:2 D6:2'],
  // refrão (cresce)
  ['F', 'A6:1.5 G6:0.5 F6:1 E6:1'], ['C', 'E6:1.5 D6:0.5 C6:2'], ['G', 'D6:1 E6:1 G6:1.5 E6:0.5'], ['Am', 'E6:3 R:1'],
  ['F', 'A6:1.5 G6:0.5 F6:1 A6:1'], ['C', 'G6:1 E6:1 C7:2'], ['G', 'B6:1 A6:1 G6:1 D6:1'], ['C', 'C7:3 R:1'],
]
const ACORDES: Record<string, string[]> = {
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'], F: ['F2', 'C3', 'F3', 'A3', 'C4'],
  C: ['C3', 'G3', 'C4', 'E4', 'G4'], G: ['G2', 'D3', 'G3', 'B3', 'D4'],
}
const TEMPO = 0.38 // segundos por tempo

let ctx: AudioContext | null = null
let master: GainNode | null = null
let timer: number | undefined
let tocando = false

function som(freq: number, t: number, vol: number, dur: number, brilho = true) {
  if (!ctx || !master) return
  const parciais: [number, number][] = brilho ? [[1, 1], [2, .25], [3.01, .1], [4.2, .05]] : [[1, 1], [2, .15]]
  for (const [mult, v] of parciais) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'sine'; o.frequency.value = freq * mult
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol * v, t + .006)
    g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05)
  }
}

function agendar() {
  if (!ctx) return
  let t = ctx.currentTime + .1
  COMPASSOS.forEach(([acorde, mel], i) => {
    const forte = i >= 8 ? 1.35 : 1 // refrão mais cheio
    const [baixo, ...notas] = ACORDES[acorde]
    som(f(m(baixo)), t, .3 * forte, 1.6, false)
    // arpejo em colcheias: sobe e desce
    const ordem = [0, 1, 2, 3, 2, 1, 2, 3]
    ordem.forEach((k, j) => som(f(m(notas[k])), t + j * TEMPO / 2, .08 * forte, .7, false))
    let tm = t
    for (const item of mel.split(' ')) {
      const [n, d] = item.split(':')
      if (n !== 'R') som(f(m(n)), tm, .36 * forte, 1.3)
      tm += Number(d) * TEMPO
    }
    if (i % 4 === 3) { // brilhinho de gelo no fim da frase
      som(f(m('E7')), t + 3 * TEMPO, .07, 1.2); som(f(m('A7')), t + 3.5 * TEMPO, .06, 1.2)
    }
    t += 4 * TEMPO
  })
  timer = window.setTimeout(() => tocando && agendar(), (t - ctx.currentTime) * 1000 - 50)
}

export function tocarMusica() {
  if (tocando) return
  try {
    ctx ??= new AudioContext()
    if (!master) { master = ctx.createGain(); master.connect(ctx.destination) }
    ctx.resume()
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(.14, ctx.currentTime, .2)
    tocando = true
    agendar()
  } catch { /* navegador sem áudio */ }
}

export function pararMusica() {
  tocando = false
  clearTimeout(timer)
  if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, .15)
  setTimeout(() => { if (!tocando) ctx?.suspend() }, 600)
}
