import type { CategoryListing, EnquiryRequest, Product } from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const BASE = import.meta.env.VITE_API_BASE_URL ?? '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { accept: 'application/json', ...(init?.body ? { 'content-type': 'application/json' } : {}) },
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Please check your connection.');
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string; details?: Record<string, string[]> } } | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN',
      error?.message ?? 'Something went wrong. Please try again.',
      error?.details ?? {},
    );
  }
  return body as T;
}

export const api = {
  featured: () => request<{ products: Product[] }>('/products/featured').then((r) => r.products),
  categories: () => request<{ categories: string[] }>('/categories').then((r) => r.categories),
  category: (name: string) => request<CategoryListing>(`/categories/${encodeURIComponent(name)}`),
  search: (q: string) => request<{ products: Product[] }>(`/products?q=${encodeURIComponent(q)}`).then((r) => r.products),
  product: (id: string) => request<{ product: Product }>(`/products/${encodeURIComponent(id)}`).then((r) => r.product),
  submitEnquiry: (enquiry: EnquiryRequest) =>
    request<{ status: string }>('/enquiries', { method: 'POST', body: JSON.stringify(enquiry) }).then(() => undefined),
};
