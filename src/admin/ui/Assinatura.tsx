import { Eraser } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

// Assinatura com o dedo ou mouse. Devolve um PNG.
export function Assinatura({ onPronta }: { onPronta: (png: Blob | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const desenhando = useRef(false)
  const [vazia, setVazia] = useState(true)

  useEffect(() => {
    const c = canvas.current!
    const ajustar = () => {
      const r = c.getBoundingClientRect()
      c.width = r.width * devicePixelRatio
      c.height = r.height * devicePixelRatio
      const ctx = c.getContext('2d')!
      ctx.scale(devicePixelRatio, devicePixelRatio)
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#111'
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, r.width, r.height)
    }
    ajustar()
  }, [])

  const ponto = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const inicio = (e: React.PointerEvent) => {
    canvas.current!.setPointerCapture(e.pointerId)
    desenhando.current = true
    const ctx = canvas.current!.getContext('2d')!
    const [x, y] = ponto(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }
  const move = (e: React.PointerEvent) => {
    if (!desenhando.current) return
    const ctx = canvas.current!.getContext('2d')!
    const [x, y] = ponto(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  const fim = () => {
    if (!desenhando.current) return
    desenhando.current = false
    setVazia(false)
    canvas.current!.toBlob((b) => onPronta(b), 'image/png')
  }
  const limpar = () => {
    const c = canvas.current!
    const r = c.getBoundingClientRect()
    c.getContext('2d')!.fillRect(0, 0, r.width, r.height)
    setVazia(true)
    onPronta(null)
  }

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvas}
        onPointerDown={inicio}
        onPointerMove={move}
        onPointerUp={fim}
        onPointerCancel={fim}
        aria-label="Área para o cliente assinar"
        className="h-44 w-full touch-none rounded-xl border border-borda-2 bg-white"
      />
      <div className="flex items-center justify-between text-[12px] text-cinza-2">
        <span>{vazia ? 'O cliente assina com o dedo, no quadro acima.' : 'Assinatura coletada.'}</span>
        <button type="button" onClick={limpar} className="inline-flex min-h-9 items-center gap-1 text-cinza hover:text-branco"><Eraser size={14} /> Limpar</button>
      </div>
    </div>
  )
}
