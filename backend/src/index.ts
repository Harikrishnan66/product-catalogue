import { CatalogueService } from './domain/catalogueService';
import { loadConfig } from './config';
import { EnquiryService } from './enquiries/enquiryService';
import { createApp } from './http/app';
import { CachedProductRepository } from './infrastructure/cachedProductRepository';
import { FakeStoreProductRepository } from './infrastructure/fakeStoreProductRepository';
import { SmtpEmailSender } from './infrastructure/smtpEmailSender';

/** Composition root: the only place that knows which concrete implementations are used. */
function main() {
  const config = loadConfig();

  const products = new CachedProductRepository(
    new FakeStoreProductRepository({ baseUrl: config.fakeStoreBaseUrl }),
    config.productCacheTtlMs,
  );
  const catalogue = new CatalogueService(products, { featuredIds: config.featuredProductIds });
  const email = new SmtpEmailSender(config.smtp);
  const enquiries = new EnquiryService(catalogue, email, config.salesInbox);

  const app = createApp({
    catalogue,
    enquiries,
    trustProxy: config.trustProxy,
    enquiryRateLimit: { windowMs: 60_000, max: 10 },
  });

  const server = app.listen(config.port, () => {
    console.log(`API listening on :${config.port}`);
  });

  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
