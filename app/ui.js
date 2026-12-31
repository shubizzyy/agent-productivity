import Link from 'next/link';
import { toHours } from '../lib/rules.js';
import { getApprovals } from '../lib/data.js';
import { requireAdmin } from '../lib/auth.js';
import { logout } from './actions.js';

export const hrs = (emails) => `${toHours(emails).toFixed(1)} h`;
export const usd = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const pct = (n) => (n === null ? 'No shifts yet' : `${Math.round(n * 100)}%`);
export const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export async function Shell({ current, params = {}, title, children, tools }) {
  await requireAdmin();
  const a = await getApprovals();
  const waiting = a.extra.length + a.submitted.length;
  const links = [['/', 'Overview'], ['/approvals', 'Approvals'], ['/import', 'Add report'], ['/agents', 'Agents']];
  return (
    <>
      <header className="top">
        <strong>Agent Productivity</strong>
        <nav>
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={current === href ? 'page' : undefined}>
              {label}{href === '/approvals' && waiting > 0 && <span className="count">{waiting}</span>}
            </Link>
          ))}
        </nav>
        <form action={logout}><button className="quiet">Sign out</button></form>
      </header>
      <main>
        <div className="head"><h1>{title}</h1>{tools}</div>
        <Notice params={params} />
        {children}
      </main>
    </>
  );
}
export function Notice({ params }) {
  if (params.error) return <p className="notice bad" role="alert">{String(params.error)}</p>;
  if (params.ok) return <p className="notice good" role="status">{String(params.ok)}</p>;
  return null;
}
export function MonthPicker({ month }) {
  return (
    <form className="row">
      <input type="month" name="month" defaultValue={month} aria-label="Month" />
      <button>Show</button>
    </form>
  );
}
export const Tile = ({ label, value, note }) => (
  <div className="tile"><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</div>
);
