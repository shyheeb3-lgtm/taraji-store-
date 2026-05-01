import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useAuth } from "@/contexts/AuthContext";
import { getProducts, getProductStock } from "@/lib/api";
import PageLayout from "@/components/ui/PageLayout";
import {
  PageHeader, GoldCard, FilterSelect, SearchInput,
  LoadingState, ErrorMessage,
} from "@/components/ui/gold";
import {
  ShoppingBag, Package, Tag, ExternalLink,
  ChevronDown, ChevronUp, BarChart2,
} from "lucide-react";

// ── Constants ─────────────────────────────────────────────────────────────────

const GOLD   = "#C8972A";
const GOLD_L = "#E8B84B";

const CATEGORY_COLORS = {
  jersey:      { bg: "rgba(193,26,23,.15)",   border: "rgba(193,26,23,.35)",   text: "#ff6b6b"  },
  training:    { bg: "rgba(59,130,246,.12)",  border: "rgba(59,130,246,.3)",   text: "#93c5fd"  },
  accessories: { bg: "rgba(200,151,42,.12)",  border: "rgba(200,151,42,.3)",   text: GOLD_L     },
  footwear:    { bg: "rgba(34,197,94,.1)",    border: "rgba(34,197,94,.3)",    text: "#4ade80"  },
  lifestyle:   { bg: "rgba(168,85,247,.12)",  border: "rgba(168,85,247,.3)",   text: "#c084fc"  },
};

const CATEGORIES = ["all", "jersey", "training", "accessories", "footwear", "lifestyle"];

// ── Sub-components ────────────────────────────────────────────────────────────

const CategoryBadge = ({ category }) => {
  const c = CATEGORY_COLORS[category] || CATEGORY_COLORS.accessories;
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[0.68rem] font-semibold capitalize"
      style={{ background: c.bg, border: `1px solid ${c.border}`, color: c.text }}>
      {category}
    </span>
  );
};

const StockBadge = ({ qty }) => {
  const color = qty === 0 ? "#ff6b6b" : qty < 10 ? GOLD_L : "#4ade80";
  const bg    = qty === 0 ? "rgba(193,26,23,.12)" : qty < 10 ? "rgba(200,151,42,.1)" : "rgba(34,197,94,.1)";
  const label = qty === 0 ? "Out of stock" : qty < 10 ? `Low (${qty})` : `${qty} in stock`;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[0.68rem] font-semibold"
      style={{ background: bg, border: `1px solid ${color}33`, color }}>
      <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: color }} />
      {label}
    </span>
  );
};

const ColorDot = ({ hex, color }) => (
  <span title={color}
    className="inline-block w-4 h-4 rounded-full border border-[rgba(255,255,255,0.15)] shrink-0"
    style={{ background: hex || "#888" }} />
);

// ── Stock breakdown modal ─────────────────────────────────────────────────────

