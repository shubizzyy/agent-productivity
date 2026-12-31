import test from 'node:test';
import assert from 'node:assert/strict';
import { calcDay, calcMonth, toHours, toPay, HOURLY_RATE, MONTHLY_HOURS } from '../lib/rules.js';
import { parseReport, warnings } from '../lib/parse.js';

const BRIEF = `Productivity Report 29/12/2026
Jennifer <j@example.com>
Here is the productivity for today:
**
Closed (not sent) - 10
Drafted - 40
Approved -35
Sent - 35
Approved don’t send -5
Not approved -0
**`;
const day = (sent, extra = {}) => calcDay({ date: '2026-12-29', scheduled: true, report: { sent, extra_status: 'pending' }, ...extra });

test('rate: $150 over 26 days of 4 hours', () => {
  assert.equal(MONTHLY_HOURS, 104);
  assert.equal(HOURLY_RATE.toFixed(4), '1.4423');
  assert.equal(toPay(104 * 13), 150);
});
test('reads the email from the brief', () => {
  const { values, date } = parseReport(BRIEF);
  assert.equal(date, '2026-12-29');
  assert.deepEqual(values, { closed: 10, drafted: 40, approved: 35, sent: 35, approved_not_sent: 5, not_approved: 0 });
  assert.deepEqual(warnings(values), []);
});
test('"Closed (not sent)" is never read as Sent', () => assert.equal(parseReport('Closed (not sent) - 10').values.sent, undefined));
test('quoted older report does not override; bad date rejected', () => {
  assert.equal(parseReport('Sent: 50\n> Sent - 12').values.sent, 50);
  assert.equal(parseReport('Productivity Report 31/02/2026').date, null);
});
test('brief example: 35 sent', () => {
  const d = day(35);
  assert.equal(d.waste, 17);
  assert.equal(toHours(d.productive).toFixed(2), '2.69');
  assert.equal(toPay(d.payable), 3.88);
});
test('extra is only paid once approved', () => {
  assert.equal(day(60).payable, 52);
  assert.equal(day(60, { report: { sent: 60, extra_status: 'approved' } }).payable, 60);
  assert.equal(day(60, { report: { sent: 60, extra_status: 'rejected' } }).payable, 52);
});
test('make-up counts once approved, up to the shortfall', () => {
  assert.equal(day(35, { makeups: [{ status: 'submitted', emails: 17 }] }).payable, 35);
  assert.equal(day(35, { makeups: [{ status: 'approved', emails: 10 }] }).waste, 7);
  assert.equal(day(35, { makeups: [{ status: 'approved', emails: 99 }] }).payable, 52);
});
test('month: missing, day off, today and start date', () => {
  const agent = { off_day: 0, start_date: '2026-12-21', end_date: null }; // Monday
  const m = calcMonth({ agent, month: '2026-12', today: '2026-12-29', makeups: [], reports: [{ report_date: '2026-12-27', sent: 13, extra_status: 'approved' }] });
  assert.equal(m.missing, 7); // 21-26 and 28; 29 is still today
  assert.equal(m.extraApproved, 13); // Sunday work is all extra
  assert.equal(m.pay, 1.44);
});
