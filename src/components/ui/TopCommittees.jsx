import { Link } from 'react-router-dom';
import { ArrowRight, Trophy, ChevronDown, ArrowUpRight } from 'lucide-react';
import { useLang } from '../../context/LangContext';
import { formatNumber } from '../../lib/format';

export function LiveLabel() {
  const ml = useLang().lang === 'ml';
  return <span className="live-label">{ml ? 'തത്സമയം' : 'Live'}</span>;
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
      <ol className="podium" aria-label={ml ? 'ആദ്യ മൂന്ന് സ്ഥാനങ്ങൾ' : 'Top three committees'}>
        {places.map((place, index) => {
          const row = rows?.find(item => item.rank === index + 1);
          const Tag = row ? Link : 'div';
          return (
            <li key={index}>
              <Tag to={row ? '/areas/' + row.slug : undefined} className="podium-entry">
                <span className="medal" aria-hidden="true" />
                <div>
                  {row && <small>{place}</small>}
                  <strong>{row ? (ml && row.nameMl || row.name) : place}</strong>
                  <p>{row?.hasScore
                    ? <><b>{formatNumber(row.score, Number.isInteger(row.score) ? 0 : 1)}</b> {ml ? 'മാർക്ക്' : 'marks'}</>
                    : !rows ? (error ? '—' : ml ? 'ലോഡ് ചെയ്യുന്നു…' : 'Loading…') : (ml ? 'മാർക്ക് ലഭിച്ചിട്ടില്ല' : 'Awaiting marks')}</p>
                </div>
                {row && <ArrowUpRight size={17} className="podium-link" aria-hidden="true" />}
              </Tag>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function TopCommittees({ rows, period = 'overall', onChange, error, refresh }) {
  const ml = useLang().lang === 'ml';
  return (
    <section className="top-committees">
      <div className="board-header">
        <h2 className="section-title"><Trophy aria-hidden="true" />{ml ? 'മുന്നിലുള്ള കമ്മിറ്റികൾ' : 'Top 3 Committees'}
          {rows && !error && <LiveLabel />}
        </h2>
        <div className="board-controls">
          {onChange && <label className="period-picker">
            <select aria-label={ml ? 'കാലയളവ്' : 'Ranking period'} value={period} onChange={e => onChange(e.target.value)}>
              <option value="overall">{ml ? 'ആകെ' : 'Overall'}</option>
              <option value="monthly">{ml ? 'പ്രതിമാസം' : 'Monthly'}</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>}
          <Link className="text-link" to={'/leaderboard' + (period === 'monthly' ? '?period=monthly' : '')}>
            {ml ? 'സ്കോർബോർഡ് കാണുക' : 'Full scoreboard'} <ArrowRight size={17} />
          </Link>
        </div>
      </div>
      <Podium rows={rows} error={error} refresh={refresh} />
    </section>
  );
}
