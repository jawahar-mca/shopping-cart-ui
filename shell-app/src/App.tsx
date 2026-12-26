import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { AuthModal } from "./components/AuthModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Navbar } from "./components/Navbar";
import { apiFetch } from "./lib/api";
import { signOutUser, subscribeToAuth } from "./lib/firebase";
import type { AppTab } from "./types";

const CatalogApp = lazy(() => import("catalog/CatalogApp"));
const CartApp = lazy(() => import("cart/CartApp"));
const OrdersApp = lazy(() => import("orders/OrdersApp"));

function ModuleLoader({ label }: { label: string }) {
  return (
    <div className="mfe-loader" aria-busy="true">
      <div className="loader-spinner" />
      <span>Loading {label}...</span>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("catalog");
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const refreshCartCount = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setCartCount(0);
      return;
    }
    try {
      const res = await apiFetch("/api/cart");
      if (!res.ok) return;
      const data = await res.json();
      const items = Array.isArray(data)
        ? data
        : Array.isArray(data?.items)
          ? data.items
          : [];
      const count = items.reduce(
        (sum: number, item: { quantity?: number }) =>
          sum + Number(item?.quantity || 0),
        0,
      );
      setCartCount(count);
    } catch {
      // Keep previous badge count when offline
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      void refreshCartCount(nextUser);
    });
    return () => unsubscribe();
  }, [refreshCartCount]);

  useEffect(() => {
    const handler = () => {
      void refreshCartCount(user);
    };
    window.addEventListener("shopcart:updated", handler);
    return () => window.removeEventListener("shopcart:updated", handler);
  }, [user, refreshCartCount]);

  const handleSignOut = async () => {
    await signOutUser();
    setCartCount(0);
  };

  return (
    <div className="shell-root">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cartCount={cartCount}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <main className="shell-main">
        {!user && activeTab !== "catalog" && (
          <div className="signin-callout">
            <div>
              <p className="callout-title">Sign in to continue</p>
              <p className="callout-text">
                Your bag and order history are protected by your personal
                account.
              </p>
            </div>
            <button
              type="button"
              className="shell-btn-accent"
              onClick={() => setAuthModalOpen(true)}
            >
              Sign in
            </button>
          </div>
        )}

        {activeTab === "catalog" && (
          <ErrorBoundary name="Catalog">
            <Suspense fallback={<ModuleLoader label="catalog" />}>
              <CatalogApp apiFetch={apiFetch} isAuthenticated={Boolean(user)} />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === "cart" && (
          <ErrorBoundary name="Bag">
            <Suspense fallback={<ModuleLoader label="bag" />}>
              <CartApp
                apiFetch={apiFetch}
                onCheckoutSuccess={() => setActiveTab("orders")}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === "orders" && (
          <ErrorBoundary name="Orders">
            <Suspense fallback={<ModuleLoader label="orders" />}>
              <OrdersApp apiFetch={apiFetch} />
            </Suspense>
          </ErrorBoundary>
        )}
      </main>

      <footer className="shell-footer">
        <div className="shell-footer-inner">
          <span className="footer-brand">Atelier Shop</span>
          <span className="footer-meta">
            Micro-Frontend Architecture · React · Module Federation · Spring
            Boot
          </span>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
