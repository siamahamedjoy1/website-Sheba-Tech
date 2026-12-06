import React, { useRef, useState, useEffect } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'motion/react';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  role?: string;
  tabIndex?: number;
  delay?: number;
  maxTilt?: number;
  hoverLift?: number;
  disableTilt?: boolean;
  disableEntrance?: boolean;
  glareOpacity?: number;
}

/**
 * Interactive 3D perspective card with spring mouse-tilt, subtle dynamic glare sheen,
 * and smooth GPU-composited entrance + hover elevation.
 */
export function Tilt3DCard({
  children,
  className = '',
  style,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  delay = 0,
  maxTilt = 4.5,
  hoverLift = -4,
  disableTilt = false,
  disableEntrance = false,
  glareOpacity = 0.14,
}: Tilt3DCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springCfg = { stiffness: 220, damping: 24, mass: 0.55 };
  const smoothX = useSpring(mouseX, springCfg);
  const smoothY = useSpring(mouseY, springCfg);

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-maxTilt, maxTilt]);
  const glareX = useTransform(smoothX, [-0.5, 0.5], ['15%', '85%']);
  const glareY = useTransform(smoothY, [-0.5, 0.5], ['15%', '85%']);
  const glareBg = useTransform(
    [glareX, glareY],
    ([gx, gy]) =>
      `radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,${glareOpacity}), transparent 58%)`
  );

  const allowTilt = !prefersReducedMotion && !disableTilt;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!allowTilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div style={{ perspective: '1150px' }} className="h-full">
      <motion.div
        ref={cardRef}
        role={role}
        tabIndex={tabIndex}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        initial={
          disableEntrance
            ? false
            : prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 18, rotateX: 8, scale: 0.98 }
        }
        animate={
          disableEntrance
            ? undefined
            : { opacity: 1, y: 0, rotateX: 0, scale: 1 }
        }
        transition={{
          duration: 0.36,
          delay,
          ease: [0.16, 1, 0.3, 1],
        }}
        whileHover={
          prefersReducedMotion
            ? undefined
            : {
                y: hoverLift,
                scale: 1.008,
                transition: { type: 'spring', stiffness: 320, damping: 24 },
              }
        }
        whileTap={
          onClick && !prefersReducedMotion
            ? { scale: 0.988 }
            : undefined
        }
        style={{
          transformStyle: 'preserve-3d',
          ...(allowTilt ? { rotateX, rotateY } : {}),
          ...style,
        }}
        className={`relative will-change-transform ${className}`}
      >
        {children}
        {allowTilt && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200"
            style={{
              background: glareBg,
              opacity: hovered ? 1 : 0,
            }}
          />
        )}
      </motion.div>
    </div>
  );
}

/**
 * Compact 3D Isometric Translucent Glass + Accent Cube Cluster
 * Used as a refined Web3 / 3D decorative element in hero headers and dispatch cards.
 */
export function FloatingIsoCube3D({
  size = 44,
  className = '',
  accent = 'violet',
}: {
  size?: number;
  className?: string;
  accent?: 'theme' | 'violet';
}) {
  const prefersReducedMotion = useReducedMotion();
  const half = size / 2;

  const frontBg =
    accent === 'violet'
      ? 'linear-gradient(155deg, rgba(168,85,247,0.88), rgba(109,40,217,0.92))'
      : 'linear-gradient(155deg, var(--theme-hero-from), var(--theme-hero-to))';
  const topBg =
    accent === 'violet'
      ? 'linear-gradient(135deg, rgba(233,213,255,0.92), rgba(168,85,247,0.88))'
      : 'linear-gradient(135deg, rgba(255,255,255,0.65), var(--theme-accent-bright))';
  const sideBg =
    accent === 'violet'
      ? 'linear-gradient(160deg, rgba(124,58,237,0.92), rgba(76,29,149,0.96))'
      : 'linear-gradient(160deg, var(--theme-accent), var(--theme-hero-from))';

  const renderMiniCube = (
    cSize: number,
    offset: { x: number; y: number; z: number },
    glass: boolean,
    delay: number
  ) => {
    const h = cSize / 2;
    const faceBase: React.CSSProperties = {
      position: 'absolute',
      inset: 0,
      borderRadius: Math.max(6, Math.round(cSize * 0.22)),
      border: glass
        ? '1px solid rgba(255,255,255,0.58)'
        : '1px solid rgba(255,255,255,0.34)',
      backdropFilter: glass ? 'blur(8px)' : undefined,
      WebkitBackdropFilter: glass ? 'blur(8px)' : undefined,
    };

    return (
      <motion.div
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{
          duration: 4.2 + delay,
          repeat: Infinity,
          ease: 'easeInOut',
          delay,
        }}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: cSize,
          height: cSize,
          marginLeft: -h + offset.x,
          marginTop: -h + offset.y,
          transformStyle: 'preserve-3d',
          transform: `translateZ(${offset.z}px)`,
        }}
      >
        <div
          style={{
            ...faceBase,
            background: glass ? 'rgba(255,255,255,0.28)' : frontBg,
            transform: `translateZ(${h}px)`,
          }}
        />
        <div
          style={{
            ...faceBase,
            background: glass ? 'rgba(255,255,255,0.18)' : sideBg,
            transform: `rotateY(180deg) translateZ(${h}px)`,
          }}
        />
        <div
          style={{
            ...faceBase,
            background: glass ? 'rgba(255,255,255,0.22)' : sideBg,
            transform: `rotateY(90deg) translateZ(${h}px)`,
          }}
        />
        <div
          style={{
            ...faceBase,
            background: glass ? 'rgba(255,255,255,0.36)' : frontBg,
            transform: `rotateY(-90deg) translateZ(${h}px)`,
          }}
        />
        <div
          style={{
            ...faceBase,
            background: glass ? 'rgba(255,255,255,0.52)' : topBg,
            transform: `rotateX(90deg) translateZ(${h}px)`,
          }}
        />
        <div
          style={{
            ...faceBase,
            background: glass ? 'rgba(255,255,255,0.12)' : sideBg,
            transform: `rotateX(-90deg) translateZ(${h}px)`,
          }}
        />
      </motion.div>
    );
  };

  return (
    <div
      aria-hidden="true"
      className={`relative pointer-events-none select-none flex items-center justify-center ${className}`}
      style={{ width: size * 1.9, height: size * 1.7, perspective: '700px' }}
    >
      <motion.div
        animate={
          prefersReducedMotion
            ? { rotateX: -26, rotateY: 36 }
            : { rotateX: -26, rotateY: [32, 46, 32] }
        }
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          width: size,
          height: size,
          transformStyle: 'preserve-3d',
          position: 'relative',
        }}
      >
        {renderMiniCube(size * 0.72, { x: half * 0.65, y: half * 0.38, z: -12 }, true, 0.6)}
        {renderMiniCube(size * 0.88, { x: -half * 0.3, y: -half * 0.12, z: 12 }, false, 0)}
      </motion.div>
    </div>
  );
}

/**
 * Spring-driven tabular counter for smooth metric transitions.
 */
export function AnimatedCounter3D({
  value,
  prefix = '',
  suffix = '',
  className = '',
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const spring = useSpring(value, { stiffness: 100, damping: 20, mass: 0.6 });
  const [display, setDisplay] = useState<number>(Math.round(value));

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplay(Math.round(value));
      return;
    }
    spring.set(value);
  }, [spring, value, prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const unsub = spring.on('change', (latest) => {
      setDisplay(Math.round(latest));
    });
    return () => unsub();
  }, [spring, prefersReducedMotion]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}
