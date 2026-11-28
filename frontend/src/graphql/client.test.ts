import { describe, expect, it, vi } from 'vitest';
import { executeGraphQL } from './client';

describe('executeGraphQL', () => {
  it('returns data and sends Authorization header when token is provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: { vaultItems: [{ id: '1', title: 'ECS Rollback', category: 'RUNBOOK' }] },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await executeGraphQL<{ vaultItems: Array<{ id: string }> }>(
      '{ vaultItems { id } }',
      {},
      'jwt-token',
      'https://api.example.com/graphql'
    );

    expect(result.vaultItems).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/graphql',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-token' }),
      })
    );
    vi.unstubAllGlobals();
  });

  it('throws on GraphQL errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ errors: [{ message: 'Authentication required' }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      executeGraphQL('{ me { id } }', {}, null, 'https://api.example.com/graphql')
    ).rejects.toThrow('Authentication required');
    vi.unstubAllGlobals();
  });
});
