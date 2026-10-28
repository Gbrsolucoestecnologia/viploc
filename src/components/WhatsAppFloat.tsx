import { motion } from 'framer-motion'
import { whatsappLink } from '../config'
import { WhatsAppIcon } from './WhatsAppIcon'

export function WhatsAppFloat() {
  return (
    <motion.a
      href={whatsappLink()}
      target="_blank"
      rel="noopener"
      aria-label="Falar com a VIP Loc no WhatsApp"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 1.2, type: 'spring', stiffness: 260, damping: 18 }}
      whileHover={{ scale: 1.08 }}
      className="fixed right-4 bottom-4 z-40 flex size-15 items-center justify-center rounded-full bg-[#25d366] text-white shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6)] sm:right-6 sm:bottom-6"
    >
      <span className="absolute inset-0 animate-wa-pulse rounded-full border-2 border-[#25d366]" aria-hidden="true" />
      <WhatsAppIcon size={30} />
    </motion.a>
  )
}
