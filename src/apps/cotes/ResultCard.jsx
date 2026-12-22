import { useState } from 'react'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import { slopeColor, virgule } from './utils'
import Boite from '../../ui/Boite'
import BoutonIcone from '../../ui/BoutonIcone'
import Texte from '../../ui/Texte'
import { ChevronDroit, ChevronRetour } from '../../ui/Icones'
import { SPACE_BAS, radius, space } from '../../styles/tokens'

// Un chiffre de la côte : étiquette muted au-dessus, valeur dessous.
const Chiffre = ({ etiquette, children }) => (
  <Boite sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: space[2] }}>
    <Texte variant="etiquette" sx={{ color: 'muted' }}>{etiquette}</Texte>
    <Texte variant="corps-fort" sx={{ display: 'flex', alignItems: 'center', gap: space[4], fontVariantNumeric: 'tabular-nums' }}>{children}</Texte>
  </Boite>
)

const ResultCard = ({ results, activeIdx, setActiveIdx }) => {
  const r = results[activeIdx]
  const total = results.length
  const [direction, setDirection] = useState(0)

  const prev = () => {
    if (activeIdx === 0) return
    setDirection(-1)
    setActiveIdx(i => i - 1)
  }

  const next = () => {
    if (activeIdx === total - 1) return
    setDirection(1)
    setActiveIdx(i => i + 1)
  }

  const variants = {
    enter: (dir) => ({ x: dir > 0 ? 200 : -200, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir) => ({ x: dir > 0 ? -200 : 200, opacity: 0 }),
  }

  // reducedMotion="user" : Framer suit le réglage « Réduire les animations ».
  return (
    <MotionConfig reducedMotion="user">
      <Boite sx={{
        position: 'fixed',
        left: space[16],
        right: space[16],
        // Au-dessus de la barre du bas (60 px), à 12 px d'elle.
        bottom: `calc(${SPACE_BAS} + 72px)`,
        zIndex: 1000,
        bgcolor: 'surface',
        borderRadius: radius.card,
        overflow: 'hidden',
      }}>
        <AnimatePresence mode="popLayout" custom={direction}>
          <motion.div
            key={activeIdx}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) next()
              else if (info.offset.x > 60) prev()
            }}
            style={{ cursor: 'grab', width: '100%' }}
            whileTap={{ cursor: 'grabbing' }}
          >
            <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], p: space[14] }}>
              <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[8] }}>
                <Texte variant="corps-fort" noWrap sx={{ flex: '1 1 0', minWidth: 0 }}>{r.name}</Texte>
                <Texte variant="legende" sx={{ color: 'muted', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                  {activeIdx + 1} / {total}
                </Texte>
              </Boite>
              <Boite sx={{ display: 'flex', alignItems: 'flex-end', gap: space[12] }}>
                <Chiffre etiquette="Pente">
                  {/* Vraie couleur de la pente, comme sur la carte. */}
                  <Boite component="span" sx={{ width: '8px', height: '8px', borderRadius: radius.pill, flexShrink: 0, bgcolor: slopeColor(parseFloat(r.slope)) }} />
                  {virgule(r.slope)} %
                </Chiffre>
                <Chiffre etiquette="Dénivelé">{r.gain} m</Chiffre>
                <Chiffre etiquette="Longueur">{r.len} m</Chiffre>
                <Boite sx={{ display: 'flex', flexShrink: 0, mr: `-${space[8]}`, mb: `-${space[8]}` }}>
                  <BoutonIcone label="Côte précédente" disabled={activeIdx === 0} onClick={prev} sx={{ color: activeIdx === 0 ? 'track' : 'ink' }}>
                    <ChevronRetour taille={20} />
                  </BoutonIcone>
                  <BoutonIcone label="Côte suivante" disabled={activeIdx === total - 1} onClick={next} sx={{ color: activeIdx === total - 1 ? 'track' : 'ink' }}>
                    <ChevronDroit taille={20} />
                  </BoutonIcone>
                </Boite>
              </Boite>
            </Boite>
          </motion.div>
        </AnimatePresence>
      </Boite>
    </MotionConfig>
  )
}

export default ResultCard
