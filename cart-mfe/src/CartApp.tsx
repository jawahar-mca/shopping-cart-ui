import { useCallback, useEffect, useMemo, useState } from "react";
import "./index.css";
import type { CartAppProps, CartItem } from "./types";

export default function CartApp({ apiFetch, onCheckoutSuccess }: CartAppProps) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);

  const loadCart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/cart");
      if (res.status === 401) {
        setItems([]);
        setError("Please sign in to view your shopping bag.");
        return;
      }
      if (!res.ok) {
        throw new Error(`Failed to load bag (HTTP ${res.status})`);
      }
      const data = await res.json();
      const list: CartItem[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.items)
          ? data.items
          : [];
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load bag");
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
        0,
      ),
    [items],
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity), 0),
    [items],
  );

  const removeItem = async (productId: number) => {
    setBusyProductId(productId);
    setError(null);
    try {
      const res = await apiFetch(`/api/cart/items/${productId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error(`Failed to remove item (HTTP ${res.status})`);
      }
      setItems((prev) => prev.filter((row) => row.productId !== productId));
      window.dispatchEvent(new CustomEvent("shopcart:updated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove item");
    } finally {
      setBusyProductId(null);
    }
  };

  const updateQuantity = async (item: CartItem, nextQty: number) => {
    if (nextQty <= 0) {
      await removeItem(item.productId);
      return;
    }
    setBusyProductId(item.productId);
    setError(null);
    try {
      const res = await apiFetch(`/api/cart/items/${item.productId}`, {
        method: "PUT",
        body: JSON.stringify({ quantity: nextQty }),
      });
      if (!res.ok) {
        throw new Error(`Failed to update quantity (HTTP ${res.status})`);
      }
      setItems((prev) =>
        prev.map((row) =>
          row.productId === item.productId
            ? { ...row, quantity: nextQty }
            : row,
        ),
      );
      window.dispatchEvent(new CustomEvent("shopcart:updated"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update quantity",
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const clearCart = async () => {
    if (!window.confirm("Clear all items from your bag?")) return;
    setCheckingOut(true);
    setError(null);
    try {
      const res = await apiFetch("/api/cart", { method: "DELETE" });
      if (!res.ok) {
        throw new Error(`Failed to clear bag (HTTP ${res.status})`);
      }
      setItems([]);
      setNotice("Your bag has been cleared.");
      window.dispatchEvent(new CustomEvent("shopcart:updated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to clear bag");
    } finally {
      setCheckingOut(false);
    }
  };

  const handleCheckout = async () => {
    if (items.length === 0) return;
    setCheckingOut(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
          })),
        }),
      });
      if (!res.ok) {
        throw new Error(`Checkout failed (HTTP ${res.status})`);
      }
      await apiFetch("/api/cart", { method: "DELETE" }).catch(() => undefined);
      setItems([]);
      setNotice("Order placed successfully.");
      window.dispatchEvent(new CustomEvent("shopcart:updated"));
      onCheckoutSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to place order");
    } finally {
      setCheckingOut(false);
    }
  };

  if (loading) {
    return (
      <section className="cart-section" aria-busy="true">
        <p className="cart-eyebrow">Review Selection</p>
        <h2 className="cart-title">Your Bag</h2>
        <div className="cart-skeleton-card" />
      </section>
    );
  }

  return (
    <section className="cart-section">
      <div className="cart-header">
        <div>
          <p className="cart-eyebrow">Review Selection</p>
          <h2 className="cart-title">Your Bag</h2>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            className="btn-ghost-danger"
            disabled={checkingOut}
            onClick={() => void clearCart()}
          >
            Clear Cart
          </button>
        )}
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

      {items.length === 0 ? (
        <div className="cart-empty">
          <p className="empty-title">Your bag is empty</p>
          <p className="empty-subtitle">
            Explore the catalog to add pieces you would like to order.
          </p>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-table-wrap">
            <table className="cart-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Unit Price</th>
                  <th>Quantity</th>
                  <th>Line Total</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const lineTotal =
                    Number(item.unitPrice) * Number(item.quantity);
                  const isBusy = busyProductId === item.productId;
                  return (
                    <tr key={item.productId}>
                      <td>
                        <div className="item-name">{item.productName}</div>
                        <div className="item-meta">
                          Product #{item.productId}
                        </div>
                      </td>
                      <td className="num-cell">
                        ${Number(item.unitPrice).toFixed(2)}
                      </td>
                      <td>
                        <div className="qty-stepper">
                          <button
                            type="button"
                            className="btn-step"
                            disabled={isBusy}
                            aria-label={`Decrease quantity for ${item.productName}`}
                            onClick={() =>
                              void updateQuantity(item, item.quantity - 1)
                            }
                          >
                            −
                          </button>
                          <span className="qty-value">{item.quantity}</span>
                          <button
                            type="button"
                            className="btn-step"
                            disabled={isBusy}
                            aria-label={`Increase quantity for ${item.productName}`}
                            onClick={() =>
                              void updateQuantity(item, item.quantity + 1)
                            }
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="num-cell num-bold">
                        ${lineTotal.toFixed(2)}
                      </td>
                      <td className="action-cell">
                        <button
                          type="button"
                          className="btn-danger"
                          disabled={isBusy}
                          onClick={() => void removeItem(item.productId)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <aside className="cart-summary-card">
            <h3 className="summary-heading">Order Summary</h3>
            <div className="summary-row">
              <span>Items ({totalCount})</span>
              <span className="num-cell">${subtotal.toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping</span>
              <span className="shipping-note">Complimentary</span>
            </div>
            <div className="summary-divider" />
            <div className="summary-row summary-total">
              <span>Total</span>
              <span className="num-cell">${subtotal.toFixed(2)}</span>
            </div>
            <button
              type="button"
              className="btn-checkout"
              disabled={checkingOut || items.length === 0}
              onClick={() => void handleCheckout()}
            >
              {checkingOut ? "Placing Order..." : "Place Order"}
            </button>
            <p className="summary-footnote">
              Secured with Firebase Bearer authentication.
            </p>
          </aside>
        </div>
      )}
    </section>
  );
}
