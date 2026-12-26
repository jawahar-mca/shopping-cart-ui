import type { User } from "firebase/auth";
import type { AppTab } from "../types";

interface NavbarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  cartCount: number;
  user: User | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function Navbar({
  activeTab,
  onSelectTab,
  cartCount,
  user,
  onOpenAuth,
  onSignOut,
}: NavbarProps) {
  const displayName = user?.displayName || user?.email?.split("@")[0] || "Account";

  return (
    <header className="shell-header">
      <div className="shell-header-inner">
        <button
          type="button"
          className="brand-button"
          onClick={() => onSelectTab("catalog")}
        >
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span className="brand-wordmark">Atelier</span>
        </button>

        <nav className="shell-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-link ${activeTab === "catalog" ? "nav-link-active" : ""}`}
            onClick={() => onSelectTab("catalog")}
          >
            Catalog
          </button>
          <button
            type="button"
            className={`nav-link ${activeTab === "cart" ? "nav-link-active" : ""}`}
            onClick={() => onSelectTab("cart")}
          >
            Bag
            {cartCount > 0 && <span className="nav-badge">{cartCount}</span>}
          </button>
          <button
            type="button"
            className={`nav-link ${activeTab === "orders" ? "nav-link-active" : ""}`}
            onClick={() => onSelectTab("orders")}
          >
            Orders
          </button>
        </nav>

        <div className="shell-account">
          {user ? (
            <>
              <span className="account-pill" title={user.email || undefined}>
                <span className="account-dot" />
                {displayName}
              </span>
              <button
                type="button"
                className="shell-btn-ghost"
                onClick={onSignOut}
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="shell-btn-primary"
              onClick={onOpenAuth}
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
