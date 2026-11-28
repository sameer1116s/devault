import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { Pool } from 'pg';

export interface DbSecret {
  host: string;
  port: number;
  dbname: string;
  username: string;
  password: string;
  internalApiKey?: string;
}

const smClient = new SecretsManagerClient({});
let pool: Pool | null = null;
let cachedInternalApiKey: string | undefined;

async function loadDbConfig(): Promise<DbSecret> {
  const secretArn = process.env.DB_SECRET_ARN;
  if (!secretArn) {
    return {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 5432),
      dbname: process.env.DB_NAME || 'appdb',
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      internalApiKey: process.env.INTERNAL_API_KEY,
    };
  }

  const res = await smClient.send(new GetSecretValueCommand({ SecretId: secretArn }));
  if (!res.SecretString) {
    throw new Error(`Secret ${secretArn} has no SecretString`);
  }
  return JSON.parse(res.SecretString) as DbSecret;
}

export async function ensureSchema(dbPool: Pool): Promise<void> {
  await dbPool.query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(120) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS vault_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(255) NOT NULL,
      category VARCHAR(32) NOT NULL CHECK (category IN ('SNIPPET', 'RUNBOOK', 'INCIDENT', 'NOTE')),
      content TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '',
      pinned BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS revoked_tokens (
      token_id VARCHAR(128) PRIMARY KEY,
      revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS ws_connections (
      connection_id VARCHAR(128) PRIMARY KEY,
      connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export async function getPool(): Promise<Pool> {
  if (pool) {
    return pool;
  }

  const cfg = await loadDbConfig();
  cachedInternalApiKey = cfg.internalApiKey || process.env.INTERNAL_API_KEY;

  pool = new Pool({
    host: cfg.host,
    port: cfg.port,
    database: cfg.dbname,
    user: cfg.username,
    password: cfg.password,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: process.env.DB_SECRET_ARN ? { rejectUnauthorized: false } : false,
  });

  await ensureSchema(pool);
  return pool;
}

export function getInternalApiKey(): string | undefined {
  return cachedInternalApiKey || process.env.INTERNAL_API_KEY;
}
