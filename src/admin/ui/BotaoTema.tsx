import { Moon, Sun } from 'lucide-react'
import { useTema } from '../lib/tema'

// Botão bem visível para trocar entre tema escuro e claro.
export function BotaoTema({ completo = false }: { completo?: boolean }) {
  const { tema, alternar } = useTema()
  const claro = tema === 'claro'
  const rotulo = claro ? 'Tema escuro' : 'Tema claro'
  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={`Mudar para o ${rotulo.toLowerCase()}`}
      title={`Mudar para o ${rotulo.toLowerCase()}`}
      data-tour="tema"
      className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-ouro/50 bg-ouro/12 px-3 text-[13px] font-semibold text-ouro-claro transition hover:border-ouro hover:bg-ouro/20 ${completo ? 'w-full justify-center' : ''}`}
    >
      {claro ? <Moon size={18} /> : <Sun size={18} />}
      <span className={completo ? '' : 'hidden md:inline'}>{rotulo}</span>
    </button>
  )
}
