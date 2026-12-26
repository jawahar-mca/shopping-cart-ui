export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl?: string;
  active: boolean;
}

export type ApiFetchFn = (
  path: string,
  options?: RequestInit,
) => Promise<Response>;

export interface CatalogAppProps {
  apiFetch: ApiFetchFn;
  isAuthenticated: boolean;
}
