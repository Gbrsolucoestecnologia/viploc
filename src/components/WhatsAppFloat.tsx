import { motion } from 'framer-motion'
import { whatsappLink } from '../config'
import { cliqueWhatsApp } from '../lib/leads'
import { WhatsAppIcon } from './WhatsAppIcon'

export function WhatsAppFloat() {
  return (
    <motion.a
      href={whatsappLink('Olá! Vim pelo site da VIPLOC Motos.')}
      onClick={() => cliqueWhatsApp('botao_flutuante')}
      target="_blank"
      rel="noopener"
      aria-label="Falar com a VIPLOC no WhatsApp"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 1, type: 'spring', stiffness: 260, damping: 18 }}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.94 }}
      className="fixed right-[max(16px,env(safe-area-inset-right))] bottom-[max(16px,env(safe-area-inset-bottom))] z-40 flex size-15 items-center justify-center rounded-full bg-[#25d366] text-white shadow-[0_14px_34px_-8px_rgba(0,0,0,0.7)]"
    >
      <span className="absolute inset-0 animate-wa-pulse rounded-full border-2 border-[#25d366]" aria-hidden="true" />
      <WhatsAppIcon size={30} />
    </motion.a>
  )
}
