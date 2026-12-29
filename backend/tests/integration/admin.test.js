import { describe, expect, it } from 'vitest';
import { api, createUser } from '../helpers.js';
import KnowledgeItem from '../../src/models/KnowledgeItem.js';
import { syncKnowledgeBase } from '../../src/services/knowledge.service.js';

describe('admin API', () => {
  it('is restricted to administrators', async () => {
    const { auth } = await createUser();
    expect((await api().get('/api/admin/analytics').set(auth)).status).toBe(403);
  });

  it('returns analytics and manages users safely', async () => {
    const admin = await createUser({ role: 'admin' });
    const member = await createUser();

    const analytics = await api().get('/api/admin/analytics').set(admin.auth);
    expect(analytics.body.analytics).toMatchObject({ totalUsers: 2, totalAdmins: 1 });

    expect((await api().patch(`/api/admin/users/${admin.user._id}/role`).set(admin.auth).send({ role: 'user' })).status).toBe(400);
    expect((await api().delete(`/api/admin/users/${admin.user._id}`).set(admin.auth)).status).toBe(400);

    const promote = await api().patch(`/api/admin/users/${member.user._id}/role`).set(admin.auth).send({ role: 'admin' });
    expect(promote.body.user.role).toBe('admin');
    // Role change invalidates the member's existing token
    expect((await api().get('/api/auth/profile').set(member.auth)).status).toBe(401);

    expect((await api().delete(`/api/admin/users/${member.user._id}`).set(admin.auth)).status).toBe(200);
  });
});

describe('knowledge API', () => {
  it('syncs the knowledge base idempotently and supports search', async () => {
    await syncKnowledgeBase();
    await syncKnowledgeBase();
    const count = await KnowledgeItem.countDocuments();
    expect(count).toBeGreaterThan(0);

    const all = await api().get('/api/knowledge');
    expect(all.body.count).toBe(count);

    const search = await api().get('/api/knowledge?search=injection');
    expect(search.body.count).toBeGreaterThan(0);

    expect((await api().get('/api/knowledge/sql-injection')).status).toBe(200);
    expect((await api().get('/api/knowledge/does-not-exist')).status).toBe(404);
  });
});

describe('platform', () => {
  it('reports health and returns JSON 404s', async () => {
    expect((await api().get('/api/health')).status).toBe(200);
    const missing = await api().get('/api/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.success).toBe(false);
  });
});

describe('query validation', () => {
  it('treats empty query parameters as absent', async () => {
    await syncKnowledgeBase();
    const res = await api().get('/api/knowledge?category=&search=');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThan(0);
  });
});
