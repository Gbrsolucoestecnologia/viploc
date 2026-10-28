import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { fadeUp, inView, stagger } from './motion'

type Props = {
  eyebrow?: string
  title: ReactNode
  text?: ReactNode
  center?: boolean
  light?: boolean
}

export function SectionHeading({ eyebrow, title, text, center, light }: Props) {
  return (
    <motion.div
      {...inView}
      variants={stagger(0, 0.08)}
      className={
        center
          ? 'mx-auto flex max-w-2xl flex-col items-center gap-4 text-center'
          : 'flex flex-col gap-5 md:flex-row md:items-end md:justify-between'
      }
    >
      <div className="flex flex-col gap-3.5">
        {eyebrow && (
          <motion.span variants={fadeUp} className={light ? 'eyebrow text-ink-muted' : 'eyebrow'}>
            {eyebrow}
          </motion.span>
        )}
        <motion.h2 variants={fadeUp} className="title-display max-w-2xl text-[clamp(32px,4.4vw,52px)]">
          {title}
        </motion.h2>
      </div>
      {text && (
        <motion.p
          variants={fadeUp}
          className={`max-w-md text-[17px] leading-relaxed ${light ? 'text-ink-muted' : 'text-muted'}`}
        >
          {text}
        </motion.p>
      )}
    </motion.div>
  )
}
