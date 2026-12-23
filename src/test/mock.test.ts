import { beforeEach, describe, expect, it } from 'vitest';
import { api, ApiError } from '../lib/api';
import { resetDemo } from '../mock/server';

type ItemList = { total: number; items: { id: string; title: string }[] };
const login = (email: string, password = 'LostFound!2026') => api('/api/auth/login', { method: 'POST', body: { email, password } });
const findKeys = async () => (await api<ItemList>('/api/items?q=teal')).items[0]!.id;

describe('in-browser demo backend', () => {
  beforeEach(() => { localStorage.clear(); resetDemo(); });

  it('never exposes answers or hashes in public responses', async () => {
    const list = await api<ItemList>('/api/items');
    const detail = await api(`/api/items/${list.items[0]!.id}`);
    const json = JSON.stringify([list, detail]);
    expect(json).not.toMatch(/answerHashes|answerSalt|yellow star/);
    expect((detail as { viewer: { originalUrl?: string } }).viewer.originalUrl).toBeUndefined();
  });

  it('locks after three wrong answers and accepts a normalised correct answer', async () => {
    await login('areeba@cuiatd.edu.pk');
    const id = await findKeys();
    const codes: string[] = [];
    for (const g of ['blue', 'moon', 'heart', 'yellow star']) {
      try { await api(`/api/items/${id}/verify`, { method: 'POST', body: { answer: g } }); codes.push('OK'); } catch (e) { codes.push((e as ApiError).code); }
    }
    expect(codes).toEqual(['WRONG_ANSWER', 'WRONG_ANSWER', 'LOCKED', 'LOCKED']);
    await login('ayesha@cuiatd.edu.pk');
    const r = await api<{ verified: boolean; originalUrl: string }>(`/api/items/${id}/verify`, { method: 'POST', body: { answer: '  The Yellow-Star! ' } });
    expect(r.verified).toBe(true);
    expect(r.originalUrl).toMatch(/keys\.jpg$/);
  });

  it('requires both confirmations and awards points once', async () => {
    await login('ayesha@cuiatd.edu.pk');
    const id = await findKeys();
    await api(`/api/items/${id}/verify`, { method: 'POST', body: { answer: 'star' } });
    expect(await api(`/api/items/${id}/handover/confirm`, { method: 'POST' })).toEqual({ returned: false });
    await expect(api(`/api/items/${id}/handover/confirm`, { method: 'POST' })).rejects.toMatchObject({ code: 'ALREADY_CONFIRMED' });
    await login('hamza@cuiatd.edu.pk');
    const before = (await api<{ user: { points: number } }>('/api/me')).user.points;
    const done = await api<{ returned: boolean; points: number }>(`/api/items/${id}/handover/confirm`, { method: 'POST' });
    expect(done).toMatchObject({ returned: true, points: 25 });
    expect((await api<{ user: { points: number } }>('/api/me')).user.points).toBe(before + 25);
  });

  it('keeps chats private to the two participants', async () => {
    await login('zarak@cuiatd.edu.pk');
    const { conversations } = await api<{ conversations: { id: string }[] }>('/api/conversations');
    await login('areeba@cuiatd.edu.pk');
    await expect(api(`/api/conversations/${conversations[0]!.id}`)).rejects.toMatchObject({ status: 404 });
  });
});
