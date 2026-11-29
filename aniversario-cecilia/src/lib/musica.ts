// Valsa de princesa animada (melodia original), tocada como caixinha de música
// com acompanhamento de valsa. Gerada com Web Audio: nenhum arquivo para baixar.
const f = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const NOTA: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const m = (n: string) => 12 * (Number(n.at(-1)) + 1) + NOTA[n[0]] + (n.includes('#') ? 1 : 0)

// compassos de valsa (3 tempos): [acorde, melodia como "nota:tempos"]
const COMPASSOS: [string, string][] = [
  ['C', 'G5:1 C6:1 E6:1'], ['C', 'D6:2 C6:1'], ['F', 'A5:1 C6:1 F6:1'], ['F', 'E6:2 D6:1'],
  ['G', 'B5:1 D6:1 G6:1'], ['G', 'F6:1 E6:1 D6:1'], ['C', 'E6:1 D6:1 C6:1'], ['G', 'D6:3'],
  ['C', 'G5:1 C6:1 E6:1'], ['C', 'G6:2 E6:1'], ['F', 'F6:1 E6:1 D6:1'], ['A', 'C#6:1 E6:1 A6:1'],
  ['D', 'F6:1 E6:1 D6:1'], ['G', 'E6:1 D6:1 B5:1'], ['C', 'C6:1 E6:1 G6:1'], ['C', 'C7:2 R:1'],
  ['F', 'A6:1 G6:1 F6:1'], ['C', 'G6:1 E6:1 C6:1'], ['D', 'F#6:1 E6:1 D6:1'], ['G', 'G6:2 D6:1'],
  ['F', 'A6:1 G6:1 F6:1'], ['C', 'E6:1 G6:1 C7:1'], ['G', 'B6:1 A6:1 G6:1'], ['C', 'C7:2 R:1'],
]
const ACORDES: Record<string, string[]> = {
  C: ['C3', 'E4', 'G4'], F: ['F3', 'A4', 'C5'], G: ['G2', 'B4', 'D5'], A: ['A2', 'C#5', 'E5'], D: ['D3', 'F#4', 'A4'],
}
const TEMPO = 0.34 // segundos por tempo (valsa animada)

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
  for (const [acorde, mel] of COMPASSOS) {
    const [baixo, ...resto] = ACORDES[acorde]
    som(f(m(baixo)), t, .32, .9, false) // "um"
    for (const k of [1, 2]) for (const n of resto) som(f(m(n)), t + k * TEMPO, .1, .4, false) // "dois, três"
    let tm = t
    for (const item of mel.split(' ')) {
      const [n, d] = item.split(':')
      if (n !== 'R') som(f(m(n)), tm, .38, 1.1)
      tm += Number(d) * TEMPO
    }
    t += 3 * TEMPO
  }
  som(f(m('C7')), t - TEMPO, .15, 1.5); som(f(m('G7')), t - TEMPO / 2, .1, 1.5) // brilhinho final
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
