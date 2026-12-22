import { beforeEach, vi } from 'vitest';
import { resetRateLimitStore } from '@/lib/utils/rate-limit';

// Ensure React.cache() does not leak memoized auth context across test cases in Node
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react');
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T): T => fn,
  };
});

export const revalidatePathMock = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock('next/navigation', () => ({
  redirect: (url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

let mockClientIp = '127.0.0.1';

export function setMockClientIp(ip: string): void {
  mockClientIp = ip;
}

vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'x-forwarded-for': mockClientIp,
    }),
  cookies: async () => ({
    getAll: () => [],
    set: vi.fn(),
  }),
}));

beforeEach(() => {
  mockClientIp = '127.0.0.1';
  resetRateLimitStore();
  revalidatePathMock.mockClear();
});
