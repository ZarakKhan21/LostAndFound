export class MockError extends Error {
  constructor(public status: number, public code: string, message: string, public extra: Record<string, unknown> = {}) { super(message); }
}
export const notFound = (m = 'Not found.') => new MockError(404, 'NOT_FOUND', m);
export const forbidden = (m = 'You don’t have access to this.') => new MockError(403, 'FORBIDDEN', m);
export const conflict = (code: string, m: string) => new MockError(409, code, m);
export const invalid = (message: string, fields: Record<string, string>) => new MockError(400, 'VALIDATION', message, { fields });
