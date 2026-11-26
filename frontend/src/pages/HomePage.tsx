import { api } from '../api/client';
import { AsyncView } from '../components/AsyncView';
import { ProductGrid } from '../components/ProductGrid';
import { useAsync } from '../hooks/useAsync';

export function HomePage() {
  const featured = useAsync(api.featured, 'featured');
  return (
    <>
      <h1>Top rated</h1>
      <AsyncView state={featured}>{(products) => <ProductGrid products={products} label="Featured products" />}</AsyncView>
    </>
  );
}
