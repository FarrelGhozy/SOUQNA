import type { MockUser } from '../../types/index.js';
import { delay } from '../../utils/format.js';
import {
  currentSession,
  loginWithEmail,
  mockForgotPassword,
  mockResetPassword,
  register as registerUser,
  updateProfile,
} from './mock-auth.js';

export const authMock = {
  async login(email: string, password = 'password123'): Promise<MockUser> {
    return loginWithEmail(email, password);
  },

  async register(name: string, email: string, password = 'password123'): Promise<MockUser> {
    return registerUser(name, email, password);
  },

  async loginWithGoogle(): Promise<MockUser> {
    await delay(40);
    return loginWithEmail('google.civitas@kampus.ac.id', 'password123');
  },

  async forgotPassword(
    email: string
  ): Promise<{ ok: boolean; message: string; debug_token?: string }> {
    await delay(40);
    return mockForgotPassword(email);
  },

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    await delay(40);
    return mockResetPassword(token, newPassword);
  },

  async getMe(): Promise<MockUser | null> {
    await delay(30);
    return currentSession();
  },

  async updateMe(patch: {
    full_name?: string;
    phone?: string;
    default_location?: string;
    avatar_url?: string;
  }): Promise<MockUser> {
    await delay(40);
    return updateProfile(patch);
  },
};
