export type AppTab = "catalog" | "cart" | "orders";

export type ApiFetchFn = (
  path: string,
  options?: RequestInit,
) => Promise<Response>;
