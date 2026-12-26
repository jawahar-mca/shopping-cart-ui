export interface OrderItem {
  id?: number;
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderRecord {
  id: number;
  orderNumber?: string;
  userId?: string;
  status?: string;
  totalAmount?: number;
  createdAt?: string;
  items?: OrderItem[];
}

export type ApiFetchFn = (
  path: string,
  options?: RequestInit,
) => Promise<Response>;

export interface OrdersAppProps {
  apiFetch: ApiFetchFn;
}
