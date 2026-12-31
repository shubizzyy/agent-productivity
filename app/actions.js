'use server';
import { redirect } from 'next/navigation';
import { requireAdmin, signIn, signOut } from '../lib/auth.js';
import { query } from '../lib/db.js';
import { getDay, saveReport, today } from '../lib/data.js';
import { FIELDS, validDate } from '../lib/parse.js';
import { loadDemo } from '../lib/demo.js';

function go(path, kind, message) {
  redirect(`${path}${path.includes('?') ? '&' : '?'}${kind}=${encodeURIComponent(message)}`);
}
const id = (form, key = 'id') => {
  const n = Number(form.get(key));
  return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : 0;
};
const count = (value) => (value === null || String(value).trim() === '' ? null : Number(value));

export async function login(form) {
  if (!(await signIn(form.get('password') || ''))) {
    await new Promise((r) => setTimeout(r, 600));
    go('/login', 'error', 'That password is not right.');
  }
  redirect('/');
}
export async function logout() {
  await signOut();
  redirect('/login');
}

export async function addReport(form) {
  await requireAdmin();
  const agentId = id(form, 'agent_id');
  const date = String(form.get('date'));
  let error;
  try {
    if (!agentId) throw new Error('Choose an agent.');
    await saveReport(agentId, date, Object.fromEntries(FIELDS.map(([k]) => [k, count(form.get(k))])));
  } catch (e) {
    error = e.message;
  }
  if (error) go('/import', 'error', error);
  go(`/agents/${agentId}?month=${date.slice(0, 7)}`, 'ok', `Report for ${date} saved.`);
}

export async function reviewExtra(form) {
  await requireAdmin();
  const status = form.get('decision') === 'approved' ? 'approved' : 'rejected';
  // `sent` guards against approving a report that was corrected after the page loaded
  const rows = await query(
    `UPDATE reports SET extra_status = $1 WHERE id = $2 AND sent = $3 AND extra_status = 'pending' RETURNING id`,
    [status, id(form), Number(form.get('sent')) || 0]);
  if (!rows.length) go('/approvals', 'error', 'That report changed or was already reviewed. Check it again.');
  go('/approvals', 'ok', `Extra productivity ${status}.`);
}

export async function requestMakeup(form) {
  await requireAdmin();
  const agentId = id(form, 'agent_id');
  const date = String(form.get('date'));
  const day = validDate(date) && agentId ? await getDay(agentId, date) : null;
  if (!day) go('/', 'error', 'That shift was not found.');
  const back = `/agents/${agentId}?month=${date.slice(0, 7)}`;
  if (!day.waste) go(back, 'error', 'Nothing is outstanding for that day.');
  const rows = await query(
    `INSERT INTO makeups (agent_id, shift_date, emails) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id`,
    [agentId, date, day.waste]);
  if (!rows.length) go(back, 'error', 'A make-up request is already open for that day.');
  go('/approvals', 'ok', 'Make-up request created. Let the agent know, then record the work here.');
}

export async function submitMakeup(form) {
  await requireAdmin();
  const emails = Number(form.get('emails'));
  const date = String(form.get('work_date'));
  if (!Number.isInteger(emails) || emails < 1 || emails > 99999) go('/approvals', 'error', 'Enter how many emails were sent.');
  if (!validDate(date) || date > today()) go('/approvals', 'error', 'Enter a valid work date that is not in the future.');
  const rows = await query(
    `UPDATE makeups SET emails = $1, work_date = $2, status = 'submitted'
     WHERE id = $3 AND status = 'requested' AND shift_date <= $2 RETURNING id`, [emails, date, id(form)]);
  if (!rows.length) go('/approvals', 'error', 'Not saved. The work date must be on or after the original shift.');
  go('/approvals', 'ok', 'Make-up work recorded. It counts once you approve it.');
}

export async function reviewMakeup(form) {
  await requireAdmin();
  const status = form.get('decision') === 'approved' ? 'approved' : 'rejected';
  // Open requests can only be cancelled. Approval needs recorded work.
  const from = status === 'approved' ? ['submitted'] : ['requested', 'submitted'];
  const rows = await query('UPDATE makeups SET status = $1 WHERE id = $2 AND status = ANY($3::text[]) RETURNING id', [status, id(form), from]);
  if (!rows.length) go('/approvals', 'error', 'That request was already reviewed.');
  go('/approvals', 'ok', status === 'approved' ? 'Make-up hours approved and added to pay.' : 'Make-up request closed without pay.');
}

export async function addAgent(form) {
  await requireAdmin();
  const name = String(form.get('name') || '').trim().slice(0, 80);
  const email = String(form.get('email') || '').trim().toLowerCase().slice(0, 200);
  const off = Number(form.get('off_day'));
  const start = String(form.get('start_date'));
  if (!name || !/^[^\s@]+@[^\s@]+$/.test(email) || !(off >= 0 && off <= 6) || !validDate(start)) go('/agents', 'error', 'Fill in every field.');
  const rows = await query(
    'INSERT INTO agents (name, email, off_day, start_date) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id',
    [name, email, off, start]);
  if (!rows.length) go('/agents', 'error', 'An agent with that email already exists.');
  go('/agents', 'ok', `${name} added.`);
}

export async function toggleAgent(form) {
  await requireAdmin();
  await query('UPDATE agents SET end_date = CASE WHEN end_date IS NULL THEN $1::text ELSE NULL END WHERE id = $2', [today(), id(form)]);
  go('/agents', 'ok', 'Agent updated.');
}

export async function addDemo() {
  await requireAdmin();
  await loadDemo();
  go('/', 'ok', 'Sample data loaded. Remove it any time from the Agents page.');
}
export async function removeDemo() {
  await requireAdmin();
  await query('DELETE FROM agents WHERE demo');
  go('/agents', 'ok', 'Sample data removed.');
}
