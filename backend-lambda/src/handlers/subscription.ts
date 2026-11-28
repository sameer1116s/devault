import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from '@aws-sdk/client-apigatewaymanagementapi';
import type { APIGatewayProxyWebsocketEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getPool } from '../lib/db';

const memoryConnections = new Set<string>();

function hasDatabaseConfig(): boolean {
  return Boolean(process.env.DB_SECRET_ARN || process.env.DB_HOST);
}

export async function connectHandler(
  event: APIGatewayProxyWebsocketEventV2
): Promise<APIGatewayProxyResultV2> {
  const connectionId = event.requestContext.connectionId;
  if (hasDatabaseConfig()) {
    const pool = await getPool();
    await pool.query(
      'INSERT INTO ws_connections (connection_id) VALUES ($1) ON CONFLICT (connection_id) DO NOTHING',
      [connectionId]
    );
  } else {
    memoryConnections.add(connectionId);
  }
  return { statusCode: 200, body: 'Connected' };
}

export async function disconnectHandler(
  event: APIGatewayProxyWebsocketEventV2
): Promise<APIGatewayProxyResultV2> {
  const connectionId = event.requestContext.connectionId;
  if (hasDatabaseConfig()) {
    const pool = await getPool();
    await pool.query('DELETE FROM ws_connections WHERE connection_id = $1', [connectionId]);
  } else {
    memoryConnections.delete(connectionId);
  }
  return { statusCode: 200, body: 'Disconnected' };
}

export async function subscribeHandler(
  event: APIGatewayProxyWebsocketEventV2
): Promise<APIGatewayProxyResultV2> {
  return {
    statusCode: 200,
    body: JSON.stringify({
      subscribed: true,
      connectionId: event.requestContext.connectionId,
    }),
  };
}

/**
 * Pushes a real-time GraphQL subscription event to all active WebSocket connections.
 */
export async function broadcastTaskEvent(payload: Record<string, unknown>): Promise<void> {
  const endpoint = process.env.WEBSOCKET_ENDPOINT;
  if (!endpoint) {
    return;
  }

  let connectionIds: string[] = [];
  if (hasDatabaseConfig()) {
    const pool = await getPool();
    const { rows } = await pool.query<{ connection_id: string }>(
      'SELECT connection_id FROM ws_connections'
    );
    connectionIds = rows.map((r) => r.connection_id);
  } else {
    connectionIds = [...memoryConnections];
  }

  if (connectionIds.length === 0) {
    return;
  }

  const apiGw = new ApiGatewayManagementApiClient({ endpoint });
  const data = Buffer.from(JSON.stringify(payload));

  await Promise.allSettled(
    connectionIds.map(async (connection_id) => {
      try {
        await apiGw.send(
          new PostToConnectionCommand({
            ConnectionId: connection_id,
            Data: data,
          })
        );
      } catch (err: unknown) {
        const statusCode = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata
          ?.httpStatusCode;
        if (statusCode === 410) {
          if (hasDatabaseConfig()) {
            const pool = await getPool();
            await pool.query('DELETE FROM ws_connections WHERE connection_id = $1', [connection_id]);
          } else {
            memoryConnections.delete(connection_id);
          }
        }
      }
    })
  );
}
