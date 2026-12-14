import { beforeEach, describe, expect, it } from 'bun:test';
import { currentSession, loginAs, loginWithEmail, logout } from '../mocks/adapter/mock-auth.js';
import { authService } from '../services/auth.service.js';

describe('Profile & Dynamic Avatar Management', () => {
  beforeEach(() => {
    logout();
  });

  it('loads preset avatar_url for default accounts', async () => {
    loginAs('buyer');
    const u = await authService.getMe();
    expect(u).not.toBeNull();
    expect(u?.avatar_url).toBe('/images/avatars/avatar-student-m1.svg');
  });

  it('updates avatar_url successfully and persists in profile overrides', async () => {
    loginAs('buyer');
    const updated = await authService.updateMe({
      avatar_url: '/images/avatars/avatar-student-f2.svg',
    });
    expect(updated.avatar_url).toBe('/images/avatars/avatar-student-f2.svg');

    const current = currentSession();
    expect(current?.avatar_url).toBe('/images/avatars/avatar-student-f2.svg');
  });

  it('allows clearing avatar_url to revert to default initials fallback', async () => {
    loginAs('merchant');
    const u = await authService.getMe();
    expect(u?.avatar_url).toBe('/images/avatars/avatar-student-f1.svg');

    const updated = await authService.updateMe({ avatar_url: '' });
    expect(updated.avatar_url).toBe('');

    const session = currentSession();
    expect(session?.avatar_url).toBe('');
  });

  it('assigns default civitas avatar for newly registered email users', () => {
    const newUser = loginWithEmail('mhs.baru@unida.gontor.ac.id');
    expect(newUser.avatar_url).toBe('/images/avatars/avatar-student-m1.svg');
  });
});
