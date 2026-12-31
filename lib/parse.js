// Reads the daily productivity email. Shared by the import page and the email webhook.
export const FIELDS = [
  ['closed', 'Closed (not sent)', /^closed\s*\(?\s*not\s+sent\s*\)?/i],
  ['drafted', 'Drafted', /^drafted/i],
  ['approved_not_sent', "Approved don't send", /^approved\s*\(?\s*(?:don.?t|do\s+not)\s+send\s*\)?/i],
  ['not_approved', 'Not approved', /^not\s+approved/i],
  ['approved', 'Approved', /^approved/i],
  ['sent', 'Sent', /^sent/i],
];
const NUMBER = /^\s*[-–—−:=]*\s*(\d{1,5})\b/;

export function validDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return false;
  const d = new Date(iso + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export function parseReport(text) {
  const values = {};
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/^[\s>*•\-_]+/, '').replace(/\*/g, '');
    for (const [key, , label] of FIELDS) {
      const hit = line.match(label);
      if (!hit) continue;
      const n = line.slice(hit[0].length).match(NUMBER);
      // First value wins, so quoted older reports further down are ignored
      if (n && values[key] === undefined) values[key] = Number(n[1]);
      break;
    }
  }
  const d = String(text).match(/productivity\s+report\D{0,10}(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/i);
  const iso = d ? `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : null; // DD/MM/YYYY
  return { values, date: validDate(iso) ? iso : null };
}

// Things worth a second look. They never block saving.
export function warnings(v) {
  const out = [];
  if (v.approved != null && v.sent > v.approved) out.push('More emails sent than approved.');
  const reviewed = [v.approved, v.approved_not_sent, v.not_approved];
  if (v.drafted != null && reviewed.every((n) => n != null)) {
    const total = reviewed.reduce((a, b) => a + b, 0);
    if (total !== v.drafted) out.push(`Drafted is ${v.drafted}, but approved, don't send and not approved add up to ${total}.`);
  }
  return out;
}
