import { useSiteConfig } from '../../context/SiteConfigContext';
import { assetUrl } from '../../lib/api';

export function BrandName({ className = '' }) {
  return (
    <span translate="no" className={'brand-type ' + className}>
      <strong>SKSSF</strong> <span>Twalaba Wing Calicut</span>
    </span>
  );
}

export function BrandLogo({ size = 44, src, className = '' }) {
  const { siteLogoUrl } = useSiteConfig();
  const fallback = assetUrl('/images/logo.jpg');
  return (
    <span className={'brand-emblem ' + className} style={{ width: size, height: size }}>
      <img src={assetUrl(src) || siteLogoUrl || fallback} alt="SKSSF emblem" width={size} height={size}
        onError={e => { if (!e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback; }} />
    </span>
  );
}

export function Brand({ size = 50 }) {
  return <span className="portal-brand"><BrandLogo size={size} /><BrandName /></span>;
}
