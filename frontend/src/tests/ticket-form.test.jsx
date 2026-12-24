import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicketForm } from '../components/TicketForm';

describe('ticket form', () => {
  it('allows category selection when creating a ticket', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TicketForm onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText('Title'), 'Cannot access internal portal');
    await user.type(screen.getByLabelText('Description'), 'The internal operations portal returns an error on sign in.');
    await user.selectOptions(screen.getByLabelText('Category'), 'account_access');
    await user.click(screen.getByRole('button', { name: 'Create ticket' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      type: 'it_support',
      category: 'account_access',
    }));
  });

  it('does not expose category editing after ticket creation', () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <TicketForm
        edit
        initialTicket={{
          title: 'Cannot access portal',
          description: 'The portal fails when I sign in to my account.',
          category: 'account_access',
          type: 'it_support',
        }}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.queryByLabelText('Category')).not.toBeInTheDocument();
    screen.getByRole('button', { name: 'Save changes' }).click();
    return waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('category');
    });
  });
});
