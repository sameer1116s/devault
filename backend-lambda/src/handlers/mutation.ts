import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getPool } from '../lib/db';
import { forwardToPrivateGraphQL } from '../lib/graphqlProxy';
import {
  createMemoryTask,
  deleteMemoryTask,
  updateMemoryTaskStatus,
  type MemoryTask,
} from '../lib/memoryStore';
import { broadcastTaskEvent } from './subscription';

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
};

/**
 * AWS Lambda handler for GraphQL mutation operations.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const { query, variables } = body as { query?: string; variables?: Record<string, unknown> };

    if (!query) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ errors: [{ message: 'Missing GraphQL mutation' }] }),
      };
    }

    let payload: Record<string, unknown>;
    if (process.env.PRIVATE_GRAPHQL_URL) {
      const authorization = event.headers?.authorization || event.headers?.Authorization;
      payload = await forwardToPrivateGraphQL<Record<string, unknown>>({
        query,
        variables,
        authorization,
      });
    } else if (!process.env.DB_SECRET_ARN && !process.env.DB_HOST) {
      if (query.includes('createTask')) {
        const task = createMemoryTask(String(variables?.title || 'Untitled Task'));
        payload = { data: { createTask: task } };
      } else if (query.includes('updateTaskStatus')) {
        const updated = updateMemoryTaskStatus(
          String(variables?.id || ''),
          (variables?.status as MemoryTask['status']) || 'DONE'
        );
        payload = { data: { updateTaskStatus: updated } };
      } else if (query.includes('deleteTask')) {
        const deleted = deleteMemoryTask(String(variables?.id || ''));
        payload = { data: { deleteTask: deleted } };
      } else {
        payload = { errors: [{ message: 'Unsupported mutation operation' }] };
      }
    } else {
      const pool = await getPool();
      const title = String(variables?.title || 'Untitled Task');
      const result = await pool.query(
        'INSERT INTO tasks (title, status) VALUES ($1, $2) RETURNING id, title, status, created_at AS "createdAt"',
        [title, 'PENDING']
      );
      payload = { data: { createTask: result.rows[0] } };
    }

    const data = payload.data as Record<string, unknown> | undefined;
    if (data?.createVaultItem) {
      await broadcastTaskEvent({ type: 'VAULT_ITEM_CREATED', item: data.createVaultItem });
    } else if (data?.togglePinVaultItem) {
      await broadcastTaskEvent({ type: 'VAULT_ITEM_UPDATED', item: data.togglePinVaultItem });
    } else if (data?.deleteVaultItem && variables?.id) {
      await broadcastTaskEvent({ type: 'VAULT_ITEM_DELETED', id: String(variables.id) });
    }

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify(payload),
    };
  } catch (err) {
    console.error('Mutation handler error:', err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        errors: [{ message: err instanceof Error ? err.message : 'Internal server error' }],
      }),
    };
  }
}
