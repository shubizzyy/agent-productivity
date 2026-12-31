import './globals.css';
export const metadata = { title: 'Agent Productivity', description: 'Track agent productivity and pay' };
export const dynamic = 'force-dynamic';
export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
