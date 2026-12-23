/**
 * Phase 4, spec 6.1 `lib/auth/session.ts:24`: the local `createSession` wrapper creates the session
 * through `adapter.session.create` with the db as executor. The wrapper stays (allow-listed).
 * Phase 4, spec 6.2 cookie rows: set/read/clear go through the adapter cookie calls.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const cookieJar = vi.hoisted(() => ({
  set: vi.fn(),
  get: vi.fn(),
  delete: vi.fn(),
}));
const adapterMock = vi.hoisted(() => ({
  session: { create: vi.fn() },
  readSessionCookie: vi.fn(),
  setSessionCookie: vi.fn(),
  clearSessionCookie: vi.fn(),
}));
const authMock = vi.hoisted(() => ({
  createSession: vi.fn(),
  getSession: vi.fn(),
  SESSION_COOKIE_NAME: 'session_token',
}));

vi.mock('next/headers', () => ({ cookies: vi.fn(async () => cookieJar) }));
vi.mock('@/lib/env', () => ({ env: { NODE_ENV: 'test' } }));
vi.mock('@/lib/observability/context', () => ({ setRequestContextUserId: vi.fn() }));
vi.mock('@reading-advantage/db', () => ({ db: { marker: 'db' } }));
vi.mock('@reading-advantage/auth', () => authMock);
vi.mock('@reading-advantage/auth/account-adapter', () => ({ createAccountAdapter: () => adapterMock }));

import { createSession, deleteSessionCookie, getSessionToken, setSessionCookie } from './session';

describe('6.1 session.ts:24 createSession creates the session through adapter.session.create', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adapterMock.session.create.mockReset();
  });

  it('calls adapter.session.create with the user id and the db as executor, never the shared createSession', async () => {
    const token = 'a'.repeat(64);
    adapterMock.session.create.mockResolvedValue({
      id: 'ses-1', token, expiresAt: '2026-12-30T00:00:00.000Z', authStrength: 'full',
      cookie: { name: 'session_token', value: token, path: '/', httpOnly: true, secure: false, sameSite: 'lax', maxAge: 604800 },
    });
    authMock.createSession.mockResolvedValue({ token: 'legacy', expiresAt: new Date() });

    const result = await createSession('user-1');

    expect(adapterMock.session.create).toHaveBeenCalledTimes(1);
    expect(adapterMock.session.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1', executor: { marker: 'db' } }));
    expect(authMock.createSession).not.toHaveBeenCalled();
    expect(result.token).toBe(token);
  });
});

describe('6.2 session.ts cookie rows use adapter cookie calls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('setSessionCookie (line 33) sets the cookie via adapter.setSessionCookie', async () => {
    adapterMock.setSessionCookie.mockResolvedValue({
      cookie: { name: 'session_token', value: 'tok', path: '/', httpOnly: true, secure: false, sameSite: 'lax', maxAge: 604800 },
    });
    await setSessionCookie('tok');
    expect(adapterMock.setSessionCookie).toHaveBeenCalled();
    // Existing contract: the cookie is still written.
    expect(cookieJar.set).toHaveBeenCalled();
  });

  it('getSessionToken (line 47) reads the cookie via adapter.readSessionCookie', async () => {
    cookieJar.get.mockReturnValue({ value: 'tok-read' });
    adapterMock.readSessionCookie.mockResolvedValue({ name: 'session_token', value: 'tok-read' });
    const value = await getSessionToken();
    expect(adapterMock.readSessionCookie).toHaveBeenCalled();
    expect(value).toBe('tok-read');
  });

  it('deleteSessionCookie (line 55) clears the cookie via adapter.clearSessionCookie', async () => {
    adapterMock.clearSessionCookie.mockResolvedValue({
      cookie: { name: 'session_token', value: '', path: '/', httpOnly: true, secure: false, sameSite: 'lax', maxAge: 0 },
    });
    await deleteSessionCookie();
    expect(adapterMock.clearSessionCookie).toHaveBeenCalled();
    // Existing contract: the cookie is still deleted/cleared.
    expect(cookieJar.delete.mock.calls.length + cookieJar.set.mock.calls.length).toBeGreaterThan(0);
  });
});
