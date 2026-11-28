import { createSchema } from 'graphql-yoga';
import type { Pool } from 'pg';
import { authenticateRequest, hashPassword, signJwt, verifyPassword } from './auth.js';

export type VaultCategory = 'SNIPPET' | 'RUNBOOK' | 'INCIDENT' | 'NOTE';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
}

export interface VaultItemRecord {
  id: string;
  title: string;
  category: VaultCategory;
  content: string;
  tags: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GraphQLContext {
  pool: Pool;
  authHeader?: string;
}

export const typeDefs = /* GraphQL */ `
  enum VaultCategory {
    SNIPPET
    RUNBOOK
    INCIDENT
    NOTE
  }

  type User {
    id: ID!
    name: String!
    email: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type VaultItem {
    id: ID!
    title: String!
    category: VaultCategory!
    content: String!
    tags: String!
    pinned: Boolean!
    createdAt: String!
    updatedAt: String!
  }

  type Query {
    health: String!
    me: User!
    vaultItems(category: VaultCategory, search: String): [VaultItem!]!
  }

  type Mutation {
    register(name: String!, email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    logout: Boolean!
    createVaultItem(
      title: String!
      category: VaultCategory!
      content: String!
      tags: String
    ): VaultItem!
    togglePinVaultItem(id: ID!, pinned: Boolean!): VaultItem
    deleteVaultItem(id: ID!): Boolean!
  }
`;

export function buildSchema() {
  return createSchema<GraphQLContext>({
    typeDefs,
    resolvers: {
      Query: {
        health: () => 'ok',
        me: async (_parent, _args, ctx) => {
          const authUser = await authenticateRequest(ctx.authHeader, ctx.pool);
          return { id: authUser.sub, name: authUser.name, email: authUser.email };
        },
        vaultItems: async (
          _parent,
          args: { category?: VaultCategory; search?: string },
          ctx
        ) => {
          const authUser = await authenticateRequest(ctx.authHeader, ctx.pool);
          const res = await ctx.pool.query<VaultItemRecord>(
            `SELECT id::text, title, category, content, tags, pinned,
                    created_at::text AS "createdAt", updated_at::text AS "updatedAt"
             FROM vault_items
             WHERE user_id = $1
             ORDER BY pinned DESC, updated_at DESC`,
            [authUser.sub]
          );

          let items = res.rows;
          if (args.category) {
            items = items.filter((item) => item.category === args.category);
          }
          if (args.search?.trim()) {
            const q = args.search.trim().toLowerCase();
            items = items.filter(
              (item) =>
                item.title.toLowerCase().includes(q) ||
                item.content.toLowerCase().includes(q) ||
                item.tags.toLowerCase().includes(q)
            );
          }
          return items;
        },
      },
      Mutation: {
        register: async (
          _parent,
          args: { name: string; email: string; password: string },
          ctx
        ) => {
          const name = args.name.trim();
          const email = args.email.trim().toLowerCase();
          if (!name || !email || args.password.length < 6) {
            throw new Error('Name, valid email, and password (min 6 chars) are required');
          }

          const existing = await ctx.pool.query('SELECT id FROM users WHERE email = $1', [email]);
          if ((existing.rowCount ?? 0) > 0) {
            throw new Error('An account with this email already exists');
          }

          const passwordHash = hashPassword(args.password);
          const created = await ctx.pool.query<{ id: string; name: string; email: string }>(
            'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id::text, name, email',
            [name, email, passwordHash]
          );
          const user = created.rows[0];

          await ctx.pool.query(
            'INSERT INTO vault_items (user_id, title, category, content, tags, pinned) VALUES ($1, $2, $3, $4, $5, $6)',
            [
              user.id,
              'Welcome to DevVault',
              'NOTE',
              'Store deployment runbooks, incident notes, and CLI snippets here.',
              'getting-started,aws',
              true,
            ]
          );

          const token = signJwt(user);
          return { token, user };
        },
        login: async (_parent, args: { email: string; password: string }, ctx) => {
          const email = args.email.trim().toLowerCase();
          const res = await ctx.pool.query<{
            id: string;
            name: string;
            email: string;
            password_hash: string;
          }>('SELECT id::text, name, email, password_hash FROM users WHERE email = $1', [email]);

          const user = res.rows[0];
          if (!user || !verifyPassword(args.password, user.password_hash)) {
            throw new Error('Invalid email or password');
          }

          const token = signJwt({ id: user.id, email: user.email, name: user.name });
          return { token, user: { id: user.id, name: user.name, email: user.email } };
        },
        logout: async (_parent, _args, ctx) => {
          const authUser = await authenticateRequest(ctx.authHeader, ctx.pool);
          await ctx.pool.query(
            'INSERT INTO revoked_tokens (token_id) VALUES ($1) ON CONFLICT (token_id) DO NOTHING',
            [authUser.jti]
          );
          return true;
        },
        createVaultItem: async (
          _parent,
          args: { title: string; category: VaultCategory; content: string; tags?: string },
          ctx
        ) => {
          const authUser = await authenticateRequest(ctx.authHeader, ctx.pool);
          const res = await ctx.pool.query<VaultItemRecord>(
            `INSERT INTO vault_items (user_id, title, category, content, tags)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id::text, title, category, content, tags, pinned,
                       created_at::text AS "createdAt", updated_at::text AS "updatedAt"`,
            [
              authUser.sub,
              args.title.trim(),
              args.category,
              args.content.trim(),
              (args.tags || '').trim(),
            ]
          );
          return res.rows[0];
        },
        togglePinVaultItem: async (
          _parent,
          args: { id: string; pinned: boolean },
          ctx
        ) => {
          const authUser = await authenticateRequest(ctx.authHeader, ctx.pool);
          const res = await ctx.pool.query<VaultItemRecord>(
            `UPDATE vault_items
             SET pinned = $3, updated_at = NOW()
             WHERE id = $1 AND user_id = $2
             RETURNING id::text, title, category, content, tags, pinned,
                       created_at::text AS "createdAt", updated_at::text AS "updatedAt"`,
            [args.id, authUser.sub, args.pinned]
          );
          return res.rows[0] || null;
        },
        deleteVaultItem: async (_parent, args: { id: string }, ctx) => {
          const authUser = await authenticateRequest(ctx.authHeader, ctx.pool);
          const res = await ctx.pool.query(
            'DELETE FROM vault_items WHERE id = $1 AND user_id = $2',
            [args.id, authUser.sub]
          );
          return (res.rowCount ?? 0) > 0;
        },
      },
    },
  });
}
