import { Link } from 'react-router-dom';
import type { Product } from '../api/types';
import { formatPrice } from '../format';

export function ProductTile({ product }: { product: Product }) {
  return (
    <li className="tile">
      <Link to={`/products/${encodeURIComponent(product.id)}`} className="tile__link">
        <div className="tile__image">
          <img src={product.imageUrl} alt="" loading="lazy" />
        </div>
        <h3 className="tile__title">{product.title}</h3>
        <p className="tile__meta">
          <span className="price">{formatPrice(product.price)}</span>
          <span className="rating" aria-label={`Rated ${product.rating.average} out of 5`}>
            ★ {product.rating.average.toFixed(1)} <span className="muted">({product.rating.count})</span>
          </span>
        </p>
      </Link>
    </li>
  );
}
