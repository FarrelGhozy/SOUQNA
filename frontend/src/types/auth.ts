export type UserRole = 'buyer' | 'merchant' | 'admin';

export interface MockUser {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  hasStore: boolean;
  store_id?: string;
  phone?: string;
  default_location?: string;
  avatar_url?: string;
}

export type UserSession = MockUser;

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
}
