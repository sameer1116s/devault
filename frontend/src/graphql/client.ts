export interface User {
  id: string;
  name: string;
  email: string;
}

export type VaultCategory = 'SNIPPET' | 'RUNBOOK' | 'INCIDENT' | 'NOTE';

export interface VaultItem {
  id: string;
  title: string;
  category: VaultCategory;
  content: string;
  tags: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

const API_URL = import.meta.env.VITE_GRAPHQL_HTTP_URL || 'http://localhost:4000/graphql';
const WS_URL = import.meta.env.VITE_GRAPHQL_WS_URL || '';

/**
 * Executes a GraphQL query or mutation over HTTP POST with optional Bearer token.
 */
export async function executeGraphQL<T>(
  query: string,
  variables: Record<string, unknown> = {},
  token?: string | null,
  endpoint: string = API_URL
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL HTTP error: ${response.status} ${response.statusText}`);
  }

  const payload = (await response.json()) as GraphQLResponse<T>;
  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors.map((e) => e.message).join('; '));
  }
  if (!payload.data) {
    throw new Error('GraphQL response missing data');
  }
  return payload.data;
}

/**
 * Subscribes to real-time vault item updates over API Gateway WebSockets.
 */
export function subscribeToVaultUpdates(
  onMessage: (event: { type: string; item?: VaultItem; id?: string }) => void,
  wsUrl: string = WS_URL
): () => void {
  if (!wsUrl) {
    return () => {};
  }

  const socket = new WebSocket(wsUrl);
  socket.onopen = () => {
    socket.send(JSON.stringify({ action: 'subscribe', topic: 'vault' }));
  };
  socket.onmessage = (msg) => {
    try {
      const parsed = JSON.parse(msg.data as string);
      onMessage(parsed);
    } catch {
      // Ignore malformed heartbeat frames
    }
  };

  return () => {
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      socket.close();
    }
  };
}
