import { Lock } from 'lucide-react'
import { config, whatsappLink } from '../config'
import { useAcoes } from './acoes'

const links = [
  { href: '#motos', label: 'Nossas Motos' },
  { href: '#planos', label: 'Planos' },
  { href: '#como-funciona', label: 'Como Funciona' },
  { href: '#clientes', label: 'Clientes' },
  { href: '#olx', label: 'Loja na OLX' },
  { href: '#localizacao', label: 'Localização' },
  { href: '#contato', label: 'Contato' },
]

export function Footer() {
  const { abrirLegal } = useAcoes()
  return (
    <footer className="border-t border-line bg-ink pb-24 sm:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 text-[15px] text-muted sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-4">
          <img src="/img/logo-viploc-600.webp" alt="VIPLOC — Locação de Motos" width={600} height={193} loading="lazy" className="h-14 w-auto self-start" />
          <p className="max-w-xs">Locação semanal de motocicletas em {config.cidade}.</p>
        </div>
        <nav aria-label="Rodapé" className="flex flex-col gap-1">
          <strong className="mb-2 text-text">Navegação</strong>
          {links.map((l) => (
            <a key={l.href} href={l.href} className="inline-flex min-h-11 items-center transition hover:text-gold">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex flex-col gap-2">
          <strong className="mb-1 text-text">Loja</strong>
          <span>{config.endereco}</span>
          <span>{config.cidade}</span>
          {config.horarios.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <strong className="mb-2 text-text">Contato</strong>
          <a href={whatsappLink()} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center transition hover:text-gold">
            WhatsApp {config.whatsappExibicao}
          </a>
          <a href={config.instagram} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center transition hover:text-gold">
            Instagram {config.instagramUsuario}
          </a>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-[13px] text-[#8a8782] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-2">
            © 2026 VIPLOC Motos. Todos os direitos reservados.
            {/* Acesso discreto à área administrativa */}
            <a href="/admin/login" aria-label="Área restrita" title="Área restrita" className="inline-flex size-8 items-center justify-center text-[#555] transition-colors hover:text-gold">
              <Lock size={15} aria-hidden="true" />
            </a>
          </p>
          <div className="flex gap-5">
            <button type="button" onClick={() => abrirLegal('termos-uso')} className="min-h-11 transition hover:text-gold">
              Termos de uso
            </button>
            <button type="button" onClick={() => abrirLegal('privacidade')} className="min-h-11 transition hover:text-gold">
              Política de privacidade
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
