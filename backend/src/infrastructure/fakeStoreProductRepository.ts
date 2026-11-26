import { z } from 'zod';
import type { Product } from '../domain/product';
import { ProductSourceError, type ProductRepository } from '../domain/productRepository';

/**
 * Shape of a product as returned by https://fakestoreapi.com. Validating it at
 * the boundary means upstream changes fail loudly here instead of leaking
 * `undefined`s into the rest of the app.
 */
const upstreamProduct = z.object({
  id: z.union([z.number(), z.string()]),
  title: z.string(),
  price: z.number(),
  description: z.string(),
  category: z.string(),
  image: z.string(),
  rating: z.object({ rate: z.number(), count: z.number() }),
});

export interface FakeStoreOptions {
  baseUrl: string;
  timeoutMs?: number;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
}

export class FakeStoreProductRepository implements ProductRepository {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: FakeStoreOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? 5000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async list(): Promise<Product[]> {
    const body = await this.get('/products');
    const parsed = z.array(upstreamProduct).safeParse(body);
    if (!parsed.success) {
      throw new ProductSourceError('Product source returned an unexpected response');
    }
    return parsed.data.map(toProduct);
  }

  async getById(id: string): Promise<Product | null> {
    // Ids are interpolated into a URL, so never trust their shape.
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;

    const body = await this.get(`/products/${encodeURIComponent(id)}`);
    // Fake Store answers an unknown id with an empty body (HTTP 200).
    if (body === null || body === '' || (typeof body === 'object' && Object.keys(body).length === 0)) {
      return null;
    }
    const parsed = upstreamProduct.safeParse(body);
    if (!parsed.success) {
      throw new ProductSourceError('Product source returned an unexpected response');
    }
    return toProduct(parsed.data);
  }

  private async get(path: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (cause) {
      throw new ProductSourceError('Product source is unreachable', { cause });
    }
    if (!response.ok) {
      throw new ProductSourceError(`Product source responded with HTTP ${response.status}`);
    }
    const text = await response.text();
    if (text.trim() === '') return '';
    try {
      return JSON.parse(text) as unknown;
    } catch (cause) {
      throw new ProductSourceError('Product source returned invalid JSON', { cause });
    }
  }
}

function toProduct(p: z.infer<typeof upstreamProduct>): Product {
  return {
    id: String(p.id),
    title: p.title,
    description: p.description,
    price: p.price,
    category: p.category,
    imageUrl: p.image,
    rating: { average: p.rating.rate, count: p.rating.count },
  };
}
