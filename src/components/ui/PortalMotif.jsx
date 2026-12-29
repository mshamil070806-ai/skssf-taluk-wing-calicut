import { useId } from 'react';

// Eightfold symmetry keeps the central rosette aligned with the surrounding lattice.
export function PortalMotif({ className }) {
  const id = useId();
  return (
    <svg viewBox="-320 -320 640 640" className={className} aria-hidden="true" focusable="false" fill="none">
      <defs>
        <g id={id}>
          <path d="M0 -260 76 -184 42 -101 0 -59 -42 -101 -76 -184Z"
            fill="#10715e" fillOpacity=".36" stroke="#72b89a" />
          <path d="M0 -260 0 -143 42 -101 101 -101 101 -244 0 -345 -101 -244 -101 -101 -42 -101 0 -143"
            stroke="#96cfad" strokeOpacity=".65" />
          <path d="M0 -143 55 -198 198 -198 270 -270 270 -540 M0 -345 101 -446 101 -540"
            stroke="#86b79e" strokeOpacity=".55"/>
          <path d="M-42 -101 0 -143 42 -101 0 -59Z" fill="#efb651" fillOpacity=".16" stroke="#f1c77d" />
          <path d="M0 -59 17 -41 42 -42 42 -101 101 -101 101 -42"
            stroke="#f1c77d" strokeWidth="1.5" />
          <path d="M-9 -22 0 -31 9 -22 0 0Z" fill="#efb651" />
          <path d="M0 -168 11 -196 0 -224 -11 -196Z" stroke="#efb651" strokeWidth="1.5" />
          <circle cy="-196" r="3.2" fill="#efb651" />
        </g>
      </defs>
      <g>
        {Array.from({ length: 8 }, (_, n) => <use key={n} href={'#' + id} transform={'rotate(' + n * 45 + ')'} />)}
      </g>
    </svg>
  );
}
