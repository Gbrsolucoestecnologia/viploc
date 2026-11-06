import { privacidade, termos, termosDeUso } from '../data/termos'
import type { Legal as Qual } from './acoes'
import { Modal } from './Modal'

export function Legal({ qual, onClose }: { qual: Qual | null; onClose: () => void }) {
  const doc =
    qual === 'privacidade'
      ? privacidade
      : qual === 'termos-uso'
        ? termosDeUso
        : qual === 'termos-locacao'
          ? { titulo: `${termos.titulo} — versão ${termos.versao}`, paragrafos: termos.paragrafos }
          : null
  return (
    <Modal open={!!doc} onClose={onClose} label={doc?.titulo ?? 'Documento'}>
      {doc && (
        <article className="flex flex-col gap-4 p-6 pr-16 sm:p-9 sm:pr-16">
          <h2 className="display text-[26px]">{doc.titulo}</h2>
          {doc.paragrafos.map((p, k) => (
            <p key={k} className="leading-relaxed text-text-2">
              {p}
            </p>
          ))}
        </article>
      )}
    </Modal>
  )
}
