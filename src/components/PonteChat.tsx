import { useEffect } from 'react'
import { config } from '../config'
import { motos } from '../data/motos'
import { planos } from '../data/planos'
import { cadastrarPeloChat } from '../lib/leads'
import { useAcoes } from './acoes'

// Entrega ao atendente virtual (public/chat/viploc-chat.js) os dados do site
// e a ação de abrir o formulário de locação.
declare global {
  interface Window {
    __VIPLOC?: { cfg: typeof config; motos: typeof motos; planos: typeof planos; cadastrar: typeof cadastrarPeloChat }
    __VIPLOC_acoes?: ReturnType<typeof useAcoes>
  }
}

export function PonteChat() {
  const acoes = useAcoes()
  useEffect(() => {
    window.__VIPLOC_acoes = acoes
  }, [acoes])
  useEffect(() => {
    window.__VIPLOC = { cfg: config, motos, planos, cadastrar: cadastrarPeloChat }
    window.dispatchEvent(new Event('viploc:pronto'))
  }, [])
  return null
}
