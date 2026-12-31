import { notFound } from 'next/navigation';
import { cleanMonth, getAgents, getMonth } from '../../../lib/data.js';
import { requireAdmin } from '../../../lib/auth.js';
import { calcMonth, toPay } from '../../../lib/rules.js';
import { requestMakeup } from '../../actions.js';
import { Shell, MonthPicker, Tile, day, hrs, pct, usd } from '../../ui.js';

function Status({ d }) {
  if (d.missing && d.waste) return <span className="tag bad">✕ No report</span>;
  if (d.waste) return <span className="tag warn">▼ {d.waste} short</span>;
  if (d.extraStatus) return <span className={`tag ${d.extraStatus === 'approved' ? 'good' : ''}`}>▲ {d.extra} extra, {d.extraStatus}</span>;
  return <span className="tag good">✓ {d.madeUp ? 'Made up' : 'On target'}</span>;
}
export default async function Agent({ params, searchParams }) {
  await requireAdmin();
  const agentId = Number((await params).id);
  const sp = await searchParams;
  const month = cleanMonth(sp.month);
  const agent = (await getAgents()).find((a) => a.id === agentId);
  if (!agent) notFound();
  const s = (await getMonth(month)).find((x) => x.agent.id === agentId)
    || calcMonth({ agent, month, today: '', reports: [], makeups: [] });
  return (
    <Shell current="/agents" params={sp} title={agent.name} tools={<MonthPicker month={month} />}>
      <div className="tiles">
        <Tile label="Productivity" value={pct(s.rate)} note={`${s.sent} emails sent`} />
        <Tile label="Productive hours" value={hrs(s.productive)} note={`Includes ${hrs(s.madeUp)} made up`} />
        <Tile label="Waste hours" value={hrs(s.waste)} note={`${s.missing} missing reports`} />
        <Tile label="Approved extra" value={hrs(s.extraApproved)} note={`${hrs(s.extraPending)} waiting`} />
        <Tile label="Pay to date" value={usd(s.pay)} />
      </div>
      <section>
        <h2>Daily record</h2>
        {s.days.length === 0 ? <p className="muted">Nothing to show for this month.</p> : (
          <div className="scroll"><table>
            <thead><tr><th>Shift</th><th>Sent</th><th>Status</th><th>Productive</th><th>Waste</th><th>Pay</th><th>Drafted</th><th>Approved</th><th>Don&apos;t send</th><th>Not approved</th><th>Closed</th><th></th></tr></thead>
            <tbody>{[...s.days].reverse().map((d) => {
              const open = d.makeups.find((m) => m.status === 'requested' || m.status === 'submitted');
              const r = d.report || {};
              return (
                <tr key={d.date}>
                  <td>{day(d.date)}{!d.scheduled && <small className="muted"> (day off)</small>}</td>
                  <td>{d.report ? `${d.sent} / ${d.target}` : '–'}</td><td><Status d={d} /></td>
                  <td>{hrs(d.productive)}</td><td>{hrs(d.waste)}</td><td>{usd(toPay(d.payable))}</td>
                  <td>{r.drafted ?? '–'}</td><td>{r.approved ?? '–'}</td><td>{r.approved_not_sent ?? '–'}</td><td>{r.not_approved ?? '–'}</td><td>{r.closed ?? '–'}</td>
                  <td>{open ? <span className="muted">Make-up {open.status}</span> : d.waste > 0 && (
                    <form action={requestMakeup}><input type="hidden" name="agent_id" value={agent.id} /><input type="hidden" name="date" value={d.date} /><button>Ask to make up</button></form>)}</td>
                </tr>);
            })}</tbody>
          </table></div>
        )}
      </section>
    </Shell>
  );
}
