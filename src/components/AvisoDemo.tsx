import { config } from '../config'

// Faixa que identifica o conteúdo de exemplo. Some quando modoDemonstracao = false.
export function AvisoDemo() {
  if (!config.modoDemonstracao) return null
  return (
    <div role="note" className="relative z-[45] mt-[72px] border-y border-orange/40 bg-orange/10 px-4 py-2.5 text-center text-[13px] font-semibold text-[#fdba74]">
      Conteúdo demonstrativo: motos, quantidades, planos e valores são exemplos e serão substituídos pelos dados oficiais da VIPLOC.
    </div>
  )
}
