import { query } from './db.js';
import { today } from './data.js';
import { datesInMonth, weekday } from './rules.js';

// Invented agents. off_day: 0 = Sunday. [low, high] is the range of emails sent per shift.
const AGENTS = [
  ['Jennifer (sample)', 'jennifer@sample.example', 0, 34, 54],
  ['Arjun (sample)', 'arjun@sample.example', 1, 48, 60],
  ['Maria (sample)', 'maria@sample.example', 3, 45, 56],
  ['Daniel (sample)', 'daniel@sample.example', 4, 24, 46],
  ['Priya (sample)', 'priya@sample.example', 5, 50, 58],
  ['Tom (sample)', 'tom@sample.example', 6, 38, 53],
];

export async function loadDemo() {
  const now = today();
  const [y, m] = now.split('-').map(Number);
  const previous = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  const dates = [...datesInMonth(previous), ...datesInMonth(now.slice(0, 7))].filter((d) => d < now);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rows = [];
  for (const [name, email, off, low, high] of AGENTS) {
    const [agent] = await query(
      `INSERT INTO agents (name, email, off_day, start_date, demo) VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (email) DO NOTHING RETURNING id`, [name, email, off, dates[0]]);
    if (!agent) continue;
    for (const date of dates) {
      if (weekday(date) === off || random() < 0.03) continue;
      // The example report from the brief
      const brief = name.startsWith('Jennifer') && date === '2026-12-29';
      const sent = brief ? 35 : Math.round(low + random() * (high - low));
      const held = brief ? 5 : Math.floor(random() * 5);
      const refused = brief ? 0 : Math.floor(random() * 3);
      rows.push({
        agent_id: agent.id, report_date: date, sent, approved: sent, approved_not_sent: held, not_approved: refused,
        drafted: sent + held + refused, closed: brief ? 10 : Math.floor(random() * 14),
        extra_status: date.startsWith(previous) ? 'approved' : 'pending',
      });
    }
  }
  const cols = 'agent_id, report_date, sent, approved, approved_not_sent, not_approved, drafted, closed, extra_status';
  await query(`INSERT INTO reports (${cols}) SELECT ${cols} FROM json_to_recordset($1::json) AS x(
    agent_id int, report_date text, sent int, approved int, approved_not_sent int, not_approved int, drafted int, closed int, extra_status text)`,
    [JSON.stringify(rows)]);
}
