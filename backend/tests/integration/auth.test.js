import { describe, expect, it } from 'vitest';
import { api, createUser } from '../helpers.js';
import User from '../../src/models/User.js';

describe('auth API', () => {
  it('registers a user, always with the "user" role', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'Alice@Test.dev', password: 'Password123', role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ email: 'alice@test.dev', role: 'user' });
    expect(res.body.user.password).toBeUndefined();
  });

  it('rejects weak passwords and duplicate e-mails', async () => {
    const weak = await api().post('/api/auth/register').send({ name: 'Bob', email: 'bob@test.dev', password: 'short' });
    expect(weak.status).toBe(400);
    expect(weak.body.errors[0].field).toBe('body.password');

    await createUser({ email: 'taken@test.dev' });
    const dup = await api().post('/api/auth/register').send({ name: 'Bob', email: 'taken@test.dev', password: 'Password123' });
    expect(dup.status).toBe(409);
  });

  it('logs in and locks the account after repeated failures', async () => {
    await createUser({ email: 'carol@test.dev' });

    const good = await api().post('/api/auth/login').send({ email: 'carol@test.dev', password: 'Password123' });
    expect(good.status).toBe(200);

    for (let i = 0; i < 5; i += 1) {
      const bad = await api().post('/api/auth/login').send({ email: 'carol@test.dev', password: 'wrong-pass1' });
      expect(bad.status).toBe(401);
    }
    const locked = await api().post('/api/auth/login').send({ email: 'carol@test.dev', password: 'Password123' });
    expect(locked.status).toBe(423);
  });

  it('protects the profile endpoint', async () => {
    expect((await api().get('/api/auth/profile')).status).toBe(401);
    expect((await api().get('/api/auth/profile').set('Authorization', 'Bearer nope')).status).toBe(401);

    const { auth } = await createUser();
    const res = await api().get('/api/auth/profile').set(auth);
    expect(res.status).toBe(200);
  });

  it('changes password and invalidates old tokens', async () => {
    const { auth } = await createUser();
    const res = await api()
      .post('/api/auth/change-password')
      .set(auth)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword456' });
    expect(res.status).toBe(200);

    expect((await api().get('/api/auth/profile').set(auth)).status).toBe(401);
    expect((await api().get('/api/auth/profile').set('Authorization', `Bearer ${res.body.token}`)).status).toBe(200);
  });

  it('completes the forgot / reset password flow with a single-use token', async () => {
    await createUser({ email: 'dave@test.dev' });

    const unknown = await api().post('/api/auth/forgot-password').send({ email: 'nobody@test.dev' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.devResetToken).toBeUndefined();

    const forgot = await api().post('/api/auth/forgot-password').send({ email: 'dave@test.dev' });
    const token = forgot.body.devResetToken;
    expect(token).toBeTruthy();

    const reset = await api().post('/api/auth/reset-password').send({ token, newPassword: 'Reset12345' });
    expect(reset.status).toBe(200);

    const reuse = await api().post('/api/auth/reset-password').send({ token, newPassword: 'Another12345' });
    expect(reuse.status).toBe(400);

    const login = await api().post('/api/auth/login').send({ email: 'dave@test.dev', password: 'Reset12345' });
    expect(login.status).toBe(200);
  });

  it('issues hashed API keys that authenticate requests', async () => {
    const { user, auth } = await createUser();
    const gen = await api().post('/api/auth/api-key').set(auth);
    expect(gen.status).toBe(201);
    expect(gen.body.apiKey).toMatch(/^sw_/);

    const stored = await User.findById(user._id).select('+apiKeyHash');
    expect(stored.apiKeyHash).not.toBe(gen.body.apiKey);

    expect((await api().get('/api/auth/profile').set('X-API-Key', gen.body.apiKey)).status).toBe(200);
    await api().delete('/api/auth/api-key').set(auth);
    expect((await api().get('/api/auth/profile').set('X-API-Key', gen.body.apiKey)).status).toBe(401);
  });
});
