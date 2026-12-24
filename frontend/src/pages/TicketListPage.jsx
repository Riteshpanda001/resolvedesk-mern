import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { roles } from '../constants/roles';
import { ticketsService } from '../services/tickets';
import { getApiError } from '../services/http';
import { Button, Card, ErrorState, LoadingState, PageHeader, Pagination } from '../components/ui';
import { TicketFilters } from '../components/TicketFilters';
import { TicketTable } from '../components/TicketTable';

const initialFilters = { q: '', status: '', type: '', priority: '', severity: '', category: '', sortBy: 'createdAt', sortOrder: 'desc' };

function TicketListPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ tickets: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(async () => {
    try {
      const params = Object.fromEntries(Object.entries({ ...filters, page, limit: 10 }).filter(([, value]) => value !== ''));
      setResult(await ticketsService.list(params));
      setError('');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const timer = window.setTimeout(load, filters.q ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [load, refresh, filters.q]);

  function updateFilter(key, value) {
    setLoading(true);
    setError('');
    setPage(1);
    setFilters((previous) => ({ ...previous, [key]: value }));
  }

  const title = user.role === roles.EMPLOYEE ? 'My tickets' : user.role === roles.ENGINEER ? 'Assigned tickets' : 'All tickets';
  const description = user.role === roles.EMPLOYEE
    ? 'Review requests and incidents you have submitted.'
    : user.role === roles.ENGINEER
      ? 'Work on tickets assigned to your engineering account.'
      : 'Search and manage tickets across the service desk.';

  return (
    <>
      <PageHeader
        title={title}
        subtitle={description}
        action={user.role !== roles.ENGINEER && (
          <Link to="/tickets/new"><Button icon={Plus}>Create ticket</Button></Link>
        )}
      />
      <Card>
        <TicketFilters filters={filters} onChange={updateFilter} onClear={() => {
          setFilters(initialFilters);
          setPage(1);
          setLoading(true);
          setError('');
          setRefresh((value) => value + 1);
        }} />
        {loading ? <LoadingState label="Loading tickets" /> : error
          ? <ErrorState description={error} onRetry={() => {
            setError('');
            setLoading(true);
            setRefresh((value) => value + 1);
          }} />
          : (
            <>
              <TicketTable
                tickets={result.tickets}
                emptyTitle={filters.q || filters.status || filters.type || filters.priority || filters.severity || filters.category ? 'No matching tickets' : 'No tickets yet'}
                emptyDescription="Try changing the search or filter criteria."
              />
              <Pagination
                page={result.pagination?.page || page}
                totalPages={result.pagination?.totalPages || 1}
                onPageChange={(nextPage) => {
                  setLoading(true);
                  setPage(nextPage);
                }}
              />
              <div className="table-secondary" style={{ padding: '0 16px 12px' }}>
                {result.pagination?.total || 0} ticket{result.pagination?.total === 1 ? '' : 's'}
                <button className="icon-btn" aria-label="Refresh tickets" onClick={() => {
                  setLoading(true);
                  setRefresh((value) => value + 1);
                }} style={{ float: 'right', marginTop: -8 }}>
                  <RefreshCw size={14} />
                </button>
              </div>
            </>
          )}
      </Card>
    </>
  );
}

export { TicketListPage };
