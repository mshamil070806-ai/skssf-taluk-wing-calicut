import { useSiteConfig } from '../../context/SiteConfigContext';

export function BrandName({ className = '' }) {
  return (
    <span translate="no" className={'brand-type ' + className}>
      <strong>SKSSF</strong> <span>Twalaba Wing Calicut</span>
    </span>
  );
}

export function BrandLogo({ size = 44, src, className = '' }) {
  const { siteLogoUrl } = useSiteConfig();
  return (
    <span className={'brand-emblem ' + className} style={{ width: size, height: size }}>
      <img src={src || siteLogoUrl || '/images/logo.jpg'} alt="SKSSF emblem" width={size} height={size}
        onError={e => { if (!e.currentTarget.src.endsWith('/images/logo.jpg')) e.currentTarget.src = '/images/logo.jpg'; }} />
    </span>
  );
}

export function Brand({ size = 50 }) {
  return <span className="portal-brand"><BrandLogo size={size} /><BrandName /></span>;
}
