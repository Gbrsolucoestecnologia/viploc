import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'

export type Ponto = { id: string; lat: number; lon: number; titulo: string; sub?: string; cor?: string; link?: string }

// Mapa (OpenStreetMap + Leaflet). Marcadores circulares, sem imagens externas.
export function Mapa({ pontos, altura = 'h-80', area }: { pontos: Ponto[]; altura?: string; area?: { lat: number; lon: number; raio_km: number } | null }) {
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!caixa.current) return
    let mapa: import('leaflet').Map | null = null
    let vivo = true
    ;(async () => {
      const L = await import('leaflet')
      if (!vivo || !caixa.current) return
      mapa = L.map(caixa.current, { zoomControl: true, attributionControl: true })
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa)
      const limites: [number, number][] = []
      if (area) {
        L.circle([area.lat, area.lon], { radius: area.raio_km * 1000, color: '#D4AF37', weight: 1, fillOpacity: 0.04, dashArray: '4 6' }).addTo(mapa)
        limites.push([area.lat, area.lon])
      }
      for (const p of pontos) {
        const m = L.circleMarker([p.lat, p.lon], { radius: 9, color: '#080808', weight: 2, fillColor: p.cor ?? '#D4AF37', fillOpacity: 1 }).addTo(mapa)
        const div = document.createElement('div')
        const t = document.createElement(p.link ? 'a' : 'strong')
        t.textContent = p.titulo
        if (p.link) (t as HTMLAnchorElement).href = p.link
        t.setAttribute('style', 'font-weight:700;color:#080808')
        div.append(t)
        if (p.sub) {
          const s = document.createElement('div')
          s.textContent = p.sub
          s.setAttribute('style', 'color:#444;font-size:12px')
          div.append(s)
        }
        m.bindPopup(div)
        limites.push([p.lat, p.lon])
      }
      if (limites.length === 1) mapa.setView(limites[0], 15)
      else if (limites.length) mapa.fitBounds(limites, { padding: [30, 30], maxZoom: 15 })
      else mapa.setView([-3.7319, -38.5267], 12) // Fortaleza
    })()
    return () => {
      vivo = false
      mapa?.remove()
    }
  }, [pontos, area])
  return <div ref={caixa} className={`${altura} w-full overflow-hidden rounded-[14px] border border-borda bg-painel-2 [&_.leaflet-control-attribution]:text-[10px]`} role="region" aria-label="Mapa" />
}
