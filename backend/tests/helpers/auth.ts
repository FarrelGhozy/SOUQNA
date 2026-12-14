export interface TestApp {
  handle(request: Request): Promise<Response>;
}

export interface ApiEnvelope<T> {
  success: boolean;
  code?: string;
  message?: string;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total_items: number;
    total_pages: number;
  };
}

export async function readJson<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

export interface AuthSessionResult {
  token: string;
  user: {
    id: string;
    email: string;
    name: string;
  };
}

interface BetterAuthResponsePayload {
  token?: string | null;
  user?: {
    id: string;
    email: string;
    name: string;
  };
  message?: string;
}

export async function signInTestUser(
  app: TestApp,
  email: string,
  password: string
): Promise<AuthSessionResult> {
  const res = await app.handle(
    new Request('http://localhost/api/v1/auth/sign-in/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
  );

  const json = (await res.json()) as BetterAuthResponsePayload;
  const token = res.headers.get('set-auth-token') ?? json.token ?? '';

  if (!res.ok || !token || !json.user) {
    throw new Error(
      `signInTestUser gagal (${res.status}) untuk ${email}: ${json.message ?? 'no token'}`
    );
  }

  return { token, user: json.user };
}

export async function signUpTestUser(
  app: TestApp,
  payload: { name: string; email: string; password: string }
): Promise<AuthSessionResult> {
  const res = await app.handle(
    new Request('http://localhost/api/v1/auth/sign-up/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  );

  const json = (await res.json()) as BetterAuthResponsePayload;
  const token = res.headers.get('set-auth-token') ?? json.token ?? '';

  if (!res.ok || !token || !json.user) {
    throw new Error(
      `signUpTestUser gagal (${res.status}) untuk ${payload.email}: ${json.message ?? 'no token'}`
    );
  }

  return { token, user: json.user };
}
