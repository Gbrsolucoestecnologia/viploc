import { useCallback, useEffect, useSyncExternalStore } from 'react'

// Tema do painel (escuro/claro), guardado no navegador de cada pessoa.
export type Tema = 'escuro' | 'claro'
const CHAVE = 'viploc-tema'
const ouvintes = new Set<() => void>()

function ler(): Tema {
  try {
    return localStorage.getItem(CHAVE) === 'claro' ? 'claro' : 'escuro'
  } catch {
    return 'escuro'
  }
}
let atual: Tema = ler()

function aplicar() {
  document.documentElement.dataset.tema = atual
}

export function definirTema(t: Tema) {
  atual = t
  try {
    localStorage.setItem(CHAVE, t)
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
  aplicar()
  ouvintes.forEach((f) => f())
}

// Liga o tema enquanto o painel está aberto e tira ao sair (o site público não usa).
export function useTemaPainel() {
  useEffect(() => {
    aplicar()
    return () => {
      delete document.documentElement.dataset.tema
    }
  }, [])
}

export function useTema() {
  const tema = useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => atual,
  )
  const alternar = useCallback(() => definirTema(atual === 'claro' ? 'escuro' : 'claro'), [])
  return { tema, alternar }
}
