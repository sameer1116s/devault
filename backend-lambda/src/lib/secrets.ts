import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

export interface DbCredentials {
  host: string;
  port: number;
  dbname: string;
  username: string;
  password: string;
  internalApiKey?: string;
}

const client = new SecretsManagerClient({});
let cachedSecret: DbCredentials | null = null;

/**
 * Retrieves and caches database & internal API credentials from AWS Secrets Manager.
 */
export async function getDbCredentials(): Promise<DbCredentials> {
  if (cachedSecret) {
    return cachedSecret;
  }

  const secretArn = process.env.DB_SECRET_ARN;
  if (!secretArn) {
    // Local development fallback
    cachedSecret = {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 5432),
      dbname: process.env.DB_NAME || 'appdb',
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      internalApiKey: process.env.INTERNAL_API_KEY || 'local-dev-key',
    };
    return cachedSecret;
  }

  const response = await client.send(new GetSecretValueCommand({ SecretId: secretArn }));
  if (!response.SecretString) {
    throw new Error(`Secret ${secretArn} has no SecretString payload`);
  }

  cachedSecret = JSON.parse(response.SecretString) as DbCredentials;
  return cachedSecret;
}

export function resetSecretCache(): void {
  cachedSecret = null;
}
