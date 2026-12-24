import { useState } from 'react';
import { ticketCategories, ticketPriorities, ticketSeverities, ticketTypes, ticketLabels } from '../constants/tickets';
import { labelFor } from '../utils/format';
import { Button } from './ui';

const emptyTicket = {
  title: '',
  description: '',
  type: 'it_support',
  category: 'software',
  priority: 'medium',
  severity: 'medium',
  affectedService: '',
};

export function TicketForm({ initialTicket, edit = false, onSubmit, onCancel, busy = false }) {
  const [form, setForm] = useState(() => ({
    ...emptyTicket,
    ...(initialTicket || {}),
    affectedService: initialTicket?.affectedService || '',
  }));
  const [error, setError] = useState('');
  const set = (key) => (event) => setForm((previous) => ({ ...previous, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (form.title.trim().length < 5 || form.title.trim().length > 200) {
      setError('Title must be between 5 and 200 characters.');
      return;
    }
    if (form.description.trim().length < 10 || form.description.trim().length > 10000) {
      setError('Description must be between 10 and 10,000 characters.');
      return;
    }
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      priority: form.priority,
      severity: form.severity,
      affectedService: form.affectedService.trim() || null,
    };
    if (!edit) Object.assign(payload, { type: form.type, category: form.category });
    try {
      await onSubmit(payload);
    } catch (submitError) {
      setError(submitError.message || 'Unable to save ticket. Please review the fields and try again.');
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="form-grid">
        <label className="field span-2">
          <span className="field-label">Title</span>
          <input className="input" required minLength={5} maxLength={200} value={form.title} onChange={set('title')} />
        </label>
        <label className="field span-2">
          <span className="field-label">Description</span>
          <textarea className="textarea" required minLength={10} maxLength={10000} value={form.description} onChange={set('description')} />
        </label>
        {!edit && (
          <>
            <label className="field">
              <span className="field-label">Request type</span>
              <select className="select" value={form.type} onChange={set('type')}>
                {ticketTypes.map((value) => <option key={value} value={value}>{labelFor(value, ticketLabels)}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Category</span>
              <select className="select" value={form.category} onChange={set('category')}>
                {ticketCategories.map((value) => <option key={value} value={value}>{labelFor(value, ticketLabels)}</option>)}
              </select>
            </label>
          </>
        )}
        <label className="field">
          <span className="field-label">Priority</span>
          <select className="select" value={form.priority} onChange={set('priority')}>
            {ticketPriorities.map((value) => <option key={value} value={value}>{labelFor(value)}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Severity</span>
          <select className="select" value={form.severity} onChange={set('severity')}>
            {ticketSeverities.map((value) => <option key={value} value={value}>{labelFor(value)}</option>)}
          </select>
        </label>
        <label className="field span-2">
          <span className="field-label">Affected service <span style={{ color: '#94a3b8', fontWeight: 400 }}>Optional</span></span>
          <input className="input" maxLength={120} value={form.affectedService} onChange={set('affectedService')} />
        </label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : edit ? 'Save changes' : 'Create ticket'}</Button>
      </div>
    </form>
  );
}
