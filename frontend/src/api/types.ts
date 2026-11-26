/** Mirrors the backend's JSON contract. */
export interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  rating: { average: number; count: number };
}

export interface CategoryListing {
  category: string;
  topRated: Product[];
  others: Product[];
}

export interface EnquiryRequest {
  productId: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
}
