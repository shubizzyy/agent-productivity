import { getApprovals, today } from '../../lib/data.js';
import { requireAdmin } from '../../lib/auth.js';
import { toPay } from '../../lib/rules.js';
import { reviewExtra, reviewMakeup, submitMakeup } from '../actions.js';
import { Shell, day, hrs, usd } from '../ui.js';

const Decide = ({ action, id, sent }) => (
  <form action={action} className="row">
    <input type="hidden" name="id" value={id} />
    {sent !== undefined && <input type="hidden" name="sent" value={sent} />}
    <button className="primary" name="decision" value="approved">Approve</button>
    <button name="decision" value="rejected">Reject</button>
  </form>
);
const mailto = (m) => `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Outstanding hours for ${m.shift_date}`)}&body=${encodeURIComponent(
  `Hi ${m.name},\n\nYour shift on ${m.shift_date} finished ${m.emails} emails (${hrs(m.emails)}) short of target. You can make this up in extra time.\n\nWhen you're done, reply with the date you worked and how many emails you sent. Please leave them out of your daily report so they aren't counted twice.\n\nThank you`)}`;

export default async function Approvals({ searchParams }) {
  await requireAdmin();
  const { extra, requested, submitted } = await getApprovals();
  return (
    <Shell current="/approvals" params={await searchParams} title="Approvals">
      <section>
        <h2>Extra productivity</h2>
        <p className="muted">Emails sent above target. Not paid until approved.</p>
        {extra.length === 0 ? <p>Nothing waiting.</p> : <ul className="list">{extra.map((r) => (
          <li key={r.id}><div><b>{r.name}</b><br />{day(r.report_date)}{!r.scheduled && ' (day off)'}: {r.sent} sent, {r.extra} extra<br /><span className="muted">{hrs(r.extra)}, {usd(toPay(r.extra))}</span></div><Decide action={reviewExtra} id={r.id} sent={r.sent} /></li>))}</ul>}
      </section>
      <section>
        <h2>Make-up hours to approve</h2>
        {submitted.length === 0 ? <p>Nothing waiting.</p> : <ul className="list">{submitted.map((m) => (
          <li key={m.id}><div><b>{m.name}</b><br />{m.emails} emails on {day(m.work_date)}, for the shift on {day(m.shift_date)}<br /><span className="muted">Counts up to the hours still outstanding</span></div><Decide action={reviewMakeup} id={m.id} /></li>))}</ul>}
      </section>
      <section>
        <h2>Waiting for the agent</h2>
        {requested.length === 0 ? <p>No open requests. Ask for make-up hours from an agent&apos;s daily record.</p> : <ul className="list">{requested.map((m) => (
          <li key={m.id}><div><b>{m.name}</b><br />{m.emails} emails outstanding from {day(m.shift_date)}<br /><a href={mailto(m)}>Email this agent</a></div>
            <div className="row">
              <form action={submitMakeup} className="row">
                <input type="hidden" name="id" value={m.id} />
                <label>Date worked<input type="date" name="work_date" min={m.shift_date} max={today()} defaultValue={today()} required /></label>
                <label>Emails sent<input type="number" name="emails" min="1" defaultValue={m.emails} required /></label>
                <button className="primary">Record</button>
              </form>
              <form action={reviewMakeup}><input type="hidden" name="id" value={m.id} /><button name="decision" value="rejected">Cancel</button></form>
            </div></li>))}</ul>}
      </section>
    </Shell>
  );
}
