import { env } from '../configs/env';
import { HttpError, type TokenProvider } from '../types';

export function createGatewayClient(accessToken: TokenProvider) {
  async function request(path: string, init?: RequestInit): Promise<Response> {
    const token = await accessToken.execute();
    if (token === null) {
      throw new HttpError(401, 'Authorization required');
    }

    const headers = new Headers(init?.headers);
    headers.set('authorization', `Bearer ${token}`);
    if (typeof init?.body === 'string' && !headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }

    const response = await fetch(`${env.NEXT_PUBLIC_GATEWAY_URL}${path}`, { ...init, headers });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      const problem =
        body && typeof body === 'object'
          ? (body as { detail?: unknown; message?: unknown; title?: unknown })
          : {};
      const message = [problem.detail, problem.message, problem.title].find(
        (value): value is string => typeof value === 'string' && value.trim().length > 0,
      );
      throw new HttpError(response.status, message ?? `Request failed: HTTP ${response.status}`);
    }

    return response;
  }

  return {
    async json<T>(path: string, decode: (input: unknown) => T, init?: RequestInit): Promise<T> {
      const response = await request(path, init);
      const input: unknown = await response.json();
      return decode(input);
    },
    async empty(path: string, init?: RequestInit): Promise<void> {
      await request(path, init);
    },
  };
}
