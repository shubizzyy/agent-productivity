import Link from 'next/link';
import { cleanMonth, getMonth } from '../lib/data.js';
import { requireAdmin } from '../lib/auth.js';
import { HOURLY_RATE, toHours } from '../lib/rules.js';
import { addDemo } from './actions.js';
import { Shell, MonthPicker, Tile, day, hrs, pct, usd } from './ui.js';

export default async function Overview({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const month = cleanMonth(params.month);
  const team = (await getMonth(month)).sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
  const total = (k) => team.reduce((n, s) => n + s[k], 0);
  if (!team.length) {
    return (
      <Shell current="/" params={params} title="Overview">
        <section className="empty">
          <h2>No agents yet</h2>
          <p>Add your agents to start tracking, or load sample data to look around.</p>
          <div className="row"><Link className="button primary" href="/agents">Add agents</Link><form action={addDemo}><button>Load sample data</button></form></div>
        </section>
      </Shell>
    );
  }
  const byDate = new Map();
  for (const s of team) for (const d of s.days) {
    const x = byDate.get(d.date) || { sent: 0, target: 0 };
    byDate.set(d.date, { sent: x.sent + d.sent, target: x.target + d.target });
  }
  const daily = [...byDate].sort(([a], [b]) => (a < b ? -1 : 1));
  const max = Math.max(1, ...daily.map(([, d]) => Math.max(d.sent, d.target)));
  const target = total('target');
  return (
    <Shell current="/" params={params} title="Overview" tools={<div className="row"><MonthPicker month={month} /><a className="button" href={`/api/export?month=${month}`}>Download CSV</a></div>}>
      <div className="tiles">
        <Tile label="Productivity" value={pct(target ? total('productive') / target : null)} note={`${hrs(total('productive'))} of ${hrs(target)} assigned`} />
        <Tile label="Waste hours" value={hrs(total('waste'))} note="Still outstanding" />
        <Tile label="Extra waiting" value={hrs(total('extraPending'))} note={`${usd(toHours(total('extraPending')) * HOURLY_RATE)} if approved`} />
        <Tile label="Missing reports" value={total('missing')} note="Scheduled shifts, no email" />
        <Tile label="Pay to date" value={usd(total('pay'))} note={`${usd(HOURLY_RATE)} per productive hour`} />
      </div>
      {daily.length > 0 && (
        <section>
          <h2>Emails sent per day</h2>
          <p className="legend"><span><i className="key-bar" />Sent</span><span><i className="key-line" />Team target</span></p>
          <div className="chart">
            {daily.map(([date, d]) => (
              <div className="col" key={date} tabIndex={0} aria-label={`${day(date)}: ${d.sent} sent, target ${d.target}`}>
                <div className="plot">
                  <div className="bar" style={{ height: `${(d.sent / max) * 100}%` }} />
                  <div className="goal" style={{ bottom: `${(d.target / max) * 100}%` }} />
                </div>
                <span>{Number(date.slice(8))}</span>
                <div className="tip"><b>{day(date)}</b><br />{d.sent} sent<br />{d.target} target</div>
              </div>
            ))}
          </div>
        </section>
      )}
      <section>
        <h2>Agents</h2>
        <div className="scroll"><table>
          <thead><tr><th>Agent</th><th>Productivity</th><th>Sent</th><th>Productive</th><th>Waste</th><th>Extra approved</th><th>Missing</th><th>Pay</th></tr></thead>
          <tbody>{team.map((s) => (
            <tr key={s.agent.id}>
              <td><Link href={`/agents/${s.agent.id}?month=${month}`}>{s.agent.name}</Link></td>
              <td>{pct(s.rate)}</td><td>{s.sent}</td><td>{hrs(s.productive)}</td><td>{hrs(s.waste)}</td><td>{hrs(s.extraApproved)}</td><td>{s.missing}</td><td><b>{usd(s.pay)}</b></td>
            </tr>))}
          </tbody>
        </table></div>
      </section>
    </Shell>
  );
}
