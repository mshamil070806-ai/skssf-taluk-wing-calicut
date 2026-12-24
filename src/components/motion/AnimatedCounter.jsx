import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function AnimatedCounter({ value = 0, decimals = 0, padTo = 0, suffix = '', className = '' }) {
  const ref = useRef(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;

      const format = (num) => {
        if (padTo > 0) {
          return String(Math.round(num)).padStart(padTo, '0') + suffix;
        }
        return (
          new Intl.NumberFormat('en-IN', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }).format(num) + suffix
        );
      };

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.textContent = format(value);
        return;
      }

      const obj = { val: 0 };
      gsap.to(obj, {
        val: Number(value || 0),
        duration: 1.5,
        ease: 'power3.out',
        onUpdate: () => {
          el.textContent = format(obj.val);
        },
        scrollTrigger: {
          trigger: el,
          start: 'top 90%',
          once: true,
        },
      });
    },
    { dependencies: [value, decimals, padTo, suffix], scope: ref }
  );

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {padTo > 0 ? String(Math.round(value)).padStart(padTo, '0') : value}
      {suffix}
    </span>
  );
}
