import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  ArcElement, Tooltip as ChartTooltip, Legend as ChartLegend,
} from "chart.js";
import { useAuth } from "@/contexts/AuthContext";
import { getAnalysisStats } from "@/lib/api";
import PageLayout from "@/components/ui/PageLayout";
import { PageHeader, StatCard, GoldCard, GoldCardHeader } from "@/components/ui/gold";
import ChartCard from "@/components/ui/ChartCard";
import {
  BarChart2, Newspaper, ShoppingBag,
  ThumbsUp, ThumbsDown, Minus,
} from "lucide-react";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, ChartTooltip, ChartLegend);

const GOLD = "#C8972A", GOLD_L = "#E8B84B", RED = "#C11A17", GREEN = "#22c55e";
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const tooltip = {
  backgroundColor: "#0E1117", borderColor: "rgba(200,151,42,0.4)",
  borderWidth: 1, padding: 12, titleColor: GOLD_L, bodyColor: "#F0EDE8", cornerRadius: 8,
};
const barOpts = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip },
  scales: {
    x: { grid: { display: false }, ticks: { color: "rgba(200,151,42,0.65)", font: { size: 11 } }, border: { color: "rgba(200,151,42,0.1)" } },
    y: { beginAtZero: true, grid: { color: "rgba(200,151,42,0.06)" }, ticks: { color: "rgba(200,151,42,0.65)", font: { size: 11 }, precision: 0 }, border: { color: "rgba(200,151,42,0.1)" } },
  },
};
const donutOpts = {
  responsive: true, maintainAspectRatio: false, cutout: "60%",
  plugins: {
    legend: { position: "bottom", labels: { color: "rgba(240,237,232,0.7)", usePointStyle: true, pointStyle: "circle", padding: 14, font: { size: 11 } } },
    tooltip,
  },
};

// ── Mini stat row ─────────────────────────────────────────────────────────────

const MiniStat = ({ label, value, color }) => (
  <div className="flex items-center justify-between py-2"
    style={{ borderBottom: "1px solid rgba(200,151,42,.07)" }}>
    <span className="text-[0.78rem] text-[rgba(240,237,232,0.5)]">{label}</span>
    <span className="font-bold text-[0.9rem]" style={{ color }}>{value}</span>
  </div>
);

