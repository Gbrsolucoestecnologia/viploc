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
    QRCode.toDataURL(codigo, { margin: 0, width: 440, color: { dark: '#4A2A6E', light: '#FFFFFF' } }).then((u) => ok && setQr(u))
    return () => { ok = false }
  }, [codigo])

  const copiar = async () => {
    try { await navigator.clipboard.writeText(codigo) } catch {
      const t = document.createElement('textarea'); t.value = codigo; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
    }
    setCopiado(true); setTimeout(() => setCopiado(false), 2500)
  }

  return (
    <div className="space-y-3">
      {!configurado && <p className="rounded-xl bg-amber-100 p-2 text-xs font-semibold text-amber-800">⚠️ Chave Pix ainda não configurada em src/config.ts</p>}
      {/* Arte do convite Pix; o QR Code dinâmico (com o valor) fica por cima do QR original */}
      <div className="relative overflow-hidden rounded-3xl shadow-lg shadow-lilas/40">
        <img src={config.artePix} alt="Presenteie com Pix" className="block w-full" loading="lazy" />
        <div className="absolute grid place-items-center rounded-[8%] bg-white" style={{ left: '41.6%', top: '30.9%', width: '38.8%', height: '33.4%' }}>
          {qr && <img src={qr} alt="QR Code Pix" className="h-[94%] w-auto" />}
        </div>
      </div>
      <p className="text-center text-sm text-uva/75">Recebedor: <strong>{config.pix.recebedor}</strong>{centavos > 0 && <> · valor já incluído no QR</>}</p>
      <button type="button" onClick={copiar} className="botao w-full">{copiado ? 'Copiado! ✅' : '📋 Copiar Pix Copia e Cola'}</button>
    </div>
  )
}
