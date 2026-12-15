import { vi } from 'vitest';
import type { Product } from '../api/types';

export function product(id: string, overrides: Partial<Product> = {}): Product {
  return {
    id,
    title: `Product ${id}`,
    description: `Description ${id}`,
    price: 19.5,
    category: 'electronics',
    imageUrl: `https://img.example/${id}.png`,
    rating: { average: 4.2, count: 30 },
    ...overrides,
  };
}

type Handler = (url: URL, init?: RequestInit) => { status?: number; body: unknown };

/** Stubs global fetch with a tiny route table keyed by "METHOD /path". */
export function stubApi(routes: Record<string, Handler | { status?: number; body: unknown }>) {
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const method = init?.method ?? 'GET';
    calls.push({ method, path: url.pathname + url.search, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const route = routes[`${method} ${url.pathname}`];
    if (!route) return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'nope' } }), { status: 404 });
    const { status = 200, body } = typeof route === 'function' ? route(url, init) : route;
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls };
}
