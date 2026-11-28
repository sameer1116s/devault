import { createServer } from 'node:http';
import { createYoga } from 'graphql-yoga';
import { getInternalApiKey, getPool } from './db.js';
import { buildSchema, type GraphQLContext } from './schema.js';

const PORT = Number(process.env.PORT || 4000);

async function main() {
  const pool = await getPool();

  const yoga = createYoga<GraphQLContext>({
    schema: buildSchema(),
    graphqlEndpoint: '/graphql',
    context: async ({ request }) => ({
      pool,
      authHeader: request.headers.get('authorization') || undefined,
    }),
  });

  const server = createServer(async (req, res) => {
    if (req.url === '/health') {
      try {
        await pool.query('SELECT 1');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', db: 'connected' }));
      } catch (err) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'unhealthy', error: String(err) }));
      }
      return;
    }

    const expectedKey = getInternalApiKey();
    if (expectedKey && req.headers['x-internal-api-key'] !== expectedKey) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized internal request' }));
      return;
    }

    return yoga(req, res);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Private DevVault GraphQL server listening on port ${PORT}`);
  });

  const shutdown = async () => {
    console.log('Shutting down GraphQL server...');
    server.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
