import { useCallback, useEffect, useState } from "react";
import "./index.css";
import type { OrderRecord, OrdersAppProps } from "./types";

const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

function getStatusClass(status?: string): string {
  const normalized = (status || "PLACED").toUpperCase();
  if (["COMPLETED", "DELIVERED", "CONFIRMED", "PAID", "SHIPPED"].includes(normalized)) {
    return "status-pill status-success";
  }
  if (["PLACED", "PENDING", "PROCESSING", "CREATED"].includes(normalized)) {
    return "status-pill status-amber";
  }
  if (["CANCELLED", "FAILED", "REFUNDED"].includes(normalized)) {
    return "status-pill status-danger";
  }
  return "status-pill status-neutral";
}

function canCancelOrder(status?: string): boolean {
  const normalized = (status || "PLACED").toUpperCase();
  return normalized === "PLACED" || normalized === "CONFIRMED";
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
  const [notice, setNotice] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [statusDrafts, setStatusDrafts] = useState<Record<number, string>>({});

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
      const list: OrderRecord[] = Array.isArray(data) ? data : [];
      setOrders(list);
      const nextDrafts: Record<number, string> = {};
      for (const order of list) {
        nextDrafts[order.id] = (order.status || "PLACED").toUpperCase();
      }
      setStatusDrafts(nextDrafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load orders");
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleCancelOrder = async (order: OrderRecord) => {
    const label = order.orderNumber || `Order #${order.id}`;
    if (!window.confirm(`Cancel ${label}? This action cannot be undone.`)) {
      return;
    }
    setBusyOrderId(order.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/orders/${order.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error(`Failed to cancel order (HTTP ${res.status})`);
      }
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id ? { ...row, status: "CANCELLED" } : row,
        ),
      );
      setStatusDrafts((prev) => ({ ...prev, [order.id]: "CANCELLED" }));
      setNotice(`${label} has been cancelled.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to cancel order");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleUpdateStatus = async (order: OrderRecord) => {
    const nextStatus = (
      statusDrafts[order.id] ||
      order.status ||
      "PLACED"
    ).toUpperCase();
    const label = order.orderNumber || `Order #${order.id}`;
    setBusyOrderId(order.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/orders/${order.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        throw new Error(`Failed to update status (HTTP ${res.status})`);
      }
      let updatedStatus = nextStatus;
      try {
        const payload = await res.json();
        if (payload && typeof payload.status === "string") {
          updatedStatus = payload.status.toUpperCase();
        }
      } catch {
        // 204 No Content or empty body
      }
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id ? { ...row, status: updatedStatus } : row,
        ),
      );
      setStatusDrafts((prev) => ({ ...prev, [order.id]: updatedStatus }));
      setNotice(`${label} updated to ${updatedStatus}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update order status",
      );
    } finally {
      setBusyOrderId(null);
    }
  };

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

      {notice && (
        <div className="status-banner" role="status">
          <span className="banner-dot banner-dot-success" />
          {notice}
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <span className="banner-dot banner-dot-error" />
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
            const currentStatus = (order.status || "PLACED").toUpperCase();
            const isCancelled = currentStatus === "CANCELLED";
            const isBusy = busyOrderId === order.id;
            const draftStatus = statusDrafts[order.id] || currentStatus;
            const statusChanged = draftStatus !== currentStatus;

            return (
              <article
                key={order.id}
                className={`order-card ${isCancelled ? "order-card-cancelled" : ""}`}
              >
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
                    <span className={getStatusClass(currentStatus)}>
                      {currentStatus}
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
                          <tr
                            key={
                              item.id ?? `${order.id}-${item.productId}-${idx}`
                            }
                          >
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

                <div className="order-card-footer">
                  <div className="status-control">
                    <label
                      htmlFor={`status-${order.id}`}
                      className="status-control-label"
                    >
                      Status
                    </label>
                    <select
                      id={`status-${order.id}`}
                      className="status-select"
                      value={draftStatus}
                      disabled={isBusy}
                      onChange={(e) =>
                        setStatusDrafts((prev) => ({
                          ...prev,
                          [order.id]: e.target.value,
                        }))
                      }
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn-status-update"
                      disabled={isBusy || !statusChanged}
                      onClick={() => void handleUpdateStatus(order)}
                    >
                      Update
                    </button>
                  </div>

                  {canCancelOrder(currentStatus) && (
                    <button
                      type="button"
                      className="btn-cancel-order"
                      disabled={isBusy}
                      onClick={() => void handleCancelOrder(order)}
                    >
                      {isBusy ? "Cancelling..." : "Cancel Order"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
