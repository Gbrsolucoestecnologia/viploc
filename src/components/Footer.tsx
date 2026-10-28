import { config, whatsappLink } from '../config'

const ano = new Date().getFullYear()

export function Footer() {
  return (
    <footer className="bg-ink">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 text-sm text-muted sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <img src="/img/logo.png" alt="VIP Loc — Locação de motos" width={1356} height={450} loading="lazy" className="h-16 w-auto self-start mix-blend-lighten" />
          <span className="font-display font-extrabold uppercase italic tracking-wider text-text-2">Liberdade sobre duas rodas</span>
          <span>CNPJ {config.cnpj}</span>
        </div>
        <div className="flex flex-col gap-2.5">
          <strong className="text-text">Endereço</strong>
          <span>{config.endereco}</span>
          <span>{config.cidade}</span>
        </div>
        <div className="flex flex-col gap-2.5">
          <strong className="text-text">Contato</strong>
          <a href={whatsappLink()} target="_blank" rel="noopener" className="transition hover:text-gold">
            WhatsApp {config.whatsappExibicao}
          </a>
          <a href={config.instagramUrl} target="_blank" rel="noopener" className="transition hover:text-gold">
            Instagram {config.instagram}
          </a>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-5 text-[13px] text-[#78716c] sm:px-6">
          © {ano} VIP Loc — Locação de Motos. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  )
}
