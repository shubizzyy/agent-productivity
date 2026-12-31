import Link from 'next/link';
import { getAgents, today } from '../../lib/data.js';
import { requireAdmin } from '../../lib/auth.js';
import { Shell } from '../ui.js';
import ImportForm from './form.js';
export default async function Import({ searchParams }) {
  await requireAdmin();
  const agents = (await getAgents()).map(({ id, name, email }) => ({ id, name, email }));
  return (
    <Shell current="/import" params={await searchParams} title="Add report">
      {agents.length ? <ImportForm agents={agents} today={today()} /> : <section className="empty"><p>Add an agent first, then you can record their reports.</p><Link className="button primary" href="/agents">Add agents</Link></section>}
    </Shell>
  );
}
