import { login } from '../actions.js';
import { Notice } from '../ui.js';
export default async function Login({ searchParams }) {
  return (
    <main className="login">
      <h1>Agent Productivity</h1>
      <p className="muted">Management sign-in</p>
      <Notice params={await searchParams} />
      <form action={login} className="stack">
        <label>Password<input type="password" name="password" required autoFocus autoComplete="current-password" /></label>
        <button className="primary">Sign in</button>
      </form>
    </main>
  );
}
