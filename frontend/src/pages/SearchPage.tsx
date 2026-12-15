import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { AsyncView } from '../components/AsyncView';
import { ProductGrid } from '../components/ProductGrid';
import { useAsync } from '../hooks/useAsync';

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const results = useAsync(() => (q ? api.search(q) : Promise.resolve([])), q);

  return (
    <>
      <h1>Search results for “{q}”</h1>
      <AsyncView state={results}>
        {(products) =>
          products.length === 0 ? (
            <p className="muted">No products match “{q}”. Try a different search term.</p>
          ) : (
            <ProductGrid products={products} label="Search results" />
          )
        }
      </AsyncView>
    </>
  );
}
