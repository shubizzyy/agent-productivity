import { isAdmin } from '../../../lib/auth.js';
import { cleanMonth, getMonth } from '../../../lib/data.js';
import { toHours } from '../../../lib/rules.js';

const cell = (v) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheets running names as formulas
  return `"${s.replaceAll('"', '""')}"`;
};
export async function GET(request) {
  if (!(await isAdmin())) return new Response('Not signed in', { status: 401 });
  const month = cleanMonth(new URL(request.url).searchParams.get('month'));
  const h = (n) => toHours(n).toFixed(2);
  const rows = [
    ['Agent', 'Email', 'Assigned hours', 'Productive hours', 'Made-up hours (included)', 'Waste hours', 'Approved extra hours', 'Pending extra hours', 'Missing reports', 'Pay USD'],
    ...(await getMonth(month)).map((s) => [s.agent.name, s.agent.email, h(s.target), h(s.productive), h(s.madeUp), h(s.waste), h(s.extraApproved), h(s.extraPending), s.missing, s.pay.toFixed(2)]),
  ];
  return new Response(rows.map((r) => r.map(cell).join(',')).join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="payroll-${month}.csv"` },
  });
}
