import { Link } from 'react-router-dom';
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { Button, PageHeader } from '../components/ui';

export function UnauthorizedPage() {
  return (
    <>
      <PageHeader title="Access restricted" subtitle="Your account does not have permission to open this page." />
      <section className="card empty-state">
        <ShieldAlert size={28} color="#d97706" aria-hidden="true" />
        <h3>Ask an administrator if you need access.</h3>
        <Link to="/"><Button icon={Home}>Return to overview</Button></Link>
      </section>
    </>
  );
}

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" subtitle="The page may have moved or the address may be incorrect." />
      <section className="card empty-state">
        <h3>We could not find that page.</h3>
        <Link to="/"><Button variant="secondary" icon={ArrowLeft}>Back to overview</Button></Link>
      </section>
    </>
  );
}
