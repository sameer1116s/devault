import { createYoga } from 'graphql-yoga';
import type { Pool } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { signJwt } from './auth';
import { buildSchema, type GraphQLContext } from './schema';

describe('Private DevVault GraphQL Server schema', () => {
  it('resolves health query', async () => {
    const mockPool = { query: vi.fn() } as unknown as Pool;
    const yoga = createYoga<GraphQLContext>({
      schema: buildSchema(),
      context: async () => ({ pool: mockPool }),
    });

    const response = await yoga.fetch('http://localhost/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ health }' }),
    });

    const result = (await response.json()) as { data?: { health: string } };
    expect(result.data?.health).toBe('ok');
  });

  it('creates a vault item for an authenticated user', async () => {
    const token = signJwt({ id: 'user-1', email: 'kerthik@example.com', name: 'Kerthik' });
    const mockPool = {
      query: vi.fn().mockImplementation(async (sql: string) => {
        if (sql.includes('revoked_tokens')) {
          return { rowCount: 0, rows: [] };
        }
        return {
          rowCount: 1,
          rows: [
            {
              id: 'item-1',
              title: 'ECS Rollback',
              category: 'RUNBOOK',
              content: 'aws ecs update-service --force-new-deployment',
              tags: 'aws,ecs',
              pinned: false,
              createdAt: '2026-01-01T00:00:00Z',
              updatedAt: '2026-01-01T00:00:00Z',
            },
          ],
        };
      }),
    } as unknown as Pool;

    const yoga = createYoga<GraphQLContext>({
      schema: buildSchema(),
      context: async ({ request }) => ({
        pool: mockPool,
        authHeader: request.headers.get('authorization') || undefined,
      }),
    });

    const response = await yoga.fetch('http://localhost/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        query:
          'mutation($title: String!, $category: VaultCategory!, $content: String!, $tags: String) { createVaultItem(title: $title, category: $category, content: $content, tags: $tags) { id title category } }',
        variables: {
          title: 'ECS Rollback',
          category: 'RUNBOOK',
          content: 'aws ecs update-service --force-new-deployment',
          tags: 'aws,ecs',
        },
      }),
    });

    const result = (await response.json()) as {
      errors?: unknown[];
      data?: { createVaultItem: { title: string } };
    };
    expect(result.errors).toBeUndefined();
    expect(result.data?.createVaultItem.title).toBe('ECS Rollback');
  });
});
