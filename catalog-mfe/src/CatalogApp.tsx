import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import "./index.css";
import type { CatalogAppProps, Product } from "./types";

interface ProductFormState {
  sku: string;
  name: string;
  description: string;
  price: string;
  category: string;
  imageUrl: string;
  active: boolean;
}

const EMPTY_FORM: ProductFormState = {
  sku: "",
  name: "",
  description: "",
  price: "",
  category: "",
  imageUrl: "",
  active: true,
};

function readInventoryQty(payload: unknown): number {
  if (typeof payload === "number") return payload;
  if (!payload || typeof payload !== "object") return 0;
  const record = payload as Record<string, unknown>;
  const candidate =
    record.availableQty ?? record.availableQuantity ?? record.quantity ?? record.stock ?? 0;
  const num = Number(candidate);
  return Number.isFinite(num) ? num : 0;
}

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

  // Stock state (loaded per product when signed in)
  const [stockByProduct, setStockByProduct] = useState<Record<number, number>>(
    {},
  );
  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});
  const [savingStockId, setSavingStockId] = useState<number | null>(null);

  // Add / Edit Product modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/products");
      if (!res.ok) {
        throw new Error(`Failed to load products (HTTP ${res.status})`);
      }
      const data: Product[] = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch catalog");
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  // Fetch stock levels for visible products when signed in
  useEffect(() => {
    if (!isAuthenticated || products.length === 0) return;
    let active = true;
    const loadInventory = async () => {
      const nextStock: Record<number, number> = {};
      const nextDrafts: Record<number, string> = {};
      await Promise.all(
        products.map(async (product) => {
          try {
            const res = await apiFetch(`/api/inventory/${product.id}`);
            if (res.status === 404) {
              nextStock[product.id] = 0;
              nextDrafts[product.id] = "0";
              return;
            }
            if (!res.ok) return;
            const data = await res.json();
            const qty = readInventoryQty(data);
            nextStock[product.id] = qty;
            nextDrafts[product.id] = String(qty);
          } catch {
            // Skip unavailable inventory record
          }
        }),
      );
      if (active) {
        setStockByProduct((prev) => ({ ...prev, ...nextStock }));
        setStockDrafts((prev) => ({ ...prev, ...nextDrafts }));
      }
    };
    void loadInventory();
    return () => {
      active = false;
    };
  }, [apiFetch, isAuthenticated, products]);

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

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
    setError(null);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku || "",
      name: product.name || "",
      description: product.description || "",
      price: String(product.price ?? ""),
      category: product.category || "",
      imageUrl: product.imageUrl || "",
      active: product.active !== false,
    });
    setModalOpen(true);
    setError(null);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingProduct(null);
    setForm(EMPTY_FORM);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(form.price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Please enter a valid non-negative price.");
      return;
    }
    setSavingProduct(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        sku: form.sku.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        price: numericPrice,
        category: form.category.trim(),
        imageUrl: form.imageUrl.trim() || undefined,
        active: form.active,
      };
      const isEdit = Boolean(editingProduct);
      const res = await apiFetch(
        isEdit ? `/api/products/${editingProduct!.id}` : "/api/products",
        {
          method: isEdit ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        throw new Error(
          `Failed to ${isEdit ? "update" : "create"} product (HTTP ${res.status})`,
        );
      }
      const saved: Product = await res.json();
      if (isEdit) {
        setProducts((prev) =>
          prev.map((row) => (row.id === saved.id ? saved : row)),
        );
        setNotice(`Updated "${saved.name}".`);
      } else {
        setProducts((prev) => [saved, ...prev]);
        setNotice(`Created "${saved.name}".`);
      }
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save product");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (
      !window.confirm(
        `Delete "${product.name}" and its inventory record? This cannot be undone.`,
      )
    ) {
      return;
    }
    setDeletingId(product.id);
    setError(null);
    setNotice(null);
    try {
      const prodRes = await apiFetch(`/api/products/${product.id}`, {
        method: "DELETE",
      });
      if (!prodRes.ok) {
        throw new Error(`Failed to delete product (HTTP ${prodRes.status})`);
      }
      // Best-effort cleanup of inventory record (ignore 404 if none exists)
      const invRes = await apiFetch(`/api/inventory/${product.id}`, {
        method: "DELETE",
      }).catch(() => null);
      if (invRes && !invRes.ok && invRes.status !== 404) {
        console.warn(
          `Inventory delete returned HTTP ${invRes.status} for product ${product.id}`,
        );
      }
      setProducts((prev) => prev.filter((row) => row.id !== product.id));
      setStockByProduct((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      setStockDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      setNotice(`Deleted "${product.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete product");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveStock = async (product: Product) => {
    const raw = stockDrafts[product.id] ?? "";
    const qty = Number.parseInt(raw, 10);
    if (!Number.isFinite(qty) || qty < 0) {
      setError("Stock quantity must be a whole number of 0 or more.");
      return;
    }
    setSavingStockId(product.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/inventory/${product.id}`, {
        method: "PUT",
        body: JSON.stringify({
          availableQty: qty,
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to update stock (HTTP ${res.status})`);
      }
      setStockByProduct((prev) => ({ ...prev, [product.id]: qty }));
      setStockDrafts((prev) => ({ ...prev, [product.id]: String(qty) }));
      setNotice(`Stock for "${product.name}" set to ${qty}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update stock");
    } finally {
      setSavingStockId(null);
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
        <div className="catalog-header-actions">
          <span className="catalog-count">
            {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "piece" : "pieces"}
          </span>
          {isAuthenticated && (
            <button
              type="button"
              className="btn-accent"
              onClick={openAddModal}
            >
              + Add Product
            </button>
          )}
        </div>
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
              ? "The product catalog is currently empty. Add products to see them here."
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
          {filteredProducts.map((product) => {
            const stockKnown = Object.prototype.hasOwnProperty.call(
              stockByProduct,
              product.id,
            );
            const currentStock = stockByProduct[product.id];
            const draftStock =
              stockDrafts[product.id] ?? (stockKnown ? String(currentStock) : "");
            const stockDirty =
              stockDrafts[product.id] !== undefined &&
              String(currentStock ?? "") !== stockDrafts[product.id];
            const isDeleting = deletingId === product.id;

            return (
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
                    {product.description ||
                      "Thoughtfully crafted everyday item."}
                  </p>
                </div>

                <div>
                  <div className="product-footer">
                    <span className="product-price">
                      ${Number(product.price).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={addingId === product.id || isDeleting}
                      onClick={() => void handleAddToCart(product)}
                    >
                      {addingId === product.id ? "Adding..." : "Add to Bag"}
                    </button>
                  </div>

                  {isAuthenticated && (
                    <div className="product-admin">
                      <div className="stock-editor">
                        <label
                          htmlFor={`stock-${product.id}`}
                          className="stock-label"
                        >
                          Stock
                        </label>
                        <input
                          id={`stock-${product.id}`}
                          type="number"
                          min={0}
                          step={1}
                          className="stock-input"
                          value={draftStock}
                          placeholder="0"
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="btn-stock-save"
                          disabled={
                            savingStockId === product.id ||
                            (!stockDirty && stockKnown)
                          }
                          onClick={() => void handleSaveStock(product)}
                        >
                          {savingStockId === product.id ? "..." : "Save"}
                        </button>
                      </div>

                      <div className="admin-actions">
                        <button
                          type="button"
                          className="btn-admin-edit"
                          disabled={isDeleting}
                          onClick={() => openEditModal(product)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-admin-delete"
                          disabled={isDeleting}
                          onClick={() => void handleDeleteProduct(product)}
                        >
                          {isDeleting ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="catalog-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          onClick={closeModal}
        >
          <div
            className="catalog-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="catalog-modal-close"
              aria-label="Close product dialog"
              onClick={closeModal}
            >
              ×
            </button>
            <p className="catalog-eyebrow">
              {editingProduct ? "Update Item" : "New Item"}
            </p>
            <h3 id="product-modal-title" className="catalog-modal-title">
              {editingProduct ? "Edit Product" : "Add Product"}
            </h3>

            <form
              className="product-form"
              onSubmit={(e) => void handleSaveProduct(e)}
            >
              <div className="form-row-two">
                <label className="product-field">
                  <span>SKU</span>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    placeholder="ATL-101"
                  />
                </label>
                <label className="product-field">
                  <span>Category</span>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category: e.target.value,
                      }))
                    }
                    placeholder="Home"
                  />
                </label>
              </div>

              <label className="product-field">
                <span>Name</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Ceramic Pour-Over Carafe"
                />
              </label>

              <label className="product-field">
                <span>Description</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Short product description..."
                />
              </label>

              <div className="form-row-two">
                <label className="product-field">
                  <span>Price ($)</span>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, price: e.target.value }))
                    }
                    placeholder="48.00"
                  />
                </label>
                <label className="product-field">
                  <span>Image URL (optional)</span>
                  <input
                    type="url"
                    value={form.imageUrl}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        imageUrl: e.target.value,
                      }))
                    }
                    placeholder="https://..."
                  />
                </label>
              </div>

              <label className="product-checkbox">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, active: e.target.checked }))
                  }
                />
                <span>Active in storefront</span>
              </label>

              <div className="product-form-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-accent"
                  disabled={savingProduct}
                >
                  {savingProduct
                    ? "Saving..."
                    : editingProduct
                      ? "Save Changes"
                      : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
