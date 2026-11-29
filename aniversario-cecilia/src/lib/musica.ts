// Caixinha de música gerada com Web Audio (Canção de Ninar de Brahms, domínio público).
// Nenhum arquivo de áudio para baixar: leve no 4G.
const N: Record<string, number> = {
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, Bb5: 932.33, C6: 1046.5, D6: 1174.66, E6: 1318.51, F6: 1396.91,
}
// [nota, duração em tempos]
const MELODIA: [string, number][] = [
  ['E5', .5], ['E5', .5], ['G5', 2], ['E5', .5], ['E5', .5], ['G5', 2],
  ['E5', .5], ['G5', .5], ['C6', 1], ['Bb5', 1.5], ['A5', .5], ['A5', 1], ['G5', 1],
  ['D5', .5], ['E5', .5], ['F5', 1], ['D5', 1], ['D5', .5], ['E5', .5], ['F5', 2],
  ['D5', .5], ['F5', .5], ['Bb5', .5], ['A5', .5], ['G5', 1], ['Bb5', 1], ['C6', 2],
  ['C5', .5], ['C5', .5], ['C6', 2], ['A5', .5], ['F5', .5], ['G5', 2],
  ['E5', .5], ['C5', .5], ['F5', 1], ['G5', 1], ['A5', 1], ['G5', 2],
  ['C5', .5], ['C5', .5], ['C6', 2], ['A5', .5], ['F5', .5], ['G5', 2],
  ['E5', .5], ['C5', .5], ['F5', 1], ['E5', 1], ['D5', 1], ['C5', 3],
]
const TEMPO = 0.62

let ctx: AudioContext | null = null
let master: GainNode | null = null
let timer: number | undefined
let tocando = false

function nota(freq: number, t: number) {
  if (!ctx || !master) return
  for (const [mult, vol] of [[1, 0.5], [2, 0.12], [3.01, 0.05]] as const) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.value = freq * mult
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + 1.7)
  }
}

function agendar() {
  if (!ctx) return
  let t = ctx.currentTime + 0.1
  for (const [n, d] of MELODIA) { nota(N[n], t); t += d * TEMPO }
  const total = (t - ctx.currentTime + 1.2) * 1000
  timer = window.setTimeout(() => tocando && agendar(), total)
}

export function tocarMusica() {
  if (tocando) return
  try {
    ctx ??= new AudioContext()
    if (!master) {
      master = ctx.createGain()
      master.gain.value = 0.16
      master.connect(ctx.destination)
    }
    ctx.resume()
    master.gain.setTargetAtTime(0.16, ctx.currentTime, 0.3)
    tocando = true
    agendar()
  } catch { /* navegador sem áudio */ }
}

export function pararMusica() {
  tocando = false
  clearTimeout(timer)
  if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.15)
  setTimeout(() => { if (!tocando) ctx?.suspend() }, 600)
}
