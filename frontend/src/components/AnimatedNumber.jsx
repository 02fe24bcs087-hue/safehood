import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

/**
 * Counts smoothly from 0 to the live database value using GSAP (0.5s).
 */
export default function AnimatedNumber({ value = 0 }) {
  const [display, setDisplay] = useState(0);
  const objRef = useRef({ val: 0 });

  useEffect(() => {
    const target = Number(value) || 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setDisplay(target);
      return;
    }

    const tween = gsap.to(objRef.current, {
      val: target,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        setDisplay(Math.round(objRef.current.val));
      },
    });

    return () => tween.kill();
  }, [value]);

  return <>{display.toLocaleString()}</>;
}