const ReportsPage = () => {
  const { isAuthenticated, isAuthReady } = useAuth();
  const router   = useRouter();
  const getToken = () => typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  const [stats,    setStats]    = useState(null);
  const [scrape,   setScrape]   = useState(null);
  const [products, setProducts] = useState([]);
  const [posts,    setPosts]    = useState(null);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) { router.replace("/"); return; }

    const h = { Authorization: `Bearer ${getToken()}` };

    getAnalysisStats().then(setStats).catch(() => {});

    fetch(`${API_BASE}/scrape/status`, { headers: h })
      .then(r => r.json()).then(d => setScrape(d.statistics)).catch(() => {});

    fetch(`${API_BASE}/products?limit=100`, { headers: h })
      .then(r => r.json()).then(d => setProducts(d.products || [])).catch(() => {});

    fetch(`${API_BASE}/posts?limit=1`, { headers: h })
      .then(r => r.json()).then(d => setPosts(d.total || 0)).catch(() => {});
  }, [isAuthenticated, isAuthReady]);

  if (!isAuthReady || !isAuthenticated) return null;

  const ov = stats?.overview || {};
  const sv = stats?.sentiment || {};
  const cv = stats?.classification || {};
  const sc = scrape || {};

  // Product stats
  const totalProducts  = products.length;
  const inStock        = products.filter(p => (p.total_stock || 0) > 0).length;
  const outOfStock     = totalProducts - inStock;
  const totalStock     = products.reduce((s, p) => s + (p.total_stock || 0), 0);
  const byCategory     = products.reduce((acc, p) => { acc[p.category] = (acc[p.category] || 0) + 1; return acc; }, {});

  const kpis = [
    { icon: <BarChart2 size={18} color={GOLD} />,        label: "Total Comments",  value: ov.total_comments ?? 0,   color: GOLD      },
    { icon: <ThumbsUp size={18} color={GREEN} />,        label: "Positive",        value: sv.positive ?? 0,         color: GREEN     },
    { icon: <ThumbsDown size={18} color="#ff6b6b" />,    label: "Negative",        value: sv.negative ?? 0,         color: "#ff6b6b" },
    { icon: <Minus size={18} color={GOLD_L} />,          label: "Neutral",         value: sv.neutral ?? 0,          color: GOLD_L    },
    { icon: <Newspaper size={18} color="#c084fc" />,     label: "Posts Scraped",   value: sc.posts_saved ?? 0,      color: "#c084fc" },
    { icon: <ShoppingBag size={18} color="#4ade80" />,   label: "Products",        value: totalProducts,            color: "#4ade80" },
  ];

  const sentimentData = {
    labels: ["Positive", "Negative", "Neutral"],
    datasets: [{
      data: [sv.positive??0, sv.negative??0, sv.neutral??0],
      backgroundColor: [GREEN, RED, GOLD],
      borderColor: "#0E1117", borderWidth: 3, hoverOffset: 8,
    }],
  };

  const classData = {
    labels: ["Complaint", "Encouragement", "Question", "Other"],
    datasets: [{
      data: [cv.complaint??0, cv.encouragement??0, cv.question??0, cv.other??0],
      backgroundColor: [RED, GREEN, GOLD, "rgba(107,114,128,0.8)"],
      borderColor: "#0E1117", borderWidth: 3, hoverOffset: 8,
    }],
  };

  const channelData = {
    labels: ["Facebook", "Instagram", "TikTok"],
    datasets: [{
      data: [sc.facebook??0, sc.instagram??0, sc.tiktok??0],
      backgroundColor: ["#1877f2", "#e1306c", "#ffffff"],
      borderRadius: 7, borderSkipped: false,
    }],
  };

  const categoryData = {
    labels: Object.keys(byCategory).map(k => k.charAt(0).toUpperCase() + k.slice(1)),
    datasets: [{
      data: Object.values(byCategory),
      backgroundColor: ["rgba(193,26,23,.8)", "rgba(59,130,246,.8)", "rgba(200,151,42,.8)", "rgba(34,197,94,.8)", "rgba(168,85,247,.8)"],
      borderRadius: 7, borderSkipped: false,
    }],
  };

  return (
    <PageLayout>
      <PageHeader
        title="Reports & Analytics"
        subtitle="High-level reporting on comments, sentiment, channels and product performance."
      />

      {/* KPIs */}
      <div className="grid gap-4 mb-6" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))" }}>
        {kpis.map((k, i) => <StatCard key={k.label} {...k} delay={i * 0.06} />)}
      </div>

      {/* Charts row 1 */}
      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}>
        <ChartCard title="Sentiment Distribution" subtitle="Positive · Negative · Neutral">
          <Doughnut data={sentimentData} options={donutOpts} />
        </ChartCard>
        <ChartCard title="Classification Breakdown" subtitle="AI-assigned comment types">
          <Doughnut data={classData} options={donutOpts} />
        </ChartCard>
        <ChartCard title="Volume by Channel" subtitle="Comments per platform">
          <Bar data={channelData} options={barOpts} />
        </ChartCard>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <ChartCard title="Products by Category" subtitle="Catalogue breakdown">
          <Bar data={categoryData} options={barOpts} />
        </ChartCard>

        {/* Product summary card */}
        <GoldCard>
          <GoldCardHeader title="Product Inventory" subtitle="Stock overview across all products" />
          <div className="px-5 py-3">
            <MiniStat label="Total products"   value={totalProducts}  color={GOLD}      />
            <MiniStat label="In stock"         value={inStock}        color={GREEN}     />
            <MiniStat label="Out of stock"     value={outOfStock}     color="#ff6b6b"   />
            <MiniStat label="Total units"      value={totalStock}     color={GOLD_L}    />
            <MiniStat label="Posts scraped"    value={sc.posts_saved ?? 0}  color="#c084fc" />
            <MiniStat label="Posts w/ product" value={sc.posts_with_product ?? 0} color="#4ade80" />
            <MiniStat label="Analysis rate"    value={ov.analysis_rate ?? "0%"} color={GOLD} />
          </div>
        </GoldCard>
      </div>

      {/* Analysis pipeline summary */}
      <GoldCard>
        <GoldCardHeader title="Analysis Pipeline" subtitle="Comment processing status" />
        <div className="grid gap-0 px-5 py-3" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))" }}>
          {[
            { label: "Total",    value: ov.total_comments ?? 0, color: GOLD      },
            { label: "Pending",  value: ov.pending ?? 0,        color: "#93c5fd" },
            { label: "Analyzed", value: ov.analyzed ?? 0,       color: "#4ade80" },
            { label: "Reviewed", value: ov.reviewed ?? 0,       color: GOLD_L    },
            { label: "Flagged",  value: ov.flagged ?? 0,        color: "#ff6b6b" },
            { label: "Spam",     value: ov.spam ?? 0,           color: "rgba(107,114,128,.8)" },
          ].map(s => (
            <div key={s.label} className="flex flex-col items-center py-4 px-2">
              <span className="font-extrabold text-[1.6rem] leading-none" style={{ color: s.color }}>{s.value}</span>
              <span className="text-[0.68rem] text-[rgba(240,237,232,0.35)] uppercase tracking-[.06em] mt-1">{s.label}</span>
            </div>
          ))}
        </div>
      </GoldCard>
    </PageLayout>
  );
};

export default ReportsPage;
