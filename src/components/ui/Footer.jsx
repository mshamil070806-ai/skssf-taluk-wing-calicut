import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LangContext';
import { Brand } from './BrandLogo';

export function Footer() {
  const { user } = useAuth();
  const ml = useLang().lang === 'ml';
  return (
    <footer className="site-footer no-print">
      <div className="portal-wrap">
        <Link to="/"><Brand size={42} /></Link>
        <nav aria-label="Footer">
          <Link to="/leaderboard">{ml ? 'സ്കോർബോർഡ്' : 'Scoreboard'}</Link>
          <Link to="/areas">{ml ? 'കമ്മിറ്റികൾ' : 'Committees'}</Link>
          <Link to="/works">{ml ? 'പ്രവർത്തനങ്ങൾ' : 'Activities'}</Link>
          <Link to="/help">{ml ? 'സഹായം' : 'Help'}</Link>
          {!user && <Link to="/register">{ml ? 'കമ്മിറ്റി ചേർക്കുക' : 'Register committee'}</Link>}
        </nav>
        <small>© {new Date().getFullYear()} SKSSF Taluk Wing Calicut</small>
      </div>
    </footer>
  );
}
