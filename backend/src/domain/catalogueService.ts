import type { Product } from './product';
import type { ProductRepository } from './productRepository';

export interface CatalogueOptions {
  /** Product ids the entrepreneur has curated as "top rated", in display order. */
  featuredIds?: string[];
  /** How many featured products the home page shows. */
  featuredCount?: number;
  /** How many "top rated" products lead a category page. */
  categoryTopCount?: number;
}

export interface CategoryListing {
  category: string;
  topRated: Product[];
  others: Product[];
}

/** Highest average rating first, then most reviews, then id for a stable order. */
function byRating(a: Product, b: Product): number {
  return (
    b.rating.average - a.rating.average ||
    b.rating.count - a.rating.count ||
    a.id.localeCompare(b.id)
  );
}

function normalise(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');
}

export class CatalogueService {
  private readonly featuredIds: string[];
  private readonly featuredCount: number;
  private readonly categoryTopCount: number;

  constructor(
    private readonly products: ProductRepository,
    options: CatalogueOptions = {},
  ) {
    this.featuredIds = options.featuredIds ?? [];
    this.featuredCount = options.featuredCount ?? 5;
    // 3, not more: the smallest Fake Store categories have 4 products, and the
    // category page must still show "additional products" after the top rated ones.
    this.categoryTopCount = options.categoryTopCount ?? 3;
  }

  /**
   * Home page products. Curated ids come first (in the configured order);
   * if fewer than `featuredCount` are configured/found, the gap is filled with
   * the best-rated remaining products so the home page is never short.
   */
  async featured(): Promise<Product[]> {
    const all = await this.products.list();
    const byId = new Map(all.map((p) => [p.id, p]));

    const curated: Product[] = [];
    for (const id of this.featuredIds) {
      const product = byId.get(id);
      if (product && !curated.includes(product)) curated.push(product);
    }
    const picked = curated.slice(0, this.featuredCount);

    if (picked.length < this.featuredCount) {
      const fill = all
        .filter((p) => !picked.includes(p))
        .sort(byRating)
        .slice(0, this.featuredCount - picked.length);
      picked.push(...fill);
    }
    return picked;
  }

  async categories(): Promise<string[]> {
    const all = await this.products.list();
    return [...new Set(all.map((p) => p.category))].sort((a, b) => a.localeCompare(b));
  }

  /** Returns null when the category does not exist. */
  async category(name: string): Promise<CategoryListing | null> {
    const all = await this.products.list();
    const wanted = name.trim().toLowerCase();
    const inCategory = all.filter((p) => p.category.toLowerCase() === wanted);
    if (inCategory.length === 0) return null;

    const ranked = [...inCategory].sort(byRating);
    return {
      category: inCategory[0]!.category,
      topRated: ranked.slice(0, this.categoryTopCount),
      others: ranked.slice(this.categoryTopCount),
    };
  }

  /**
   * Case- and accent-insensitive search. Every whitespace-separated term must
   * appear somewhere in the title, description or category (AND semantics).
   * Results are ordered by rating.
   */
  async search(query: string): Promise<Product[]> {
    const terms = normalise(query).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return [];

    const all = await this.products.list();
    return all
      .filter((p) => {
        const haystack = normalise(`${p.title} ${p.description} ${p.category}`);
        return terms.every((term) => haystack.includes(term));
      })
      .sort(byRating);
  }

  getProduct(id: string): Promise<Product | null> {
    return this.products.getById(id);
  }
}