const StockModal = ({ product, onClose }) => {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProductStock(product.id)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [product.id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="w-full max-w-md rounded-xl overflow-hidden"
        style={{ background: "#0E1117", border: "1px solid rgba(200,151,42,.25)" }}
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="px-5 py-4 flex items-start justify-between"
          style={{ borderBottom: "1px solid rgba(200,151,42,.12)" }}>
          <div>
            <p className="font-bold text-[rgba(240,237,232,0.9)] text-[0.95rem]">{product.name}</p>
            <p className="text-[0.75rem] text-[rgba(240,237,232,0.35)] mt-0.5">Stock breakdown</p>
          </div>
          <button onClick={onClose}
            className="text-[rgba(240,237,232,0.4)] hover:text-[rgba(240,237,232,0.8)] text-xl leading-none bg-transparent border-none cursor-pointer">
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 max-h-[60vh] overflow-y-auto">
          {loading ? (
            <p className="text-[0.8rem] text-[rgba(240,237,232,0.4)] text-center py-6">Loading…</p>
          ) : !data ? (
            <p className="text-[0.8rem] text-[#ff6b6b] text-center py-6">Failed to load stock</p>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[0.75rem] text-[rgba(240,237,232,0.4)]">Total stock</span>
                <span className="font-bold text-[1.1rem]" style={{ color: GOLD }}>{data.total_stock}</span>
              </div>

              {/* Group by color */}
              {Object.entries(
                data.breakdown.reduce((acc, row) => {
                  if (!acc[row.color]) acc[row.color] = [];
                  acc[row.color].push(row);
                  return acc;
                }, {})
              ).map(([color, rows]) => {
                const variant = product.variants?.find(v => v.color === color);
                return (
                  <div key={color} className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <ColorDot hex={variant?.hex} color={color} />
                      <span className="text-[0.8rem] font-semibold text-[rgba(240,237,232,0.75)]">{color}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 pl-6">
                      {rows.map(r => (
                        <div key={r.size} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                          style={{ background: "rgba(200,151,42,.06)", border: "1px solid rgba(200,151,42,.15)" }}>
                          <span className="text-[0.72rem] font-bold text-[rgba(240,237,232,0.6)]">{r.size}</span>
                          <span className="text-[0.72rem] font-extrabold"
                            style={{ color: r.quantity === 0 ? "#ff6b6b" : r.quantity < 5 ? GOLD_L : "#4ade80" }}>
                            {r.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Product detail panel ──────────────────────────────────────────────────────

const ProductPanel = ({ product, onStockClick }) => {
  const [activeVariant, setActiveVariant] = useState(0);
  const [activeImg, setActiveImg]         = useState(0);

  useEffect(() => { setActiveVariant(0); setActiveImg(0); }, [product?.id]);

  if (!product) return (
    <GoldCard className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <ShoppingBag size={36} className="mb-3 opacity-20" style={{ color: GOLD }} />
      <p className="text-[0.8rem] text-[rgba(240,237,232,0.3)]">Select a product to see details</p>
    </GoldCard>
  );

  const variant = product.variants?.[activeVariant];
  const images  = variant?.images || [];
  const sizes   = variant?.sizes  || [];

  return (
    <GoldCard className="overflow-hidden">
      <div className="p-5">
        {/* Name + category */}
        <div className="flex items-start justify-between gap-2 mb-1">
          <h2 className="font-bold text-[rgba(240,237,232,0.92)] text-[0.95rem] leading-snug">{product.name}</h2>
          <CategoryBadge category={product.category} />
        </div>

        {/* Price + season */}
        <div className="flex items-center gap-3 mb-3">
          <span className="font-extrabold text-[1.3rem]" style={{ color: GOLD }}>{product.price.toFixed(2)} TND</span>
          {product.season && (
            <span className="text-[0.72rem] text-[rgba(240,237,232,0.35)]">{product.season}</span>
          )}
        </div>

        {/* Description */}
        {product.description && (
          <p className="text-[0.78rem] text-[rgba(240,237,232,0.45)] mb-4 leading-relaxed">{product.description}</p>
        )}

        {/* Color variants */}
        {product.variants?.length > 0 && (
          <div className="mb-4">
            <p className="text-[0.7rem] text-[rgba(240,237,232,0.35)] uppercase tracking-[.06em] mb-2">Color</p>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v, i) => (
                <button key={v.color} onClick={() => { setActiveVariant(i); setActiveImg(0); }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all text-[0.75rem] font-medium border-none"
                  style={{
                    background: i === activeVariant ? "rgba(200,151,42,.18)" : "rgba(200,151,42,.05)",
                    border: `1px solid ${i === activeVariant ? "rgba(200,151,42,.5)" : "rgba(200,151,42,.15)"}`,
                    color: i === activeVariant ? GOLD_L : "rgba(240,237,232,0.5)",
                  }}>
                  <ColorDot hex={v.hex} color={v.color} />
                  {v.color}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Sizes */}
        {sizes.length > 0 && (
          <div className="mb-4">
            <p className="text-[0.7rem] text-[rgba(240,237,232,0.35)] uppercase tracking-[.06em] mb-2">Sizes</p>
            <div className="flex flex-wrap gap-1.5">
              {sizes.map(s => (
                <div key={s.size}
                  className="px-2.5 py-1 rounded-md text-[0.72rem] font-bold"
                  style={{
                    background: s.quantity === 0 ? "rgba(193,26,23,.1)" : "rgba(200,151,42,.07)",
                    border: `1px solid ${s.quantity === 0 ? "rgba(193,26,23,.25)" : "rgba(200,151,42,.2)"}`,
                    color: s.quantity === 0 ? "#ff6b6b66" : "rgba(240,237,232,0.7)",
                    textDecoration: s.quantity === 0 ? "line-through" : "none",
                  }}>
                  {s.size}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stock + link */}
        <div className="flex items-center justify-between pt-3"
          style={{ borderTop: "1px solid rgba(200,151,42,.1)" }}>
          <button onClick={() => onStockClick(product)}
            className="flex items-center gap-1.5 text-[0.75rem] cursor-pointer bg-transparent border-none transition-colors"
            style={{ color: "rgba(200,151,42,.6)" }}
            onMouseEnter={e => e.currentTarget.style.color = GOLD}
            onMouseLeave={e => e.currentTarget.style.color = "rgba(200,151,42,.6)"}>
            <BarChart2 size={13} />
            Full stock breakdown
          </button>

          {product.product_url && (
            <a href={product.product_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 text-[0.72rem] no-underline transition-colors"
              style={{ color: "rgba(200,151,42,.5)" }}
              onMouseEnter={e => e.currentTarget.style.color = GOLD}
              onMouseLeave={e => e.currentTarget.style.color = "rgba(200,151,42,.5)"}>
              <ExternalLink size={11} />
              Store link
            </a>
          )}
        </div>
      </div>
    </GoldCard>
  );
};

// ── Main page ─────────────────────────────────────────────────────────────────

const ProductsPage = () => {
  const { isAuthenticated, isAuthReady } = useAuth();
  const router = useRouter();

  const [products, setProducts]         = useState([]);
  const [total, setTotal]               = useState(0);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState("");
  const [search, setSearch]             = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter]   = useState("all");
  const [selected, setSelected]         = useState(null);
  const [stockModal, setStockModal]     = useState(null);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) { router.replace("/"); return; }
    fetchProducts();
  }, [isAuthenticated, isAuthReady, categoryFilter, stockFilter]);

  const fetchProducts = async () => {
    setLoading(true); setError("");
    try {
      const params = {};
      if (categoryFilter !== "all") params.category = categoryFilter;
      if (stockFilter === "in_stock")  params.in_stock = true;
      if (stockFilter === "out_stock") params.in_stock = false;
      params.limit = 100;
      const data = await getProducts(params);
      setProducts(data.products || []);
      setTotal(data.total || 0);
      if (data.products?.length > 0 && !selected) setSelected(data.products[0]);
    } catch (err) {
      setError("Failed to load products — " + err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthReady || !isAuthenticated) return null;

  const filtered = products.filter(p =>
    !search ||
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.brand?.toLowerCase().includes(search.toLowerCase()) ||
    p.tags?.some(t => t.toLowerCase().includes(search.toLowerCase()))
  );

  const inStockCount  = products.filter(p => (p.total_stock || 0) > 0).length;
  const outStockCount = products.filter(p => (p.total_stock || 0) === 0).length;

  return (
    <PageLayout>
      <PageHeader
        title="Products"
        subtitle={<>{total} products · <span style={{ color: "#4ade80" }}>{inStockCount} in stock</span> · <span style={{ color: "#ff6b6b" }}>{outStockCount} out of stock</span></>}
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 mb-5">
        <SearchInput value={search} onChange={setSearch} placeholder="Search products…" />
        <FilterSelect
          label="Category"
          value={categoryFilter}
          onChange={v => { setCategoryFilter(v); setSelected(null); }}
          options={CATEGORIES}
        />
        <FilterSelect
          label="Stock"
          value={stockFilter}
          onChange={setStockFilter}
          options={["all", "in_stock", "out_stock"]}
        />
      </div>

      <ErrorMessage message={error} />

      {/* Layout: list + detail panel */}
      <div className="grid gap-4 items-start" style={{ gridTemplateColumns: "1fr 320px" }}>

        {/* Product list */}
        <GoldCard>
          {loading ? (
            <LoadingState message="Loading products…" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead style={{ background: "rgba(200,151,42,.04)", borderBottom: "1px solid rgba(200,151,42,.1)" }}>
                  <tr>
                    {["Product", "Category", "Price", "Colors", "Stock", "Brand"].map(h => (
                      <th key={h}
                        className="text-[0.7rem] font-semibold text-[rgba(200,151,42,0.65)] uppercase tracking-[.06em] px-4 py-2.5 whitespace-nowrap text-left">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, idx) => (
                    <tr key={p.id}
                      onClick={() => setSelected(p)}
                      className="cursor-pointer transition-colors duration-150 hover:bg-[rgba(200,151,42,0.04)]"
                      style={{
                        borderBottom: "1px solid rgba(200,151,42,.06)",
                        background: selected?.id === p.id ? "rgba(200,151,42,.07)" : undefined,
                        animationDelay: `${idx * 0.025}s`,
                      }}>

                      {/* Product name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {/* Color preview */}
                          <div className="flex -space-x-1 shrink-0">
                            {p.variants?.slice(0, 3).map(v => (
                              <ColorDot key={v.color} hex={v.hex} color={v.color} />
                            ))}
                          </div>
                          <div>
                            <p className="text-[0.8rem] font-semibold text-[rgba(240,237,232,0.85)] leading-tight max-w-[220px] truncate">
                              {p.name}
                            </p>
                            {p.season && (
                              <p className="text-[0.68rem] text-[rgba(240,237,232,0.3)]">{p.season}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3">
                        <CategoryBadge category={p.category} />
                      </td>

                      {/* Price */}
                      <td className="px-4 py-3">
                        <span className="font-bold text-[0.85rem]" style={{ color: GOLD }}>
                          {p.price.toFixed(2)} TND
                        </span>
                      </td>

                      {/* Colors count */}
                      <td className="px-4 py-3">
                        <span className="text-[0.78rem] text-[rgba(240,237,232,0.5)]">
                          {p.variants?.length || 0} color{p.variants?.length !== 1 ? "s" : ""}
                        </span>
                      </td>

                      {/* Stock */}
                      <td className="px-4 py-3">
                        <StockBadge qty={p.total_stock || 0} />
                      </td>

                      {/* Brand */}
                      <td className="px-4 py-3">
                        <span className="text-[0.75rem] text-[rgba(240,237,232,0.35)]">
                          {p.brand || "—"}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-[0.8rem] text-[rgba(240,237,232,0.25)]">
                        No products found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </GoldCard>

        {/* Detail panel */}
        <ProductPanel product={selected} onStockClick={setStockModal} />
      </div>

      {/* Stock modal */}
      {stockModal && (
        <StockModal product={stockModal} onClose={() => setStockModal(null)} />
      )}
    </PageLayout>
  );
};

export default ProductsPage;
