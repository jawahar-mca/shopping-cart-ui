import { useEffect, useMemo, useState } from "react";
import "./index.css";
import type { CatalogAppProps, Product } from "./types";

export default function CatalogApp({
  apiFetch,
  isAuthenticated,
}: CatalogAppProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    let active = true;
    const loadProducts = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch("/api/products");
        if (!res.ok) {
          throw new Error(`Failed to load products (HTTP ${res.status})`);
        }
        const data: Product[] = await res.json();
        if (active) setProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to fetch catalog",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProducts();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const categories = useMemo(() => {
    const unique = new Set(
      products.map((p) => p.category).filter((c) => Boolean(c && c.trim())),
    );
    return ["All", ...Array.from(unique).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCategory =
        selectedCategory === "All" || p.category === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleAddToCart = async (product: Product) => {
    if (!isAuthenticated) {
      setError("Please sign in first to add items to your bag.");
      return;
    }
    setAddingId(product.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch("/api/cart/items", {
        method: "POST",
        body: JSON.stringify({
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          quantity: 1,
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to add item (HTTP ${res.status})`);
      }
      window.dispatchEvent(new CustomEvent("shopcart:updated"));
      setNotice(`Added "${product.name}" to your bag.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error adding to cart");
    } finally {
      setAddingId(null);
    }
  };

  if (loading) {
    return (
      <section className="catalog-section" aria-busy="true">
        <div className="catalog-header">
          <div>
            <p className="catalog-eyebrow">Curated Collection</p>
            <h2 className="catalog-title">Catalog</h2>
          </div>
        </div>
        <div className="catalog-grid">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="product-skeleton">
              <div className="skeleton-visual" />
              <div className="skeleton-line skeleton-line-lg" />
              <div className="skeleton-line skeleton-line-sm" />
              <div className="skeleton-footer" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="catalog-section">
      <div className="catalog-header">
        <div>
          <p className="catalog-eyebrow">Curated Collection</p>
          <h2 className="catalog-title">Catalog</h2>
        </div>
        <span className="catalog-count">
          {filteredProducts.length}{" "}
          {filteredProducts.length === 1 ? "piece" : "pieces"}
        </span>
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-filters" role="tablist" aria-label="Categories">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category}
              className={`filter-pill ${
                selectedCategory === category ? "filter-pill-active" : ""
              }`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <label className="catalog-search">
          <span className="sr-only">Search catalog</span>
          <svg
            className="search-icon"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products or SKU..."
            className="search-input"
          />
        </label>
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

      {filteredProducts.length === 0 ? (
        <div className="catalog-empty">
          <p className="empty-title">No matching products</p>
          <p className="empty-subtitle">
            {products.length === 0
              ? "The product catalog is currently empty. Add products via the backend API to see them here."
              : "Try clearing your search or selecting a different category."}
          </p>
          {(selectedCategory !== "All" || searchQuery) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setSelectedCategory("All");
                setSearchQuery("");
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="catalog-grid">
          {filteredProducts.map((product) => (
            <article key={product.id} className="product-card">
              <div>
                <div className="product-visual">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="product-image"
                      loading="lazy"
                    />
                  ) : (
                    <div className="product-monogram" aria-hidden="true">
                      {product.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="product-visual-meta">
                    <span className="product-category">
                      {product.category || "Essentials"}
                    </span>
                    <span className="product-sku">{product.sku}</span>
                  </div>
                </div>
                <h3 className="product-title">{product.name}</h3>
                <p className="product-desc">
                  {product.description || "Thoughtfully crafted everyday item."}
                </p>
              </div>
              <div className="product-footer">
                <span className="product-price">
                  ${Number(product.price).toFixed(2)}
                </span>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={addingId === product.id}
                  onClick={() => void handleAddToCart(product)}
                >
                  {addingId === product.id ? "Adding..." : "Add to Bag"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
