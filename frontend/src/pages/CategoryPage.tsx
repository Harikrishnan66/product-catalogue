import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { AsyncView } from '../components/AsyncView';
import { ProductGrid } from '../components/ProductGrid';
import { useAsync } from '../hooks/useAsync';

export function CategoryPage() {
  const { name = '' } = useParams();
  const listing = useAsync(() => api.category(name), name);

  return (
    <AsyncView state={listing}>
      {({ category, topRated, others }) => (
        <>
          <h1 className="capitalize">{category}</h1>
          <h2>Top rated</h2>
          <ProductGrid products={topRated} label={`Top rated in ${category}`} />
          {others.length > 0 && (
            <>
              <h2>More in {category}</h2>
              <ProductGrid products={others} label={`More in ${category}`} />
            </>
          )}
        </>
      )}
    </AsyncView>
  );
}
