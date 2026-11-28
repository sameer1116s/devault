import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getPool } from '../lib/db';
import { forwardToPrivateGraphQL } from '../lib/graphqlProxy';
import { listMemoryTasks } from '../lib/memoryStore';
import { handler as mutationHandler } from './mutation';

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
};

/**
 * AWS Lambda handler for GraphQL query operations (and GraphQL POST mutations).
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  try {
    if (event.requestContext.http.method === 'GET') {
      if (process.env.DB_SECRET_ARN) {
        await getPool();
      }
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ status: 'ok', service: 'graphql-query-lambda' }),
      };
    }

    const body = event.body ? JSON.parse(event.body) : {};
    const { query, variables } = body as { query?: string; variables?: Record<string, unknown> };

    if (!query) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ errors: [{ message: 'Missing GraphQL query' }] }),
      };
    }

    if (query.trim().startsWith('mutation')) {
      return mutationHandler(event);
    }

    if (process.env.PRIVATE_GRAPHQL_URL) {
      const authorization = event.headers?.authorization || event.headers?.Authorization;
      const upstream = await forwardToPrivateGraphQL({ query, variables, authorization });
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(upstream),
      };
    }

    if (!process.env.DB_SECRET_ARN && !process.env.DB_HOST) {
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ data: { tasks: listMemoryTasks() } }),
      };
    }

    const pool = await getPool();
    const result = await pool.query(
      'SELECT id, title, status, created_at AS "createdAt" FROM tasks ORDER BY created_at DESC'
    );

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ data: { tasks: result.rows } }),
    };
  } catch (err) {
    console.error('Query handler error:', err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        errors: [{ message: err instanceof Error ? err.message : 'Internal server error' }],
      }),
    };
  }
}
