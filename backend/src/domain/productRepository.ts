import type { Product } from './product';

/**
 * Port for the product data source. Swap the implementation (Fake Store API,
 * database, headless CMS, ...) without touching the services or HTTP layer.
 */
export interface ProductRepository {
  list(): Promise<Product[]>;
  getById(id: string): Promise<Product | null>;
}

/** Thrown by a repository when the underlying data source is unavailable. */
export class ProductSourceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ProductSourceError';
  }
}
