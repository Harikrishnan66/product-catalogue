import type { Product } from '../domain/product';
import { ProductSourceError, type ProductRepository } from '../domain/productRepository';

/**
 * Decorator that caches the full product list in memory.
 *
 * - Fake Store is a small, slow, free third-party API; we avoid hammering it.
 * - Concurrent requests share a single upstream call.
 * - If a refresh fails we keep serving the stale copy rather than erroring.
 *
 * In a multi-instance deployment replace with a shared cache (e.g. Redis /
 * ElastiCache); the `ProductRepository` interface does not change.
 */
export class CachedProductRepository implements ProductRepository {
  private cache: { products: Product[]; expiresAt: number } | null = null;
  private inflight: Promise<Product[]> | null = null;

  constructor(
    private readonly inner: ProductRepository,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  async list(): Promise<Product[]> {
    if (this.cache && this.cache.expiresAt > this.now()) return this.cache.products;

    this.inflight ??= this.inner
      .list()
      .then((products) => {
        this.cache = { products, expiresAt: this.now() + this.ttlMs };
        return products;
      })
      .catch((error: unknown) => {
        if (this.cache) return this.cache.products; // serve stale
        throw error instanceof ProductSourceError
          ? error
          : new ProductSourceError('Product source failed', { cause: error });
      })
      .finally(() => {
        this.inflight = null;
      });
    return this.inflight;
  }

  async getById(id: string): Promise<Product | null> {
    // Served from the cached list: one upstream call powers every page and
    // keeps product detail consistent with listings.
    const products = await this.list();
    return products.find((p) => p.id === id) ?? null;
  }
}
