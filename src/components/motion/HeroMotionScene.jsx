import { PortalMotif } from '../ui/PortalMotif';

const STATIC_STARS = [
  { cx: 360, cy: 112, r: 4.5, fill: '#f5c451' },
  { cx: 516, cy: 186, r: 3.5, fill: '#5eead4' },
  { cx: 548, cy: 344, r: 4.5, fill: '#f5c451' },
  { cx: 468, cy: 492, r: 3.8, fill: '#5eead4' },
  { cx: 312, cy: 526, r: 4.2, fill: '#f5c451' },
  { cx: 184, cy: 448, r: 3.5, fill: '#5eead4' },
  { cx: 164, cy: 274, r: 4.2, fill: '#f5c451' },
  { cx: 238, cy: 146, r: 3.4, fill: '#5eead4' },
];

export function HeroMotionScene() {
  return (
    <div className="hero-motion-stage" aria-hidden="true">
      <div className="hero-motion-glow" />
      <PortalMotif className="hero-edge-motif" />
      <svg
        className="hero-motion-svg"
        viewBox="0 0 720 620"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="heroWarmSun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f5c451" stopOpacity="0.32" />
            <stop offset="52%" stopColor="#0c7a62" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#062c26" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="heroArchGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5eead4" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#f5c451" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#5eead4" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        <circle cx="360" cy="310" r="272" fill="url(#heroWarmSun)" />

        <path
          d="M 140 620 V 295 C 140 160 245 78 360 44 C 475 78 580 160 580 295 V 620"
          stroke="url(#heroArchGold)"
          strokeWidth="1.6"
        />
        <path
          d="M 176 620 V 302 C 176 190 264 114 360 82 C 456 114 544 190 544 302 V 620"
          stroke="#5eead4"
          strokeOpacity="0.24"
          strokeWidth="1.2"
        />

        <circle
          cx="360"
          cy="310"
          r="242"
          stroke="#5eead4"
          strokeOpacity="0.22"
          strokeWidth="1.25"
          strokeDasharray="6 10"
        />
        <circle
          cx="360"
          cy="310"
          r="214"
          stroke="#f5c451"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeDasharray="18 14"
        />

        <g transform="translate(360, 310)">
          <rect
            x="-118"
            y="-118"
            width="236"
            height="236"
            rx="10"
            stroke="#5eead4"
            strokeOpacity="0.32"
            strokeWidth="1.8"
            fill="#0c7a62"
            fillOpacity="0.08"
          />
          <rect
            x="-118"
            y="-118"
            width="236"
            height="236"
            rx="10"
            transform="rotate(45)"
            stroke="#f5c451"
            strokeOpacity="0.58"
            strokeWidth="1.8"
            fill="#f5c451"
            fillOpacity="0.05"
          />
          <circle r="76" fill="#052621" fillOpacity="0.72" stroke="#f5c451" strokeOpacity="0.35" strokeWidth="1.5" />
          <circle r="60" stroke="#f5c451" strokeWidth="2" strokeDasharray="4 6" />
          {Array.from({ length: 8 }, (_, idx) => (
            <path
              key={idx}
              d="M 0 -54 L 14 -18 L 0 0 L -14 -18 Z"
              fill={idx % 2 === 0 ? '#0c7a62' : '#084e41'}
              stroke="#f5c451"
              strokeWidth="1.1"
              transform={`rotate(${idx * 45})`}
            />
          ))}
          <circle r="15" fill="#f5c451" />
          <circle r="6.5" fill="#052621" />
        </g>

        {STATIC_STARS.map((m, i) => (
          <circle
            key={i}
            cx={m.cx}
            cy={m.cy}
            r={m.r}
            fill={m.fill}
            opacity="0.78"
          />
        ))}
      </svg>
    </div>
  );
}
