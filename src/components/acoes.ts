import { createContext, useContext } from 'react'

export type Legal = 'termos-locacao' | 'termos-uso' | 'privacidade'

// Ações globais do site, disponíveis para qualquer seção.
type Acoes = {
  alugar: (pre?: { motoId?: string; planoId?: string }) => void
  verMoto: (motoId: string) => void
  abrirLegal: (qual: Legal) => void
}

export const AcoesContext = createContext<Acoes>({ alugar: () => {}, verMoto: () => {}, abrirLegal: () => {} })
export const useAcoes = () => useContext(AcoesContext)
