import { sameSecret } from '../../../lib/auth.js';
import { query } from '../../../lib/db.js';
import { saveReport, today } from '../../../lib/data.js';
import { parseReport, warnings } from '../../../lib/parse.js';

// POST { from, subject, text } with "Authorization: Bearer <INBOUND_SECRET>"
export async function POST(request) {
  const secret = process.env.INBOUND_SECRET;
  if (!secret) return Response.json({ error: 'Email import is off.' }, { status: 503 });
  if (!sameSecret(request.headers.get('authorization') || '', `Bearer ${secret}`)) {
    return Response.json({ error: 'Not authorized.' }, { status: 401 });
  }
  const mail = await request.json().catch(() => null);
  if (!mail) return Response.json({ error: 'Send JSON.' }, { status: 400 });
  const from = String(mail.from || '');
  const email = (from.match(/<([^<>]+)>\s*$/)?.[1] || from).trim().toLowerCase();
  const [agent] = await query('SELECT id, name FROM agents WHERE email = $1', [email]);
  if (!agent) return Response.json({ error: `No agent uses ${email}.` }, { status: 422 });
  const { values, date } = parseReport(`${mail.subject || ''}\n${mail.text || ''}`);
  if (!date) return Response.json({ error: 'No report date in the subject.' }, { status: 422 });
  if (values.sent == null) return Response.json({ error: 'No Sent count in the email.' }, { status: 422 });
  if (date > today()) return Response.json({ error: 'Report date is in the future.' }, { status: 422 });
  await saveReport(agent.id, date, values);
  return Response.json({ agent: agent.name, date, sent: values.sent, warnings: warnings(values) });
}
