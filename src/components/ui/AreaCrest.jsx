import { useState, useEffect } from 'react';
import { assetUrl } from '../../lib/api';

export function AreaCrest({ code = 'AC', logoUrl = '', rank = null, size = 44, className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={assetUrl(logoUrl)}
        alt={`${code} emblem`}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className={`rounded-xl object-cover border border-white/80 shrink-0 shadow-sm ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const fill = rank === 1 ? '#0E2436' : rank === 2 ? '#134054' : '#0B2E33';
  const accent = rank === 1 ? '#FF6B57' : '#5EEAD4';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect x="2" y="2" width="44" height="44" rx="11" fill={fill} />
      <rect x="6" y="6" width="36" height="36" rx="8" stroke={accent} strokeWidth="1.25" strokeOpacity="0.72" />
      <circle cx="24" cy="13" r="2.2" fill={accent} />
      <text
        x="24"
        y="30"
        textAnchor="middle"
        fill="#F4FBFA"
        fontSize={code.length > 3 ? '10' : '12.5'}
        fontWeight="700"
        fontFamily="Manrope, sans-serif"
        letterSpacing="0.06em"
      >
        {code.slice(0, 4)}
      </text>
      <line x1="15" y1="35.5" x2="33" y2="35.5" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
