import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Trophy, ChevronDown, ArrowUpRight } from 'lucide-react';
import { useLang } from '../../context/LangContext';
import { formatMarks } from '../../lib/format';

export function LiveLabel() {
  const ml = useLang().lang === 'ml';
  return <span className="live-label">{ml ? 'തത്സമയം' : 'Live'}</span>;
}

function RankLaurel({ place }) {
  const leaves = useId();
  return (
    <svg className="rank-laurel" viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={leaves} x2="0" y2="1">
          <stop stopColor="var(--leaf-tip)" />
          <stop offset="1" stopColor="var(--leaf-base)" />
        </linearGradient>
      </defs>
      <path d="M40 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L31 9.6l6.2-.9Z" fill={`url(#${leaves})`} />
      {['', 'translate(80 0) scale(-1 1)'].map(transform => (
        <g key={transform} transform={transform}>
          <path d="M48 74C13 66 3 40 18 18" fill="none" stroke="var(--leaf-base)" strokeWidth="1.6" strokeLinecap="round" />
          <path fill={`url(#${leaves})`} d="
            M16 22Q16 11 27 9Q25 19 16 22
            M13 30Q5 24 10 14Q16 21 13 30 M13 31Q14 22 24 20Q21 29 13 31
            M12 42Q2 38 3 27Q12 32 12 42 M12 42Q11 34 20 30Q20 38 12 42
            M16 53Q6 53 3 42Q13 44 16 53 M16 53Q12 45 19 40Q22 47 16 53
            M24 62Q13 66 8 56Q18 55 24 62 M24 62Q17 56 22 50Q27 54 24 62
            M36 69Q28 76 18 67Q29 64 36 69 M36 69Q27 66 28 59Q36 60 36 69" />
        </g>
      ))}
      <text x="40" y="55" textAnchor="middle" fill="currentColor" fontSize="39" fontWeight="800" className="font-display">{place}</text>
    </svg>
  );
}

export function Podium({ rows, error, refresh }) {
  const ml = useLang().lang === 'ml';
  const places = ml ? ['ഒന്നാം സ്ഥാനം', 'രണ്ടാം സ്ഥാനം', 'മൂന്നാം സ്ഥാനം'] : ['First place', 'Second place', 'Third place'];
  return (
    <>
      {error && <p role="alert" className="refresh-error">
        {ml ? 'റാങ്ക് പുതുക്കാനായില്ല.' : 'Unable to refresh rankings.'}
        <button onClick={refresh}>{ml ? 'വീണ്ടും ശ്രമിക്കുക' : 'Retry'}</button>
      </p>}
      <ol className="podium" aria-label={ml ? 'ആദ്യ മൂന്ന് സ്ഥാനങ്ങൾ' : 'Top three'}>
        {places.map((place, index) => {
          const row = rows?.find(item => item.rank === index + 1);
          const Tag = row?.slug ? Link : 'div';
          return (
            <li key={index}>
              <Tag to={row?.slug ? '/areas/' + row.slug : undefined} className="podium-entry">
                <RankLaurel place={index + 1} />
                <div>
                  {row && <small>{place}</small>}
                  <strong>{row ? (ml && row.nameMl || row.name) : place}</strong>
                  <p>{row && row.hasScore !== false
                    ? <><b>{formatMarks(row.score)}</b> {ml ? 'മാർക്ക്' : 'marks'}</>
                    : !rows ? (error ? '—' : ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading…') : (ml ? 'മാർക്ക് ലഭിച്ചിട്ടില്ല' : 'Awaiting marks')}</p>
                </div>
                {row?.slug && <ArrowUpRight size={17} className="podium-link" aria-hidden="true" />}
              </Tag>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function RankingTabs({ committees, onChange }) {
  const ml = useLang().lang === 'ml';
  return (
    <div className="rank-switch" role="group" aria-label={ml ? 'റാങ്ക് വിഭാഗം' : 'Ranking type'}>
      <button type="button" aria-pressed={!committees} onClick={() => onChange(false)}>{ml ? 'അംഗങ്ങൾ' : 'Members'}</button>
      <button type="button" aria-pressed={committees} onClick={() => onChange(true)}>{ml ? 'കമ്മിറ്റികൾ' : 'Committees'}</button>
    </div>
  );
}

export function TopRankings({ data, error, refresh }) {
  const ml = useLang().lang === 'ml';
  const [monthly, setMonthly] = useState(false);
  const [committees, setCommittees] = useState(false);
  const rows = committees
    ? (monthly ? data?.monthlyLeaderboard : data?.overallLeaderboard)
    : (monthly ? data?.monthlyMembers : data?.topMembers);
  const link = '/leaderboard?view=' + (committees ? 'committees' : 'members') + (monthly ? '&period=monthly' : '');
  return (
    <section className="ranking-board">
      <div className="board-header">
        <h2 className="section-title"><Trophy aria-hidden="true" />{ml ? 'ആദ്യ മൂന്ന് സ്ഥാനങ്ങൾ' : 'Top 3 rankings'}
          {rows && !error && <LiveLabel />}
        </h2>
        <div className="board-controls">
          <RankingTabs committees={committees} onChange={setCommittees} />
          <label className="period-picker">
            <select aria-label={ml ? 'കാലയളവ്' : 'Ranking period'} value={monthly ? 'monthly' : 'overall'} onChange={e => setMonthly(e.target.value === 'monthly')}>
              <option value="overall">{ml ? 'ആകെ' : 'Overall'}</option>
              <option value="monthly">{ml ? 'പ്രതിമാസം' : 'Monthly'}</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
        </div>
      </div>
      <Podium rows={rows} error={error} refresh={refresh} />
      <div className="flex justify-end mt-4"><Link className="text-link" to={link}>
        {ml ? 'മുഴുവൻ പട്ടിക' : 'Full scoreboard'} <ArrowRight size={17} />
      </Link></div>
    </section>
  );
}
