import { describe, expect, it } from 'vitest';
import { api, createUser } from '../helpers.js';

const newSite = (overrides = {}) => ({ websiteName: 'My Site', websiteURL: 'mysite.dev', ...overrides });

describe('websites API', () => {
  it('creates, lists, updates and deletes a website', async () => {
    const { auth } = await createUser();

    const created = await api().post('/api/websites').set(auth).send(newSite());
    expect(created.status).toBe(201);
    expect(created.body.website).toMatchObject({ websiteURL: 'https://mysite.dev', scanInterval: 'daily' });
    const id = created.body.website._id;

    const list = await api().get('/api/websites?search=my').set(auth);
    expect(list.body).toMatchObject({ total: 1, page: 1, pages: 1 });

    const updated = await api().patch(`/api/websites/${id}`).set(auth).send({ scanInterval: 'weekly' });
    expect(updated.body.website.scanInterval).toBe('weekly');

    expect((await api().delete(`/api/websites/${id}`).set(auth)).status).toBe(200);
    expect((await api().get(`/api/websites/${id}`).set(auth)).status).toBe(404);
  });

  it('rejects duplicates and invalid input', async () => {
    const { auth } = await createUser();
    await api().post('/api/websites').set(auth).send(newSite());
    expect((await api().post('/api/websites').set(auth).send(newSite())).status).toBe(409);
    expect((await api().post('/api/websites').set(auth).send(newSite({ websiteURL: 'not a url' }))).status).toBe(400);
    expect((await api().post('/api/websites').set(auth).send(newSite({ scanInterval: 'yearly' }))).status).toBe(400);
  });

  it("prevents access to another user's website (IDOR)", async () => {
    const owner = await createUser();
    const other = await createUser();
    const { body } = await api().post('/api/websites').set(owner.auth).send(newSite());
    const id = body.website._id;

    expect((await api().get(`/api/websites/${id}`).set(other.auth)).status).toBe(404);
    expect((await api().patch(`/api/websites/${id}`).set(other.auth).send({ websiteName: 'x' })).status).toBe(404);
    expect((await api().delete(`/api/websites/${id}`).set(other.auth)).status).toBe(404);
    expect((await api().get(`/api/reports/${id}/pdf`).set(other.auth)).status).toBe(404);
    expect((await api().get(`/api/scans/latest/${id}`).set(other.auth)).status).toBe(404);
  });

  it('serves a public SVG badge', async () => {
    const { auth } = await createUser();
    const { body } = await api().post('/api/websites').set(auth).send(newSite());
    const res = await api().get(`/api/websites/${body.website._id}/badge.svg`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/svg+xml');
  });
});
