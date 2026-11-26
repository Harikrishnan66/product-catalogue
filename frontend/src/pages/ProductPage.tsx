import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { AsyncView } from '../components/AsyncView';
import { EnquiryForm } from '../components/EnquiryForm';
import { useAsync } from '../hooks/useAsync';
import { formatPrice } from '../format';

export function ProductPage() {
  const { id = '' } = useParams();
  const product = useAsync(() => api.product(id), id);
  const [enquiring, setEnquiring] = useState(false);

  return (
    <AsyncView state={product}>
      {(p) => (
        <article className="product">
          <div className="product__image">
            <img src={p.imageUrl} alt={p.title} />
          </div>
          <div className="product__body">
            <p>
              <Link to={`/categories/${encodeURIComponent(p.category)}`} className="capitalize">
                {p.category}
              </Link>
            </p>
            <h1>{p.title}</h1>
            <p className="rating">
              ★ {p.rating.average.toFixed(1)} <span className="muted">({p.rating.count} reviews)</span>
            </p>
            <p className="price price--large">{formatPrice(p.price)}</p>
            <p>{p.description}</p>
            {enquiring ? (
              <EnquiryForm product={p} />
            ) : (
              <button type="button" onClick={() => setEnquiring(true)}>
                Enquire
              </button>
            )}
          </div>
        </article>
      )}
    </AsyncView>
  );
}
