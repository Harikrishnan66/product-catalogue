import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';

describe('loadConfig', () => {
  it('requires a sales inbox address', () => {
    expect(() => loadConfig({})).toThrow(/SALES_INBOX_EMAIL/);
  });

  it('applies defaults and parses lists', () => {
    const config = loadConfig({ SALES_INBOX_EMAIL: 'sales@example.com', FEATURED_PRODUCT_IDS: ' 1, 2 ,,3' });
    expect(config.port).toBe(4000);
    expect(config.featuredProductIds).toEqual(['1', '2', '3']);
    expect(config.smtp.secure).toBe(false);
    expect(config.smtp.user).toBeUndefined();
  });

  it('rejects invalid values', () => {
    expect(() => loadConfig({ SALES_INBOX_EMAIL: 'sales@example.com', PORT: 'abc' })).toThrow(/PORT/);
  });
});
