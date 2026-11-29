import { motion, AnimatePresence } from 'framer-motion';

const EASE_ORGANIC = [0.22, 1, 0.36, 1];

/**
 * Smooth page/route entrance & exit wrapper using GPU-only properties.
 */
export function PageTransition({ children, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: EASE_ORGANIC }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scroll-triggered subtle reveal for sections and editorial blocks.
 */
export function Reveal({ children, delay = 0, y = 18, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: EASE_ORGANIC }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Stagger container for grids (menus, tiers, quick actions).
 */
export function StaggerGrid({ children, className = '', stagger = 0.055 }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.38, ease: EASE_ORGANIC },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Crisp animated modal backdrop & dialog container.
 */
export function AnimatedModal({
  isOpen,
  onClose,
  children,
  overlayClassName = '',
  dialogClassName = '',
  ariaLabelledBy,
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className={overlayClassName}
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className={dialogClassName}
            role="dialog"
            aria-modal="true"
            aria-labelledby={ariaLabelledBy}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.24, ease: EASE_ORGANIC }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
