// Every business rule and calculation lives here. No database or UI code.
export const RULES = {
  hoursPerDay: 4,
  daysPerWeek: 6,
  emailsPerHour: 13,
  monthlyPay: 150,
};
export const DAILY_TARGET = RULES.hoursPerDay * RULES.emailsPerHour; // 52
// 6 days x 52 weeks / 12 months = 26 working days, so 104 hours a month
export const MONTHLY_HOURS = (RULES.daysPerWeek * 52 / 12) * RULES.hoursPerDay;
export const HOURLY_RATE = RULES.monthlyPay / MONTHLY_HOURS;

export const toHours = (emails) => emails / RULES.emailsPerHour;
export const toPay = (emails) => Math.round(toHours(emails) * HOURLY_RATE * 100) / 100;

const sum = (rows, pick) => rows.reduce((n, r) => n + pick(r), 0);

// One agent, one day. Counted in whole emails so that nothing is lost to rounding.
export function calcDay({ date, report, scheduled, makeups = [] }) {
  const sent = report ? report.sent : 0;
  const target = scheduled ? DAILY_TARGET : 0;
  const base = Math.min(sent, target);
  const shortfall = target - base;
  const extra = sent - base;
  const approvedMakeup = sum(makeups.filter((m) => m.status === 'approved'), (m) => m.emails);
  const madeUp = Math.min(shortfall, approvedMakeup); // can't make up more than was missed
  const extraStatus = extra > 0 ? report.extra_status : null;
  const extraApproved = extraStatus === 'approved' ? extra : 0;
  return {
    date, report, scheduled, makeups, sent, target, base, extra, extraStatus, extraApproved, madeUp,
    waste: shortfall - madeUp,
    productive: base + madeUp,
    payable: base + madeUp + extraApproved,
    missing: scheduled && !report,
  };
}

export const weekday = (date) => new Date(date + 'T00:00:00Z').getUTCDay();

export function datesInMonth(month) {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}

// One agent, one month. A scheduled day counts once it is over (before `today`),
// or as soon as its report arrives.
export function calcMonth({ agent, month, today, reports, makeups }) {
  const byDate = new Map(reports.map((r) => [r.report_date, r]));
  const days = [];
  for (const date of datesInMonth(month)) {
    const report = byDate.get(date);
    const employed = date >= agent.start_date && (!agent.end_date || date <= agent.end_date);
    const scheduled = employed && weekday(date) !== agent.off_day;
    if (!report && !(scheduled && date < today)) continue;
    days.push(calcDay({ date, report, scheduled, makeups: makeups.filter((m) => m.shift_date === date) }));
  }
  const total = (key) => sum(days, (d) => d[key]);
  const target = total('target');
  const productive = total('productive');
  const payable = total('payable');
  return {
    agent, days, target, productive, payable,
    sent: total('sent'),
    waste: total('waste'),
    madeUp: total('madeUp'),
    extraApproved: total('extraApproved'),
    extraPending: sum(days.filter((d) => d.extraStatus === 'pending'), (d) => d.extra),
    missing: days.filter((d) => d.missing).length,
    rate: target ? productive / target : null,
    pay: toPay(payable),
  };
}
