// Pequeno motor de partículas em canvas: glitter + borboletinhas.
export const CORES = ['#F4A6C8', '#C8A2D8', '#E8C27A', '#9B72CF', '#FFFFFF', '#F9D5E5']

export interface P {
  x: number; y: number; vx: number; vy: number; vida: number; max: number
  r: number; cor: string; tipo: 'brilho' | 'ponto' | 'borboleta'; rot: number; vr: number
}

export function criar(x: number, y: number, o: Partial<P> = {}): P {
  const max = o.max ?? 60 + Math.random() * 60
  return {
    x, y, vx: (Math.random() - 0.5) * 1.2, vy: Math.random() * 0.6 + 0.2,
    vida: max, max, r: 1 + Math.random() * 2.6,
    cor: CORES[(Math.random() * CORES.length) | 0], tipo: Math.random() < 0.35 ? 'brilho' : 'ponto',
    rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2, ...o,
  }
}

function brilho(c: CanvasRenderingContext2D, r: number) {
  c.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    c.lineTo(Math.cos(a) * r * 2.6, Math.sin(a) * r * 2.6)
    c.lineTo(Math.cos(a + Math.PI / 4) * r * 0.6, Math.sin(a + Math.PI / 4) * r * 0.6)
  }
  c.closePath(); c.fill()
}

function borboleta(c: CanvasRenderingContext2D, r: number, t: number) {
  const abre = 0.35 + Math.abs(Math.sin(t * 0.35)) * 0.65
  c.save(); c.scale(abre, 1)
  c.beginPath(); c.ellipse(-r * 0.9, -r * 0.5, r, r * 0.8, -0.5, 0, 7); c.fill()
  c.beginPath(); c.ellipse(r * 0.9, -r * 0.5, r, r * 0.8, 0.5, 0, 7); c.fill()
  c.beginPath(); c.ellipse(-r * 0.6, r * 0.6, r * 0.6, r * 0.5, 0.5, 0, 7); c.fill()
  c.beginPath(); c.ellipse(r * 0.6, r * 0.6, r * 0.6, r * 0.5, -0.5, 0, 7); c.fill()
  c.restore()
}

export function desenhar(c: CanvasRenderingContext2D, ps: P[], gravidade = 0.015) {
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]
    p.vida--
    if (p.vida <= 0) { ps.splice(i, 1); continue }
    p.vy += gravidade; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr
    const a = Math.min(1, p.vida / p.max * 1.6)
    c.globalAlpha = p.tipo === 'brilho' ? a * (0.5 + 0.5 * Math.sin(p.vida * 0.5)) : a
    c.fillStyle = p.cor
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot)
    if (p.tipo === 'brilho') brilho(c, p.r)
    else if (p.tipo === 'borboleta') borboleta(c, p.r, p.vida)
    else { c.beginPath(); c.arc(0, 0, p.r, 0, 7); c.fill() }
    c.restore()
  }
  c.globalAlpha = 1
}

export function ajustar(cv: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr
  const c = cv.getContext('2d')!
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  return c
}

// Confete de borboletas e glitter em tela cheia
export function confete() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const cv = document.createElement('canvas')
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:80'
  document.body.appendChild(cv)
  const c = ajustar(cv)
  const ps: P[] = []
  for (let i = 0; i < 140; i++) {
    const ang = Math.random() * Math.PI * 2, v = 3 + Math.random() * 7
    ps.push(criar(innerWidth / 2, innerHeight * 0.55, {
      vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 4, max: 120 + Math.random() * 80,
      tipo: i % 4 === 0 ? 'borboleta' : i % 2 ? 'brilho' : 'ponto', r: i % 4 === 0 ? 6 + Math.random() * 5 : 2 + Math.random() * 2.5,
    }))
  }
  const loop = () => {
    c.clearRect(0, 0, innerWidth, innerHeight)
    desenhar(c, ps, 0.09)
    if (ps.length) requestAnimationFrame(loop)
    else cv.remove()
  }
  loop()
}
