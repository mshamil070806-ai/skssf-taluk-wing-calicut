import { useRef } from 'react';

export function GlassCard({ children, className = '', dark = false, specular = true, onClick, ...props }) {
  const ref = useRef(null);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onClick={onClick}
      className={`${dark ? 'liquid-glass-dark glass-sheen-dark' : 'liquid-glass'} glass-sheen ${
        specular ? 'specular-edge' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
