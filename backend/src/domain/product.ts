/**
 * Our own product model. Nothing outside `infrastructure/` should know what the
 * upstream data source (currently the Fake Store API) looks like.
 */
export interface Product {
  /** Opaque string id. Upstream ids may be numeric today, but may not be tomorrow. */
  id: string;
  title: string;
  description: string;
  /** Price in major currency units (e.g. dollars). */
  price: number;
  category: string;
  imageUrl: string;
  rating: {
    average: number;
    count: number;
  };
}
