import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock3, Edit3, RefreshCw, RotateCcw, UserRoundCog, Wrench } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { roles, roleLabels } from '../constants/roles';
import { labelFor, formatDate, displayName } from '../utils/format';
import {
  canAssignTicket,
  canCloseTicket,
  canEditTicket,
  canReopenTicket,
  canResolveTicket,
  canStartTicket,
} from '../utils/permissions';
import { ticketsService } from '../services/tickets';
import { usersService } from '../services/users';
import { getApiError } from '../services/http';
import { Button, Card, EmptyState, ErrorState, LoadingState, Modal, PageHeader } from '../components/ui';
import { TicketForm } from '../components/TicketForm';
import { PriorityBadge, StatusBadge } from '../components/Badges';

function TicketDetailPage() {
  const { ticketId } = useParams();
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [etag, setEtag] = useState('');
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [commentsPaging, setCommentsPaging] = useState({ page: 1, totalPages: 1, total: 0 });
  const [activityPaging, setActivityPaging] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [relatedError, setRelatedError] = useState('');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [resolutionOpen, setResolutionOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState('');
  const [engineers, setEngineers] = useState([]);
  const [engineerId, setEngineerId] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [busy, setBusy] = useState(false);

  const loadRelated = useCallback(async (replace = true) => {
    const [commentsResult, activityResult] = await Promise.allSettled([
      ticketsService.listComments(ticketId, { page: 1, limit: 20 }),
      ticketsService.listActivity(ticketId, { page: 1, limit: 20 }),
    ]);
    if (commentsResult.status === 'fulfilled') {
      setComments(commentsResult.value.comments || []);
      setCommentsPaging(commentsResult.value.pagination || { page: 1, totalPages: 1, total: 0 });
    } else if (replace) {
      setComments([]);
      setRelatedError(getApiError(commentsResult.reason));
    }
    if (activityResult.status === 'fulfilled') {
      setActivity(activityResult.value.activities || []);
      setActivityPaging(activityResult.value.pagination || { page: 1, totalPages: 1, total: 0 });
    } else if (replace) {
      setActivity([]);
      setRelatedError(getApiError(activityResult.reason));
    }
    if (commentsResult.status === 'fulfilled' && activityResult.status === 'fulfilled') {
      setRelatedError('');
    }
  }, [ticketId]);

  const load = useCallback(async () => {
    try {
      const result = await ticketsService.get(ticketId);
      setTicket(result.ticket);
      setEtag(result.etag || '');
      setConflict(false);
      await loadRelated();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [ticketId, loadRelated]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, refresh]);

  async function mutate(operation, successMessage) {
    setBusy(true);
    try {
      const result = await operation();
      setTicket(result.ticket);
      if (result.etag) setEtag(result.etag);
      else {
        setLoading(true);
        setRefresh((value) => value + 1);
      }
      setConflict(false);
      toast.success(successMessage);
      setEditOpen(false);
      setAssignOpen(false);
      setResolutionOpen(false);
      setConfirmAction('');
      await loadRelated();
      return result.ticket;
    } catch (requestError) {
      const serverMessage = requestError.response?.data?.error?.message || '';
      if (requestError.response?.status === 409 && /changed by another request|reload and retry/i.test(serverMessage)) {
        setConflict(true);
      } else {
        toast.error(getApiError(requestError));
      }
      throw new Error(getApiError(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function startWork() {
    try {
      await mutate(() => ticketsService.changeStatus(ticket.id, etag, 'in_progress'), 'Work started.');
    } catch {
      // The mutation has already surfaced the failure to the user.
    }
  }

  async function resolveTicket(event) {
    event.preventDefault();
    const resolutionNotes = event.currentTarget.elements.resolutionNotes.value.trim();
    if (!resolutionNotes) return;
    try {
      await mutate(
        () => ticketsService.changeStatus(ticket.id, etag, 'resolved', resolutionNotes),
        'Ticket resolved.',
      );
    } catch {
      // Keep the resolution dialog open so the user can retry after resolving the conflict.
    }
  }

  async function closeTicket() {
    try {
      await mutate(() => ticketsService.close(ticket.id, etag), 'Ticket closed.');
    } catch {
      // The mutation has already surfaced the failure to the user.
    }
  }

  async function reopenTicket() {
    try {
      await mutate(() => ticketsService.reopen(ticket.id, etag), 'Ticket reopened.');
    } catch {
      // The mutation has already surfaced the failure to the user.
    }
  }

  async function updateTicket(input) {
    await mutate(() => ticketsService.update(ticket.id, etag, input), 'Ticket updated.');
  }

  async function assignTicket(event) {
    event.preventDefault();
    if (!engineerId) return;
    try {
      await mutate(() => ticketsService.assign(ticket.id, etag, engineerId), 'Ticket assigned.');
    } catch {
      // Keep the assignment dialog open so the user can retry after resolving the conflict.
    }
  }

  async function openAssignment() {
    setAssignOpen(true);
    setEngineers([]);
    setEngineerId('');
    try {
      const result = await usersService.list({ role: roles.ENGINEER, isActive: true, page: 1, limit: 100 });
      setEngineers(result.users || []);
    } catch (requestError) {
      toast.error(getApiError(requestError));
      setAssignOpen(false);
    }
  }

  async function addComment(event) {
    event.preventDefault();
    const body = commentBody.trim();
    if (!body) return;
    setBusy(true);
    try {
      await ticketsService.addComment(ticket.id, body);
      setCommentBody('');
      toast.success('Comment added.');
      await loadRelated();
    } catch (requestError) {
      toast.error(getApiError(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function loadMoreComments() {
    const nextPage = commentsPaging.page + 1;
    try {
      const result = await ticketsService.listComments(ticketId, { page: nextPage, limit: 20 });
      setComments((previous) => [...previous, ...(result.comments || [])]);
      setCommentsPaging(result.pagination);
    } catch (requestError) {
      toast.error(getApiError(requestError));
    }
  }

  async function loadMoreActivity() {
    const nextPage = activityPaging.page + 1;
    try {
      const result = await ticketsService.listActivity(ticketId, { page: nextPage, limit: 20 });
      setActivity((previous) => [...previous, ...(result.activities || [])]);
      setActivityPaging(result.pagination);
    } catch (requestError) {
      toast.error(getApiError(requestError));
    }
  }

  if (loading) {
    return <><PageHeader title="Ticket details" /><LoadingState label="Loading ticket" rows={5} /></>;
  }
  if (error || !ticket) {
    return (
      <>
        <PageHeader title="Ticket details" action={<Link to="/tickets" className="btn btn-secondary"><ArrowLeft size={14} /> Tickets</Link>} />
        <ErrorState title="Ticket unavailable" description={error} onRetry={() => {
          setError('');
          setLoading(true);
          setRefresh((value) => value + 1);
        }} />
      </>
    );
  }

  const canEdit = canEditTicket(user, ticket);
  const canStart = canStartTicket(user, ticket);
  const canResolve = canResolveTicket(user, ticket);
  const canClose = canCloseTicket(user, ticket);
  const canReopen = canReopenTicket(user, ticket);
  const canAssign = canAssignTicket(user, ticket);

  return (
    <>
      <PageHeader
        title={ticket.ticketNumber}
        subtitle={`Created ${formatDate(ticket.createdAt, { time: true })}`}
        action={<Link to="/tickets" className="btn btn-secondary"><ArrowLeft size={14} /> Back to tickets</Link>}
      />
      {conflict && (
        <div className="conflict-banner" role="alert">
          <span>This ticket changed since you opened it. Reload the latest version before making more changes.</span>
          <Button variant="secondary" icon={RefreshCw} onClick={() => {
            setLoading(true);
            setRefresh((value) => value + 1);
          }}>Reload latest</Button>
        </div>
      )}
      <div className="details-grid">
        <div style={{ display: 'grid', gap: 18 }}>
          <Card
            title="Ticket summary"
            action={canEdit && <Button variant="secondary" icon={Edit3} onClick={() => setEditOpen(true)}>Edit</Button>}
          >
            <div className="action-stack" style={{ marginBottom: 16 }}>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <span className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>{labelFor(ticket.type)}</span>
            </div>
            <h2 className="detail-title">{ticket.title}</h2>
            <p className="detail-copy">{ticket.description}</p>
            <div className="meta-grid">
              <div className="meta-item"><small>Category</small><span>{labelFor(ticket.category)}</span></div>
              <div className="meta-item"><small>Severity</small><span>{labelFor(ticket.severity)}</span></div>
              <div className="meta-item"><small>Affected service</small><span>{ticket.affectedService || '—'}</span></div>
              <div className="meta-item"><small>Created by</small><span>{ticket.createdBy === user.id ? 'You' : `${roleLabels[ticket.createdByUser?.role] || 'User'} · ${ticket.createdByUser?.name || 'Unknown user'}`}</span></div>
              <div className="meta-item"><small>Assigned engineer</small><span>{ticket.assignedTo ? `${roleLabels[ticket.assignedToUser?.role] || 'Engineer'} · ${ticket.assignedToUser?.name || 'Unknown user'}` : 'Unassigned'}</span></div>
              <div className="meta-item"><small>Last updated</small><span>{formatDate(ticket.updatedAt, { time: true })}</span></div>
            </div>
            {ticket.resolutionNotes && (
              <div style={{ marginTop: 20, borderTop: '1px solid #f1f5f9', paddingTop: 16 }}>
                <div className="field-label">Resolution notes</div>
                <p className="detail-copy">{ticket.resolutionNotes}</p>
              </div>
            )}
          </Card>
          <Card title="Comments">
            <form onSubmit={addComment} style={{ display: 'grid', gap: 9, marginBottom: 12 }}>
              <label className="field">
                <span className="field-label">Add a comment</span>
                <textarea className="textarea" aria-label="Add a comment" maxLength={5000} value={commentBody} onChange={(event) => setCommentBody(event.target.value)} placeholder="Share an update or ask a question…" />
              </label>
              <Button type="submit" disabled={!commentBody.trim() || busy} className="" style={{ justifySelf: 'end' }}>Post comment</Button>
            </form>
            {comments.length === 0
              ? <EmptyState title="No comments yet" description="Comments from the support team will appear here." />
              : (
                <div className="comment-list">
                  {comments.map((comment) => (
                    <article className="comment-item" key={comment.id}>
                      <div className="avatar" aria-hidden="true">{String(displayName(comment.author)).slice(0, 1).toUpperCase()}</div>
                      <div className="comment-copy">
                        <div className="comment-meta"><strong>{displayName(comment.author)}</strong> · {roleLabels[comment.author?.role] || ''} · {formatDate(comment.createdAt, { time: true })}</div>
                        {comment.body}
                      </div>
                    </article>
                  ))}
                  {commentsPaging.page < commentsPaging.totalPages && <Button variant="quiet" onClick={loadMoreComments}>Load older comments</Button>}
                </div>
              )}
          </Card>
        </div>
        <div style={{ display: 'grid', alignContent: 'start', gap: 18 }}>
          <Card title="Ticket actions">
            <div className="action-stack">
              {canStart && <Button icon={Wrench} disabled={busy || conflict} onClick={startWork}>Start work</Button>}
              {canResolve && <Button icon={Check} disabled={busy || conflict} onClick={() => setResolutionOpen(true)}>Resolve ticket</Button>}
              {canAssign && <Button variant="secondary" icon={UserRoundCog} disabled={busy || conflict} onClick={openAssignment}>{ticket.assignedTo ? 'Reassign' : 'Assign engineer'}</Button>}
              {canClose && <Button variant="secondary" icon={Check} disabled={busy || conflict} onClick={() => setConfirmAction('close')}>Close ticket</Button>}
              {canReopen && <Button variant="secondary" icon={RotateCcw} disabled={busy || conflict} onClick={() => setConfirmAction('reopen')}>Reopen ticket</Button>}
              {!canStart && !canResolve && !canAssign && !canClose && !canReopen
                && <p className="table-secondary">No actions are available for your role and this ticket’s current status.</p>}
            </div>
            <div className="metric-inline" style={{ marginTop: 16 }}>
              <span className="metric-chip"><Clock3 size={12} /> Version {ticket.version ?? '—'}</span>
            </div>
          </Card>
          <Card title={`Activity history${activityPaging.total ? ` (${activityPaging.total})` : ''}`}>
            {activity.length === 0
              ? <EmptyState title="No activity recorded" />
              : (
                <div className="timeline">
                  {activity.map((item) => (
                    <div className="timeline-item" key={item.id}>
                      <span className="timeline-dot" aria-hidden="true" />
                      <div className="timeline-copy">
                        <div className="timeline-meta">{displayName(item.actor)} · {formatDate(item.createdAt, { time: true })}</div>
                        {labelFor(item.action)}
                      </div>
                    </div>
                  ))}
                  {activityPaging.page < activityPaging.totalPages && <Button variant="quiet" onClick={loadMoreActivity}>Load older activity</Button>}
                </div>
              )}
            {relatedError && <p className="form-error" role="status">{relatedError}</p>}
          </Card>
        </div>
      </div>

      {editOpen && (
        <Modal title="Edit ticket" onClose={() => setEditOpen(false)}>
          <p className="table-secondary" style={{ marginBottom: 15 }}>Category and ticket type are set at creation and cannot be changed.</p>
          <TicketForm edit initialTicket={ticket} busy={busy} onCancel={() => setEditOpen(false)} onSubmit={updateTicket} />
        </Modal>
      )}
      {assignOpen && (
        <Modal title="Assign ticket" onClose={() => setAssignOpen(false)}>
          {engineers.length === 0
            ? <EmptyState title="No active engineers found" description="Create or activate an engineer account before assigning this ticket." />
            : (
              <form onSubmit={assignTicket}>
                <label className="field">
                  <span className="field-label">Active support engineer</span>
                  <select className="select" value={engineerId} required onChange={(event) => setEngineerId(event.target.value)}>
                    <option value="">Select an engineer</option>
                    {engineers.map((engineer) => <option key={engineer.id} value={engineer.id}>{engineer.name} · {engineer.department}</option>)}
                  </select>
                </label>
                <div className="form-actions">
                  <Button type="button" variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={!engineerId || busy}>Assign ticket</Button>
                </div>
              </form>
            )}
        </Modal>
      )}
      {resolutionOpen && (
        <Modal title="Resolve ticket" onClose={() => setResolutionOpen(false)}>
          <form onSubmit={resolveTicket}>
            <label className="field">
              <span className="field-label">Resolution notes <span style={{ color: '#dc2626' }}>*</span></span>
              <textarea className="textarea" name="resolutionNotes" required minLength={1} maxLength={5000} placeholder="Describe the resolution and any follow-up…" />
            </label>
            <div className="form-actions">
              <Button type="button" variant="secondary" onClick={() => setResolutionOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>Mark resolved</Button>
            </div>
          </form>
        </Modal>
      )}
      {confirmAction && (
        <Modal title={confirmAction === 'close' ? 'Close this ticket?' : 'Reopen this ticket?'} onClose={() => setConfirmAction('')}>
          <p className="detail-copy">
            {confirmAction === 'close'
              ? 'Closing confirms the resolution is complete.'
              : 'Reopening returns this ticket to Open and clears its current assignment and resolution fields. Historical activity will remain.'}
          </p>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setConfirmAction('')}>Cancel</Button>
            <Button disabled={busy || conflict} onClick={confirmAction === 'close' ? closeTicket : reopenTicket}>
              {confirmAction === 'close' ? 'Close ticket' : 'Reopen ticket'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

export { TicketDetailPage };
