declare module "catalog/CatalogApp" {
  import type { ComponentType } from "react";
  import type { ApiFetchFn } from "./types";

  interface CatalogAppProps {
    apiFetch: ApiFetchFn;
    isAuthenticated: boolean;
  }
  const CatalogApp: ComponentType<CatalogAppProps>;
  export default CatalogApp;
}

declare module "cart/CartApp" {
  import type { ComponentType } from "react";
  import type { ApiFetchFn } from "./types";

  interface CartAppProps {
    apiFetch: ApiFetchFn;
    onCheckoutSuccess?: () => void;
  }
  const CartApp: ComponentType<CartAppProps>;
  export default CartApp;
}

declare module "orders/OrdersApp" {
  import type { ComponentType } from "react";
  import type { ApiFetchFn } from "./types";

  interface OrdersAppProps {
    apiFetch: ApiFetchFn;
  }
  const OrdersApp: ComponentType<OrdersAppProps>;
  export default OrdersApp;
}
