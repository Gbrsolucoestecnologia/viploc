import QRCode from 'qrcode'
import { useEffect, useMemo, useState } from 'react'
import { config, preenchido } from '../config'
import { gerarPix } from '../lib/pix'

export function PixBox({ centavos }: { centavos: number }) {
  const codigo = useMemo(() => gerarPix({ chave: config.pix.chave, nome: config.pix.recebedor, cidade: config.pix.cidade, valor: centavos / 100 }), [centavos])
  const [qr, setQr] = useState('')
  const [copiado, setCopiado] = useState(false)
  const configurado = preenchido(config.pix.chave)

  useEffect(() => {
    let ok = true
    QRCode.toDataURL(codigo, { margin: 1, width: 440, color: { dark: '#4A2A6E', light: '#FFFFFF' } }).then((u) => ok && setQr(u))
    return () => { ok = false }
  }, [codigo])

  const copiar = async () => {
    try { await navigator.clipboard.writeText(codigo) } catch {
      const t = document.createElement('textarea'); t.value = codigo; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
    }
    setCopiado(true); setTimeout(() => setCopiado(false), 2500)
  }

  return (
    <div className="rounded-3xl border-2 border-dashed border-lilas bg-white/80 p-4 text-center">
      {!configurado && <p className="mb-2 rounded-xl bg-amber-100 p-2 text-xs font-semibold text-amber-800">⚠️ Chave Pix ainda não configurada em src/config.ts</p>}
      <div className="mx-auto w-52 rounded-2xl border-4 border-rosa-claro bg-white p-2">
        {qr ? <img src={qr} alt="QR Code Pix" className="w-full" /> : <div className="aspect-square" />}
      </div>
      <p className="mt-2 text-sm text-uva/75">Recebedor: <strong>{config.pix.recebedor}</strong></p>
      <button type="button" onClick={copiar} className="botao mt-3 w-full">{copiado ? 'Copiado! ✅' : '📋 Copiar Pix Copia e Cola'}</button>
    </div>
  )
}
