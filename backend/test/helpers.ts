import { CatalogueService, type CatalogueOptions } from '../src/domain/catalogueService';
import type { Product } from '../src/domain/product';
import type { ProductRepository } from '../src/domain/productRepository';
import type { EmailMessage, EmailSender } from '../src/enquiries/emailSender';
import { EnquiryService } from '../src/enquiries/enquiryService';
import { createApp } from '../src/http/app';

export function product(overrides: Partial<Product> & { id: string }): Product {
  return {
    title: `Product ${overrides.id}`,
    description: 'A product',
    price: 10,
    category: 'electronics',
    imageUrl: `https://img.example/${overrides.id}.png`,
    rating: { average: 3, count: 10 },
    ...overrides,
  };
}

export class InMemoryProductRepository implements ProductRepository {
  constructor(private products: Product[]) {}
  async list() {
    return this.products;
  }
  async getById(id: string) {
    return this.products.find((p) => p.id === id) ?? null;
  }
}

export class RecordingEmailSender implements EmailSender {
  sent: EmailMessage[] = [];
  failWith: Error | null = null;
  async send(message: EmailMessage) {
    if (this.failWith) throw this.failWith;
    this.sent.push(message);
  }
}

export function buildApp(products: Product[], options: CatalogueOptions = {}) {
  const catalogue = new CatalogueService(new InMemoryProductRepository(products), options);
  const email = new RecordingEmailSender();
  const enquiries = new EnquiryService(catalogue, email, 'sales@example.com');
  const errors: unknown[][] = [];
  const app = createApp({
    catalogue,
    enquiries,
    enquiryRateLimit: null,
    logger: { error: (...args: unknown[]) => void errors.push(args) },
  });
  return { app, email, errors, catalogue };
}
