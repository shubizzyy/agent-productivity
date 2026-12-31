import Link from 'next/link';
import { getAgents, today } from '../../lib/data.js';
import { requireAdmin } from '../../lib/auth.js';
import { addAgent, addDemo, removeDemo, toggleAgent } from '../actions.js';
import { Shell } from '../ui.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export default async function Agents({ searchParams }) {
  await requireAdmin();
  const agents = await getAgents();
  return (
    <Shell current="/agents" params={await searchParams} title="Agents">
      <section>
        <h2>Add an agent</h2>
        <form action={addAgent} className="fields">
          <label>Name<input name="name" required maxLength={80} /></label>
          <label>Email they report from<input type="email" name="email" required /></label>
          <label>Weekly day off<select name="off_day" defaultValue="0">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
          <label>Start date<input type="date" name="start_date" defaultValue={today()} required /></label>
          <button className="primary">Add agent</button>
        </form>
      </section>
      <section>
        <h2>Team</h2>
        {agents.length === 0 ? <p className="muted">No agents yet.</p> : (
          <div className="scroll"><table>
            <thead><tr><th>Name</th><th>Email</th><th>Day off</th><th>Started</th><th>Status</th><th></th></tr></thead>
            <tbody>{agents.map((a) => (
              <tr key={a.id}>
                <td><Link href={`/agents/${a.id}`}>{a.name}</Link></td><td>{a.email}</td><td>{DAYS[a.off_day]}</td><td>{a.start_date}</td>
                <td>{a.end_date ? `Left ${a.end_date}` : 'Active'}</td>
                <td><form action={toggleAgent}><input type="hidden" name="id" value={a.id} /><button>{a.end_date ? 'Reactivate' : 'Mark as left'}</button></form></td>
              </tr>))}
            </tbody>
          </table></div>
        )}
        <div className="row spaced">{agents.some((a) => a.demo)
          ? <form action={removeDemo}><button>Remove sample data</button></form>
          : <form action={addDemo}><button>Load sample data</button></form>}</div>
      </section>
    </Shell>
  );
}
