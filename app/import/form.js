'use client';
import { useState } from 'react';
import { FIELDS, parseReport, warnings } from '../../lib/parse.js';
import { DAILY_TARGET } from '../../lib/rules.js';
import { addReport } from '../actions.js';

const EXAMPLE = `Productivity Report 29/12/2026
Closed (not sent) - 10
Drafted - 40
Approved -35
Sent - 35
Approved don't send -5
Not approved -0`;

export default function ImportForm({ agents, today }) {
  const [text, setText] = useState('');
  const [agent, setAgent] = useState('');
  const [date, setDate] = useState('');
  const [values, setValues] = useState({});
  function read(next) {
    setText(next);
    const p = parseReport(next);
    setValues(p.values);
    setDate(p.date || '');
    const lower = next.toLowerCase();
    const first = (a) => a.name.split(' ')[0].toLowerCase();
    const byEmail = agents.filter((a) => lower.includes(a.email));
    const byName = agents.filter((a) => new RegExp(`(^|[^\\p{L}])${first(a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u').test(lower));
    const hit = byEmail.length ? byEmail : byName;
    if (hit.length === 1) setAgent(String(hit[0].id));
  }
  const notes = values.sent == null ? [] : warnings(values);
  return (
    <div className="two">
      <section>
        <h2>1. Paste the email</h2>
        <p className="muted">Include the subject line, so the shift date is picked up.</p>
        <textarea rows={13} value={text} onChange={(e) => read(e.target.value)} placeholder={EXAMPLE} aria-label="Report email" />
      </section>
      <section>
        <h2>2. Check and save</h2>
        <form action={addReport} className="stack">
          <label>Agent<select name="agent_id" value={agent} onChange={(e) => setAgent(e.target.value)} required><option value="">Choose an agent</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>Shift date<input type="date" name="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required /></label>
          <div className="pairs">{FIELDS.map(([key, label]) => (
            <label key={key}>{label}<input type="number" min="0" name={key} required={key === 'sent'} value={values[key] ?? ''} onChange={(e) => setValues({ ...values, [key]: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>))}</div>
          {values.sent != null && <p className="muted">{values.sent} sent against a normal shift target of {DAILY_TARGET}.</p>}
          {notes.map((n) => <p key={n} className="notice warn">{n}</p>)}
          <button className="primary">Save report</button>
          <small className="muted">Saving again for the same agent and date replaces the earlier report.</small>
        </form>
      </section>
    </div>
  );
}
