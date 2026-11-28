import { getDbCredentials } from './secrets';

export interface GraphQLRequestPayload {
  query: string;
  variables?: Record<string, unknown>;
  authorization?: string;
}

/**
 * Forwards a GraphQL query/mutation (and caller Authorization header)
 * to the private ECS Fargate GraphQL server inside the VPC.
 */
export async function forwardToPrivateGraphQL<T = unknown>(
  payload: GraphQLRequestPayload
): Promise<T> {
  const endpoint = process.env.PRIVATE_GRAPHQL_URL;
  if (!endpoint) {
    throw new Error('PRIVATE_GRAPHQL_URL is not configured');
  }

  const creds = await getDbCredentials();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-internal-api-key': creds.internalApiKey || '',
  };
  if (payload.authorization) {
    headers.Authorization = payload.authorization;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query: payload.query, variables: payload.variables }),
  });

  if (!response.ok) {
    throw new Error(`Private GraphQL server responded with ${response.status}`);
  }

  return (await response.json()) as T;
}
