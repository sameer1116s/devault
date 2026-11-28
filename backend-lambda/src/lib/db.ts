import { Pool } from 'pg';
import { getDbCredentials } from './secrets';

let pool: Pool | null = null;
let schemaInitialized = false;

/**
 * Returns a singleton PostgreSQL connection pool configured from Secrets Manager,
 * ensuring the DevVault tables exist in RDS.
 */
export async function getPool(): Promise<Pool> {
  if (!pool) {
    const creds = await getDbCredentials();
    pool = new Pool({
      host: creds.host,
      port: creds.port,
      database: creds.dbname,
      user: creds.username,
      password: creds.password,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      ssl: process.env.DB_SECRET_ARN ? { rejectUnauthorized: false } : false,
    });
  }

  if (!schemaInitialized) {
    await pool.query(`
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
    schemaInitialized = true;
  }

  return pool;
}
