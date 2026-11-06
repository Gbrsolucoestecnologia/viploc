import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { fadeUp, inView, stagger } from './motion'

type Props = { id: string; eyebrow: string; title: ReactNode; text?: ReactNode; center?: boolean }

export function SectionHeading({ id, eyebrow, title, text, center }: Props) {
  return (
    <motion.div
      {...inView}
      variants={stagger(0, 0.08)}
      className={
        center
          ? 'mx-auto flex max-w-3xl flex-col items-center gap-4 text-center'
          : 'grid gap-5 md:grid-cols-[1.3fr_1fr] md:items-end md:gap-10'
      }
    >
      <div className={`flex flex-col gap-4 ${center ? 'items-center' : ''}`}>
        <motion.span variants={fadeUp} className="eyebrow flex items-center gap-3">
          <span className="h-px w-8 bg-gold" aria-hidden="true" />
          {eyebrow}
        </motion.span>
        <motion.h2 id={id} variants={fadeUp} className="display text-[clamp(30px,4.6vw,56px)]">
          {title}
        </motion.h2>
      </div>
      {text && (
        <motion.p variants={fadeUp} className="max-w-md text-[17px] leading-relaxed text-muted md:justify-self-end">
          {text}
        </motion.p>
      )}
    </motion.div>
  )
}
