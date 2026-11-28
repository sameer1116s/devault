import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  executeGraphQL,
  subscribeToVaultUpdates,
  type User,
  type VaultCategory,
  type VaultItem,
} from './graphql/client';
import {
  CREATE_VAULT_ITEM_MUTATION,
  DELETE_VAULT_ITEM_MUTATION,
  LOGIN_MUTATION,
  LOGOUT_MUTATION,
  ME_QUERY,
  REGISTER_MUTATION,
  TOGGLE_PIN_MUTATION,
  VAULT_ITEMS_QUERY,
} from './graphql/operations';

const TOKEN_KEY = 'devvault_aws_token';
const CATEGORIES: Array<'ALL' | VaultCategory> = ['ALL', 'SNIPPET', 'RUNBOOK', 'INCIDENT', 'NOTE'];

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [items, setItems] = useState<VaultItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | VaultCategory>('ALL');
  const [search, setSearch] = useState('');
  const [dashError, setDashError] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<VaultCategory>('SNIPPET');
  const [newTags, setNewTags] = useState('');
  const [newContent, setNewContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setItems([]);
  }, []);

  useEffect(() => {
    if (!token) return;
    executeGraphQL<{ me: User }>(ME_QUERY, {}, token)
      .then((res) => setUser(res.me))
      .catch(() => clearSession());
  }, [token, clearSession]);

  const loadItems = useCallback(async () => {
    if (!token) return;
    try {
      setDashError(null);
      const res = await executeGraphQL<{ vaultItems: VaultItem[] }>(
        VAULT_ITEMS_QUERY,
        {
          category: categoryFilter === 'ALL' ? null : categoryFilter,
          search: search.trim() || null,
        },
        token
      );
      setItems(res.vaultItems);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to load vault items');
    }
  }, [token, categoryFilter, search]);

  useEffect(() => {
    if (!user) return;
    void loadItems();
    const unsubscribe = subscribeToVaultUpdates(() => {
      void loadItems();
    });
    return unsubscribe;
  }, [user, loadItems]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const res = await executeGraphQL<{ login: { token: string; user: User } }>(
          LOGIN_MUTATION,
          { email, password }
        );
        localStorage.setItem(TOKEN_KEY, res.login.token);
        setToken(res.login.token);
        setUser(res.login.user);
      } else {
        const res = await executeGraphQL<{ register: { token: string; user: User } }>(
          REGISTER_MUTATION,
          { name, email, password }
        );
        localStorage.setItem(TOKEN_KEY, res.register.token);
        setToken(res.register.token);
        setUser(res.register.user);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await executeGraphQL<{ logout: boolean }>(LOGOUT_MUTATION, {}, token);
      } catch {
        // Clear session even if token already expired
      }
    }
    clearSession();
  };

  const handleCreateItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      setDashError(null);
      await executeGraphQL<{ createVaultItem: VaultItem }>(
        CREATE_VAULT_ITEM_MUTATION,
        {
          title: newTitle,
          category: newCategory,
          content: newContent,
          tags: newTags,
        },
        token
      );
      setNewTitle('');
      setNewTags('');
      setNewContent('');
      await loadItems();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to save item');
    }
  };

  const handleCopy = async (item: VaultItem) => {
    await navigator.clipboard.writeText(item.content);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (!token || !user) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <div className="brand">
            <h1>DevVault</h1>
            <span className="badge">AWS GraphQL</span>
          </div>
          <p className="subtitle">Personal vault for CLI snippets, runbooks &amp; incident notes</p>

          <div className="tabs">
            <button
              type="button"
              className={`tab ${authMode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={`tab ${authMode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
            >
              Register
            </button>
          </div>

          {authError && <div className="error-box">{authError}</div>}

          <form onSubmit={handleAuthSubmit}>
            {authMode === 'register' && (
              <div className="field">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="Kerthik"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>

            <button className="primary" type="submit" disabled={authLoading}>
              {authLoading
                ? 'Please wait...'
                : authMode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <div>
          <h1 style={{ margin: 0 }}>DevVault</h1>
          <span style={{ color: '#94a3b8', fontSize: '0.88rem' }}>
            AWS Serverless GraphQL + ECS Fargate + RDS PostgreSQL
          </span>
        </div>

        <div className="user-bar">
          <div className="user-meta">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <button type="button" className="logout" onClick={() => void handleLogout()}>
            Logout
          </button>
        </div>
      </header>

      {dashError && <div className="error-box">{dashError}</div>}

      <div className="grid">
        <section className="panel">
          <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Add Vault Entry</h2>
          <form onSubmit={handleCreateItem}>
            <div className="field">
              <label htmlFor="title">Title</label>
              <input
                id="title"
                type="text"
                placeholder="e.g. Rollback ECS Service"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="category">Category</label>
              <select
                id="category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as VaultCategory)}
              >
                <option value="SNIPPET">Snippet</option>
                <option value="RUNBOOK">Runbook</option>
                <option value="INCIDENT">Incident</option>
                <option value="NOTE">Note</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="tags">Tags (comma-separated)</label>
              <input
                id="tags"
                type="text"
                placeholder="aws, ecs, prod"
                value={newTags}
                onChange={(e) => setNewTags(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="content">Content / Command</label>
              <textarea
                id="content"
                placeholder="Paste command, runbook steps, or note..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                required
              />
            </div>

            <button className="primary" type="submit">
              Save to Vault
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="controls">
            <input
              type="text"
              placeholder="Search title, content, or tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`pill ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {items.length === 0 ? (
            <p style={{ color: '#94a3b8' }}>No entries match your filter.</p>
          ) : (
            <div className="items-list">
              {items.map((item) => (
                <article key={item.id} className="item-card">
                  <div className="item-head">
                    <span className="item-title">
                      {item.pinned ? '📌 ' : ''}
                      {item.title}
                    </span>
                    <span className="badge">{item.category}</span>
                  </div>

                  <pre className="item-content">{item.content}</pre>

                  <div className="item-foot">
                    <span className="tags">{item.tags ? `#${item.tags.split(',').join(' #')}` : ''}</span>
                    <div className="actions">
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => void handleCopy(item)}
                      >
                        {copiedId === item.id ? 'Copied!' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() =>
                          void executeGraphQL(
                            TOGGLE_PIN_MUTATION,
                            { id: item.id, pinned: !item.pinned },
                            token
                          ).then(loadItems)
                        }
                      >
                        {item.pinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        className="btn-sm danger"
                        onClick={() =>
                          void executeGraphQL(
                            DELETE_VAULT_ITEM_MUTATION,
                            { id: item.id },
                            token
                          ).then(loadItems)
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
