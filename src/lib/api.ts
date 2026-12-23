import { mockRequest } from '../mock/server';
import { MockError } from '../mock/errors';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields: Record<string, string> = {}, public data: Record<string, unknown> = {}) {
    super(message);
  }
  get isNetwork() { return this.status === 0; }
}

type Opts = { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal };

/**
 * All data access goes through here. In this frontend-only build, requests are
 * answered by the in-browser demo backend (src/mock). To connect a real API
 * later, replace mockRequest() with fetch() — the paths and response shapes
 * are the same.
 */
export async function api<T = unknown>(path: string, { method = 'GET', body, form }: Opts = {}): Promise<T> {
  try {
    return (await mockRequest(method, path, body, form)) as T;
  } catch (e) {
    if (e instanceof MockError) {
      const { fields, ...rest } = e.extra as { fields?: Record<string, string> };
      throw new ApiError(e.status, e.code, e.message, fields ?? {}, { ...rest, code: e.code, message: e.message });
    }
    console.error(e);
    throw new ApiError(500, 'DEMO_ERROR', 'Something went wrong in the demo. Try “Reset demo data”.');
  }
}

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
