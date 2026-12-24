import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { TicketForm } from '../components/TicketForm';
import { Card, PageHeader } from '../components/ui';
import { ticketsService } from '../services/tickets';
import { getApiError } from '../services/http';

function TicketCreatePage() {
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function create(input) {
    setBusy(true);
    try {
      const { ticket } = await ticketsService.create(input);
      toast.success(`Ticket ${ticket.ticketNumber} created.`);
      navigate(`/tickets/${ticket.id}`, { replace: true });
    } catch (error) {
      throw new Error(getApiError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Create a ticket"
        subtitle="Share enough detail to help your support team investigate."
        action={<Link to="/tickets" className="btn btn-secondary"><ArrowLeft size={14} /> Back to tickets</Link>}
      />
      <Card className="ticket-form-card">
        <TicketForm onSubmit={create} busy={busy} />
      </Card>
    </>
  );
}

export { TicketCreatePage };
