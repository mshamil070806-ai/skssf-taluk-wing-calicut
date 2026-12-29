import { Link } from 'react-router-dom';
import { Brand } from './BrandLogo';

export function Footer() {
  return (
    <footer className="site-footer no-print">
      <div className="portal-wrap">
        <Link to="/"><Brand size={42} /></Link>
        <small>© {new Date().getFullYear()} SKSSF Twalaba Wing Calicut</small>
      </div>
    </footer>
  );
}
