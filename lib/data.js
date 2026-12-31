import { query } from './db.js';
import { calcMonth } from './rules.js';
import { FIELDS, validDate } from './parse.js';

export const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: process.env.COMPANY_TZ || 'Asia/Kolkata' }).format(new Date());

export const cleanMonth = (m) => (/^20\d{2}-(0[1-9]|1[0-2])$/.test(m || '') ? m : today().slice(0, 7));

export const getAgents = () => query('SELECT * FROM agents ORDER BY name');

export async function getMonth(month) {
  const [agents, reports, makeups] = await Promise.all([
    getAgents(),
    query('SELECT * FROM reports WHERE report_date LIKE $1', [month + '%']),
    query('SELECT * FROM makeups WHERE shift_date LIKE $1 ORDER BY id', [month + '%']),
  ]);
  const now = today();
  return agents
    .map((agent) => calcMonth({
      agent, month, today: now,
      reports: reports.filter((r) => r.agent_id === agent.id),
      makeups: makeups.filter((m) => m.agent_id === agent.id),
    }))
    .filter((s) => s.days.length || !s.agent.end_date);
}

export async function getDay(agentId, date) {
  const [agent] = await query('SELECT * FROM agents WHERE id = $1', [agentId]);
  if (!agent) return null;
  const reports = await query('SELECT * FROM reports WHERE agent_id = $1 AND report_date = $2', [agentId, date]);
  const makeups = await query('SELECT * FROM makeups WHERE agent_id = $1 AND shift_date = $2', [agentId, date]);
  const month = calcMonth({ agent, month: date.slice(0, 7), today: today(), reports, makeups });
  return month.days.find((d) => d.date === date) || null;
}

export async function getApprovals() {
  const reports = await query(`SELECT r.*, a.name, a.email FROM reports r JOIN agents a ON a.id = r.agent_id
    WHERE r.extra_status = 'pending' ORDER BY r.report_date`);
  const agents = new Map((await getAgents()).map((a) => [a.id, a]));
  const extra = reports.flatMap((r) => {
    const s = calcMonth({ agent: agents.get(r.agent_id), month: r.report_date.slice(0, 7), today: today(), reports: [r], makeups: [] });
    const day = s.days.find((d) => d.date === r.report_date);
    return day.extra > 0 ? [{ ...r, extra: day.extra, scheduled: day.scheduled }] : [];
  });
  const makeups = await query(`SELECT m.*, a.name, a.email FROM makeups m JOIN agents a ON a.id = m.agent_id
    WHERE m.status IN ('requested','submitted') ORDER BY m.shift_date`);
  return {
    extra,
    requested: makeups.filter((m) => m.status === 'requested'),
    submitted: makeups.filter((m) => m.status === 'submitted'),
  };
}

// Throws an Error with a message that is safe to show to the user.
export async function saveReport(agentId, date, values) {
  if (!validDate(date)) throw new Error('Enter a valid report date.');
  if (date > today()) throw new Error('The report date is in the future.');
  const v = FIELDS.map(([key]) => values[key] ?? null);
  if (v.some((n) => n !== null && (!Number.isInteger(n) || n < 0 || n > 99999))) throw new Error('Counts must be whole numbers, 0 or more.');
  if (values.sent == null) throw new Error('The Sent count is missing.');
  const cols = FIELDS.map(([key]) => key);
  // A corrected report replaces the old one. If Sent changed, extra work needs approving again.
  await query(
    `INSERT INTO reports (agent_id, report_date, ${cols.join(', ')})
     VALUES ($1, $2, ${cols.map((_, i) => '$' + (i + 3)).join(', ')})
     ON CONFLICT (agent_id, report_date) DO UPDATE SET
       ${cols.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
       extra_status = CASE WHEN reports.sent = EXCLUDED.sent THEN reports.extra_status ELSE 'pending' END`,
    [agentId, date, ...v],
  );
}
