import { describe, expect, it } from 'vitest';
import { CatalogueService } from '../src/domain/catalogueService';
import { InMemoryProductRepository, product } from './helpers';

const catalogue = [
  product({ id: '1', title: 'Red Backpack', category: 'bags', rating: { average: 4.1, count: 100 } }),
  product({ id: '2', title: 'Blue Backpack', category: 'bags', rating: { average: 4.8, count: 50 } }),
  product({ id: '3', title: 'Leather Wallet', category: 'bags', rating: { average: 3.2, count: 5 } }),
  product({ id: '4', title: 'Gold Ring', category: 'jewelery', description: 'Shiny CAFÉ ring', rating: { average: 4.8, count: 200 } }),
  product({ id: '5', title: 'Silver Ring', category: 'jewelery', rating: { average: 2.0, count: 1 } }),
  product({ id: '6', title: 'Phone', category: 'electronics', rating: { average: 4.5, count: 9 } }),
];

const service = (options = {}) => new CatalogueService(new InMemoryProductRepository(catalogue), options);

describe('featured', () => {
  it('returns the curated products in the configured order', async () => {
    const result = await service({ featuredIds: ['5', '1'], featuredCount: 2 }).featured();
    expect(result.map((p) => p.id)).toEqual(['5', '1']);
  });

  it('fills the gap with best rated products when fewer are curated than needed', async () => {
    const result = await service({ featuredIds: ['5'], featuredCount: 3 }).featured();
    // 5 is curated; fill is 4 (4.8, 200 reviews) then 2 (4.8, 50 reviews)
    expect(result.map((p) => p.id)).toEqual(['5', '4', '2']);
  });

  it('ignores unknown and duplicate curated ids', async () => {
    const result = await service({ featuredIds: ['nope', '1', '1'], featuredCount: 2 }).featured();
    expect(result.map((p) => p.id)).toEqual(['1', '4']);
  });

  it('defaults to the 5 best rated products with no curation', async () => {
    const result = await service().featured();
    expect(result).toHaveLength(5);
    expect(result[0]!.id).toBe('4');
    expect(result.map((p) => p.id)).not.toContain('5'); // worst rated
  });
});

describe('category', () => {
  it('splits a category into top rated and additional products', async () => {
    const result = await service({ categoryTopCount: 2 }).category('bags');
    expect(result?.topRated.map((p) => p.id)).toEqual(['2', '1']);
    expect(result?.others.map((p) => p.id)).toEqual(['3']);
  });

  it('by default leaves additional products even for a 4-product category', async () => {
    // Fake Store's smallest categories have exactly 4 products.
    const four = ['1', '2', '3', '4'].map((id, i) =>
      product({ id, category: 'small', rating: { average: 5 - i, count: 10 } }),
    );
    const result = await new CatalogueService(new InMemoryProductRepository(four)).category('small');
    expect(result?.topRated).toHaveLength(3);
    expect(result?.others.map((p) => p.id)).toEqual(['4']);
  });

  it('only contains products from that category and is case-insensitive', async () => {
    const result = await service().category('JEWELERY');
    expect(result?.category).toBe('jewelery');
    const ids = [...result!.topRated, ...result!.others].map((p) => p.id);
    expect(ids.sort()).toEqual(['4', '5']);
  });

  it('returns null for an unknown category', async () => {
    expect(await service().category('toys')).toBeNull();
  });

  it('lists distinct categories alphabetically', async () => {
    expect(await service().categories()).toEqual(['bags', 'electronics', 'jewelery']);
  });
});

describe('search', () => {
  it('matches title, case-insensitively', async () => {
    expect((await service().search('backpack')).map((p) => p.id)).toEqual(['2', '1']);
  });

  it('matches description and category text', async () => {
    expect((await service().search('electronics')).map((p) => p.id)).toEqual(['6']);
    expect((await service().search('shiny')).map((p) => p.id)).toEqual(['4']);
  });

  it('requires every term to match', async () => {
    expect((await service().search('blue backpack')).map((p) => p.id)).toEqual(['2']);
    expect(await service().search('blue wallet')).toEqual([]);
  });

  it('ignores accents', async () => {
    expect((await service().search('cafe')).map((p) => p.id)).toEqual(['4']);
  });

  it('returns nothing for a blank query or no match', async () => {
    expect(await service().search('   ')).toEqual([]);
    expect(await service().search('zzz')).toEqual([]);
  });
});
