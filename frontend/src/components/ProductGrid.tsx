import type { Product } from '../api/types';
import { ProductTile } from './ProductTile';

export function ProductGrid({ products, label }: { products: Product[]; label: string }) {
  return (
    <ul className="grid" aria-label={label}>
      {products.map((p) => (
        <ProductTile key={p.id} product={p} />
      ))}
    </ul>
  );
}
