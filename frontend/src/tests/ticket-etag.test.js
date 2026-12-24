import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ticketsService } from '../services/tickets';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));

vi.mock('../services/http', () => ({
  default: apiMock,
  responseData: (response) => response.data.data,
}));

describe('ticket version headers', () => {
  beforeEach(() => {
    apiMock.get.mockReset();
    apiMock.patch.mockReset();
    apiMock.post.mockReset();
  });

  it('returns the exact ETag from ticket details and sends it unchanged for updates', async () => {
    apiMock.get.mockResolvedValue({
      data: { data: { ticket: { id: 'ticket-1', version: 7 } } },
      headers: { etag: '"7"' },
    });
    const detail = await ticketsService.get('ticket-1');
    expect(detail.etag).toBe('"7"');

    apiMock.patch.mockResolvedValue({
      data: { data: { ticket: { id: 'ticket-1', version: 8 } } },
      headers: { etag: '"8"' },
    });
    const updated = await ticketsService.update('ticket-1', detail.etag, { title: 'Updated ticket title' });
    expect(apiMock.patch).toHaveBeenCalledWith(
      '/tickets/ticket-1',
      { title: 'Updated ticket title' },
      { headers: { 'If-Match': '"7"' } },
    );
    expect(updated.etag).toBe('"8"');
  });

  it('refuses to issue a versioned mutation without the current ETag', async () => {
    await expect(ticketsService.close('ticket-1', '')).rejects.toThrow('current ticket ETag');
    expect(apiMock.post).not.toHaveBeenCalled();
  });
});
