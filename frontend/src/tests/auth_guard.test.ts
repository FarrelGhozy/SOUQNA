import { describe, expect, it } from 'bun:test';
import { adminService } from '../services/admin.service.js';
import { loginAs, logout } from '../mocks/adapter/mock-auth.js';

describe('Admin User Deletion & Anonymization Rules', () => {
  it('rejects deletion when unauthenticated', async () => {
    logout();
    await expect(adminService.deleteAdminUser('user-buyer-1')).rejects.toThrow('Hanya admin');
  });

  it('rejects deletion when called by non-admin role', async () => {
    loginAs('buyer');
    await expect(adminService.deleteAdminUser('user-merchant-1')).rejects.toThrow('Hanya admin');
  });

  it('rejects deletion of admin accounts', async () => {
    loginAs('admin');
    await expect(adminService.deleteAdminUser('user-admin-1')).rejects.toThrow(
      'Akun admin tidak dapat dihapus'
    );
  });

  it('rejects deletion if user has active running orders', async () => {
    loginAs('admin');
    await expect(adminService.deleteAdminUser('user-buyer-1')).rejects.toThrow('pesanan COD aktif');
  });
});
