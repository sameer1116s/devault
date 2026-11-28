import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler as queryHandler } from './query';

vi.mock('../lib/db', () => ({
  getPool: vi.fn().mockResolvedValue({
    query: vi.fn().mockResolvedValue({
      rows: [{ id: '1', title: 'Test RDS Task', status: 'PENDING', createdAt: '2026-01-01T00:00:00Z' }],
    }),
  }),
}));

describe('query Lambda handler', () => {
  beforeEach(() => {
    delete process.env.PRIVATE_GRAPHQL_URL;
  });

  it('returns 200 health status on GET', async () => {
    const event = {
      requestContext: { http: { method: 'GET' } },
    } as unknown as APIGatewayProxyEventV2;

    const res = (await queryHandler(event)) as { statusCode: number; body: string };
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).status).toBe('ok');
  });

  it('returns 400 when GraphQL query is missing on POST', async () => {
    const event = {
      requestContext: { http: { method: 'POST' } },
      body: JSON.stringify({}),
    } as unknown as APIGatewayProxyEventV2;

    const res = (await queryHandler(event)) as { statusCode: number; body: string };
    expect(res.statusCode).toBe(400);
  });

  it('queries RDS tasks on valid POST when PRIVATE_GRAPHQL_URL is unset', async () => {
    process.env.DB_HOST = 'localhost';
    const event = {
      requestContext: { http: { method: 'POST' } },
      body: JSON.stringify({ query: '{ tasks { id title status } }' }),
    } as unknown as APIGatewayProxyEventV2;

    const res = (await queryHandler(event)) as { statusCode: number; body: string };
    expect(res.statusCode).toBe(200);
    const parsed = JSON.parse(res.body);
    expect(parsed.data.tasks).toHaveLength(1);
    expect(parsed.data.tasks[0].title).toBe('Test RDS Task');
  });
});
