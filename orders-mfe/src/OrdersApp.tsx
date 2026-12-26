import { useCallback, useEffect, useState } from "react";
import "./index.css";
import type { OrderRecord, OrdersAppProps } from "./types";

function getStatusClass(status?: string): string {
  const normalized = (status || "CONFIRMED").toUpperCase();
  if (["COMPLETED", "DELIVERED", "CONFIRMED", "PAID"].includes(normalized)) {
    return "status-pill status-success";
  }
  if (["PENDING", "PROCESSING", "CREATED"].includes(normalized)) {
    return "status-pill status-amber";
  }
  if (["CANCELLED", "FAILED", "REFUNDED"].includes(normalized)) {
    return "status-pill status-danger";
  }
  return "status-pill status-neutral";
}

function formatDate(value?: string): string {
  if (!value) return "Recent order";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function computeTotal(order: OrderRecord): number {
  if (typeof order.totalAmount === "number") return order.totalAmount;
  if (!Array.isArray(order.items)) return 0;
  return order.items.reduce(
    (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
    0,
  );
}

export default function OrdersApp({ apiFetch }: OrdersAppProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/orders");
      if (res.status === 401) {
        setOrders([]);
        setError("Please sign in to view your order history.");
        return;
      }
      if (!res.ok) {
        throw new Error(`Failed to load orders (HTTP ${res.status})`);
      }
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load orders");
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  if (loading) {
    return (
      <section className="orders-section" aria-busy="true">
        <p className="orders-eyebrow">Purchase History</p>
        <h2 className="orders-title">Orders</h2>
        <div className="orders-skeleton" />
      </section>
    );
  }

  return (
    <section className="orders-section">
      <div className="orders-header">
        <div>
          <p className="orders-eyebrow">Purchase History</p>
          <h2 className="orders-title">Orders</h2>
        </div>
        <button
          type="button"
          className="btn-refresh"
          onClick={() => void loadOrders()}
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span className="banner-dot" />
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="orders-empty">
          <p className="empty-title">No orders yet</p>
          <p className="empty-subtitle">
            When you place an order from your bag, its receipt and line items
            will appear here.
          </p>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => {
            const total = computeTotal(order);
            return (
              <article key={order.id} className="order-card">
                <div className="order-card-header">
                  <div>
                    <div className="order-number">
                      {order.orderNumber || `Order #${order.id}`}
                    </div>
                    <div className="order-date">
                      {formatDate(order.createdAt)}
                    </div>
                  </div>
                  <div className="order-header-right">
                    <span className={getStatusClass(order.status)}>
                      {order.status || "CONFIRMED"}
                    </span>
                    <span className="order-total">${total.toFixed(2)}</span>
                  </div>
                </div>

                {Array.isArray(order.items) && order.items.length > 0 && (
                  <div className="order-items-wrap">
                    <table className="order-items-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Qty</th>
                          <th>Unit Price</th>
                          <th className="align-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item, idx) => (
                          <tr key={item.id ?? `${order.id}-${item.productId}-${idx}`}>
                            <td className="item-name">{item.productName}</td>
                            <td className="num-cell">{item.quantity}</td>
                            <td className="num-cell">
                              ${Number(item.unitPrice).toFixed(2)}
                            </td>
                            <td className="num-cell align-right">
                              $
                              {(
                                Number(item.unitPrice) * Number(item.quantity)
                              ).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
