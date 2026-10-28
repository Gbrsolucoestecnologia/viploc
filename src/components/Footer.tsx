import { config, whatsappLink } from '../config'

export function Footer() {
  return (
    <footer className="bg-ink pb-20 sm:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 text-sm text-muted sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <img src="/img/logo-480.webp" alt="VIP Loc — Locação de motos" width={480} height={159} loading="lazy" className="h-16 w-auto self-start mix-blend-lighten" />
          <span className="font-display font-extrabold uppercase italic tracking-wider text-text-2">Liberdade sobre duas rodas</span>
          <span>CNPJ {config.cnpj}</span>
        </div>
        <div className="flex flex-col gap-2.5">
          <strong className="text-text">Endereço</strong>
          <span>{config.endereco}</span>
          <span>{config.cidade}</span>
        </div>
        <div className="flex flex-col gap-2.5">
          <strong className="text-text">Horário</strong>
          {config.horario.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <strong className="mb-1.5 text-text">Contato</strong>
          <a href={whatsappLink()} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center transition hover:text-gold">
            WhatsApp {config.whatsappExibicao}
          </a>
          <a href={config.instagramUrl} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center transition hover:text-gold">
            Instagram {config.instagram}
          </a>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-5 text-[13px] text-[#8a837e] sm:px-6">© 2026 VIP Loc. Todos os direitos reservados.</p>
      </div>
    </footer>
  )
}
