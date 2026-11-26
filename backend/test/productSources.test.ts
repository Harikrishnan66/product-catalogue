import { describe, expect, it, vi } from 'vitest';
import { ProductSourceError } from '../src/domain/productRepository';
import { CachedProductRepository } from '../src/infrastructure/cachedProductRepository';
import { FakeStoreProductRepository } from '../src/infrastructure/fakeStoreProductRepository';
import { InMemoryProductRepository, product } from './helpers';

const upstream = (id: number) => ({
  id,
  title: `Item ${id}`,
  price: 9.99,
  description: 'desc',
  category: 'electronics',
  image: 'https://img/x.png',
  rating: { rate: 4.2, count: 12 },
});

const json = (body: unknown, status = 200) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

const repoWith = (fetchImpl: typeof fetch) =>
  new FakeStoreProductRepository({ baseUrl: 'https://fake.test/', fetchImpl });

describe('FakeStoreProductRepository', () => {
  it('maps upstream products to the domain model', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json([upstream(1)]));
    const [p] = await repoWith(fetchImpl).list();
    expect(p).toEqual({
      id: '1',
      title: 'Item 1',
      description: 'desc',
      price: 9.99,
      category: 'electronics',
      imageUrl: 'https://img/x.png',
      rating: { average: 4.2, count: 12 },
    });
    expect(fetchImpl.mock.calls[0]![0]).toBe('https://fake.test/products');
  });

  it('returns null for an unknown id (upstream answers with an empty body)', async () => {
    const repo = repoWith(vi.fn().mockResolvedValue(json('')));
    expect(await repo.getById('999')).toBeNull();
  });

  it('does not call upstream for ids with unsafe characters', async () => {
    const fetchImpl = vi.fn();
    expect(await repoWith(fetchImpl).getById('../admin')).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('wraps network failures, bad status, bad JSON and unexpected shapes', async () => {
    await expect(repoWith(vi.fn().mockRejectedValue(new Error('boom'))).list()).rejects.toBeInstanceOf(ProductSourceError);
    await expect(repoWith(vi.fn().mockResolvedValue(json('x', 500))).list()).rejects.toBeInstanceOf(ProductSourceError);
    await expect(repoWith(vi.fn().mockResolvedValue(json('<html>'))).list()).rejects.toBeInstanceOf(ProductSourceError);
    await expect(repoWith(vi.fn().mockResolvedValue(json([{ id: 1 }]))).list()).rejects.toBeInstanceOf(ProductSourceError);
  });
});

describe('CachedProductRepository', () => {
  function counting(products = [product({ id: '1' })]) {
    const inner = new InMemoryProductRepository(products);
    const list = vi.spyOn(inner, 'list');
    return { inner, list };
  }

  it('serves repeat requests from cache until the TTL expires', async () => {
    let now = 0;
    const { inner, list } = counting();
    const repo = new CachedProductRepository(inner, 1000, () => now);

    await repo.list();
    await repo.list();
    expect(list).toHaveBeenCalledTimes(1);

    now = 1001;
    await repo.list();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('shares one upstream call between concurrent requests', async () => {
    const { inner, list } = counting();
    const repo = new CachedProductRepository(inner, 1000);
    await Promise.all([repo.list(), repo.list(), repo.getById('1')]);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('serves stale data when a refresh fails', async () => {
    let now = 0;
    const { inner, list } = counting();
    const repo = new CachedProductRepository(inner, 1000, () => now);
    await repo.list();

    list.mockRejectedValueOnce(new ProductSourceError('down'));
    now = 5000;
    expect(await repo.list()).toHaveLength(1);
  });

  it('propagates the error when there is nothing cached', async () => {
    const { inner, list } = counting();
    list.mockRejectedValue(new ProductSourceError('down'));
    await expect(new CachedProductRepository(inner, 1000).list()).rejects.toBeInstanceOf(ProductSourceError);
  });

  it('finds products by id', async () => {
    const { inner } = counting([product({ id: '7' })]);
    const repo = new CachedProductRepository(inner, 1000);
    expect((await repo.getById('7'))?.id).toBe('7');
    expect(await repo.getById('8')).toBeNull();
  });
});
