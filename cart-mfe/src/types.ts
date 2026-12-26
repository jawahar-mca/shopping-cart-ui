export interface CartItem {
  id: number;
  userId?: string;
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
}

export type ApiFetchFn = (
  path: string,
  options?: RequestInit,
) => Promise<Response>;

export interface CartAppProps {
  apiFetch: ApiFetchFn;
  onCheckoutSuccess?: () => void;
}
