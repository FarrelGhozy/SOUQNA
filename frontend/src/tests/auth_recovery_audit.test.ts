import { describe, expect, it, beforeEach } from 'bun:test';
import { authService } from '../services/auth.service.js';
import {
  currentSession,
  loginAs,
  loginWithEmail,
  logout,
  register,
  storage,
} from '../mocks/adapter/mock-auth.js';

describe('Audit Auth, Password Verification & Recovery Mock/Real Parity', () => {
  beforeEach(() => {
    logout();
  });

  it('L1: loginWithEmail menolak kata sandi salah dan berhasil dengan kata sandi yang cocok', () => {
    // 1. Password salah ditolak
    expect(() => loginWithEmail('budi@kampus.ac.id', 'passwordsalah')).toThrow(
      'Email atau kata sandi tidak cocok.'
    );

    // 2. Password benar berhasil
    const u = loginWithEmail('budi@kampus.ac.id', 'password123');
    expect(u.email).toBe('budi@kampus.ac.id');
    expect(currentSession()?.id).toBe(u.id);
  });

  it('L2: register menolak kata sandi terlalu pendek (<6 karakter)', () => {
    expect(() =>
      register('Mahasiswa Baru', 'baru1@kampus.ac.id', '123')
    ).toThrow('Kata sandi minimal 6 karakter.');
  });

  it('L2: register menolak pendaftaran email duplikat sama seperti backend 409', () => {
    // Budi sudah terdaftar di preset mock
    expect(() =>
      register('Budi Palsu', 'budi@kampus.ac.id', 'password123')
    ).toThrow('Email sudah terdaftar dalam sistem.');

    // Casing berbeda tetap ditolak (L8 normalisasi lower-case)
    expect(() =>
      register('Budi Casing', 'BUDI@KAMPUS.AC.ID', 'password123')
    ).toThrow('Email sudah terdaftar dalam sistem.');
  });

  it('L2: pendaftaran pengguna baru berhasil menyimpan kata sandi dan dapat digunakan untuk login', () => {
    const testEmail = `civitas.${Date.now()}@kampus.ac.id`;
    const newUser = register('Civitas Anyar', testEmail, 'rahasia123');
    expect(newUser.full_name).toBe('Civitas Anyar');
    expect(newUser.email).toBe(testEmail.toLowerCase());

    logout();
    expect(currentSession()).toBeNull();

    // Login dengan password salah -> gagal
    expect(() => loginWithEmail(testEmail, 'passwordsalah')).toThrow(
      'Email atau kata sandi tidak cocok.'
    );

    // Login dengan password benar -> sukses
    const logged = loginWithEmail(testEmail, 'rahasia123');
    expect(logged.id).toBe(newUser.id);
  });

  it('L4-L5: alur pemulihan kata sandi mock (forgot & reset password)', async () => {
    const reqGeneric = await authService.forgotPassword('siapaaja@kampus.ac.id');
    expect(reqGeneric.ok).toBe(true);

    const reqValid = await authService.forgotPassword('budi@kampus.ac.id');
    expect(reqValid.ok).toBe(true);
    expect(reqValid.debug_token).toBeDefined();

    await expect(authService.resetPassword('token-ngawur', 'newpassword123')).rejects.toThrow();

    const resetRes = await authService.resetPassword(reqValid.debug_token!, 'newpassword123');
    expect(resetRes.ok).toBe(true);

    const userLoggedIn = loginWithEmail('budi@kampus.ac.id', 'newpassword123');
    expect(userLoggedIn.email).toBe('budi@kampus.ac.id');

    // Pulihkan password preset agar test file lain di suite tidak terdampak
    const restoreReq = await authService.forgotPassword('budi@kampus.ac.id');
    if (restoreReq.debug_token) {
      await authService.resetPassword(restoreReq.debug_token, 'password123');
    }
  });

  it('L9: membersihkan token saat pergantian sesi akun demo (loginAs / loginWithEmail)', () => {
    storage.setItem('souqna:access_token', 'stale-token-123');
    storage.setItem('souqna:refresh_token', 'stale-refresh-456');

    loginAs('buyer');
    expect(storage.getItem('souqna:access_token')).toBeNull();
    expect(storage.getItem('souqna:refresh_token')).toBeNull();
  });
});
