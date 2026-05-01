import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Bar, Doughnut, Pie } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  ArcElement, LineElement, PointElement,
  Tooltip as ChartTooltip, Legend as ChartLegend,
} from "chart.js";
import { useAuth } from "@/contexts/AuthContext";
import { getAnalysisStats } from "@/lib/api";
import PageLayout from "@/components/ui/PageLayout";
import { PageHeader, StatCard } from "@/components/ui/gold";
import ChartCard from "@/components/ui/ChartCard";
import {
  MessageSquare, AlertTriangle, Clock, Sparkles,
  TrendingUp, Newspaper, ShoppingBag, Package,
} from "lucide-react";

ChartJS.register(
  CategoryScale, LinearScale, BarElement, ArcElement,
  LineElement, PointElement, ChartTooltip, ChartLegend
);

const GOLD = "#C8972A", GOLD_L = "#E8B84B", RED = "#C11A17", GREEN = "#22c55e";
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const tooltip = {
  backgroundColor: "#0E1117", borderColor: "rgba(200,151,42,0.4)",
  borderWidth: 1, padding: 12, titleColor: GOLD_L, bodyColor: "#F0EDE8", cornerRadius: 8,
};
const chartDefaults = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip },
  scales: {
    x: { grid: { display: false }, ticks: { color: "rgba(200,151,42,0.65)", font: { size: 11 } }, border: { color: "rgba(200,151,42,0.1)" } },
    y: { beginAtZero: true, grid: { color: "rgba(200,151,42,0.06)" }, ticks: { color: "rgba(200,151,42,0.65)", font: { size: 11 }, precision: 0 }, border: { color: "rgba(200,151,42,0.1)" } },
  },
};
const donutOpts = {
  responsive: true, maintainAspectRatio: false, cutout: "65%",
  plugins: {
    legend: { position: "bottom", labels: { color: "rgba(240,237,232,0.7)", usePointStyle: true, pointStyle: "circle", padding: 16, font: { size: 11 } } },
    tooltip,
  },
};

const DashboardPage = () => {
  const { isAuthenticated, isAuthReady } = useAuth();
  const router   = useRouter();
  const getToken = () => typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  const [stats,   setStats]   = useState(null);
  const [scrape,  setScrape]  = useState(null);
  const [products, setProducts] = useState({ total: 0, in_stock: 0 });

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) { router.replace("/"); return; }

    const h = { Authorization: `Bearer ${getToken()}` };

    getAnalysisStats().then(setStats).catch(() => {});

    fetch(`${API_BASE}/scrape/status`, { headers: h })
      .then(r => r.json()).then(d => setScrape(d.statistics)).catch(() => {});

    fetch(`${API_BASE}/products?limit=100`, { headers: h })
      .then(r => r.json())
      .then(d => {
        const all      = d.products || [];
        const in_stock = all.filter(p => (p.total_stock || 0) > 0).length;
        setProducts({ total: all.length, in_stock });
      }).catch(() => {});
  }, [isAuthenticated, isAuthReady]);

  if (!isAuthReady || !isAuthenticated) return null;

  const ov = stats?.overview || {};
  const sv = stats?.sentiment || {};
  const cv = stats?.classification || {};
  const sc = scrape || {};

  const statCards = [
    { icon: <MessageSquare size={18} color={GOLD} />,    label: "Total Comments", value: ov.total_comments ?? 0,    color: GOLD    },
    { icon: <Clock size={18} color="#93c5fd" />,         label: "Pending",        value: ov.pending ?? 0,           color: "#93c5fd" },
    { icon: <Sparkles size={18} color="#4ade80" />,      label: "Analyzed",       value: ov.analyzed ?? 0,          color: "#4ade80" },
    { icon: <AlertTriangle size={18} color="#ff6b6b" />, label: "Negative",       value: sv.negative ?? 0,          color: "#ff6b6b" },
    { icon: <TrendingUp size={18} color={GOLD_L} />,     label: "Analysis Rate",  value: ov.analysis_rate ?? "0%",  color: GOLD_L  },
    { icon: <Newspaper size={18} color="#c084fc" />,     label: "Posts Scraped",  value: sc.posts_saved ?? 0,       color: "#c084fc" },
    { icon: <ShoppingBag size={18} color="#4ade80" />,   label: "Products",       value: products.total,            color: "#4ade80" },
    { icon: <Package size={18} color={GOLD} />,          label: "In Stock",       value: products.in_stock,         color: GOLD    },
  ];

  const statusData = {
    labels: ["Pending", "Analyzed", "Reviewed", "Flagged", "Spam"],
    datasets: [{
      data: [ov.pending??0, ov.analyzed??0, ov.reviewed??0, ov.flagged??0, ov.spam??0],
      backgroundColor: ["rgba(200,151,42,0.85)","rgba(59,130,246,0.85)","rgba(34,197,94,0.85)","rgba(193,26,23,0.85)","rgba(107,114,128,0.85)"],
      borderRadius: 7, borderSkipped: false,
    }],
  };

  const sentimentData = {
    labels: ["Positive", "Negative", "Neutral"],
    datasets: [{
      data: [sv.positive??0, sv.negative??0, sv.neutral??0],
      backgroundColor: [GREEN, RED, GOLD],
      borderColor: "#0E1117", borderWidth: 3, hoverOffset: 10,
    }],
  };

  const classData = {
    labels: ["Complaint", "Encouragement", "Question", "Other"],
    datasets: [{
      data: [cv.complaint??0, cv.encouragement??0, cv.question??0, cv.other??0],
      backgroundColor: [RED, GREEN, GOLD, "rgba(107,114,128,0.8)"],
      borderColor: "#0E1117", borderWidth: 3, hoverOffset: 10,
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

  return (
    <PageLayout>
      <PageHeader
        title="Dashboard"
        subtitle="Real-time overview of comments, posts, products and AI analysis."
      />

      {/* KPI grid */}
      <div className="grid gap-4 mb-6" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))" }}>
        {statCards.map((c, i) => <StatCard key={c.label} {...c} delay={i * 0.06} />)}
      </div>

      {/* Charts row 1 */}
      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
        <ChartCard title="Comments by Status" subtitle="Breakdown across all workflow stages">
          <Bar data={statusData} options={chartDefaults} />
        </ChartCard>
        <ChartCard title="Sentiment Distribution" subtitle="Positive · Negative · Neutral split">
          <Doughnut data={sentimentData} options={donutOpts} />
        </ChartCard>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
        <ChartCard title="Classification Types" subtitle="How the AI categorised each comment">
          <Pie data={classData} options={donutOpts} />
        </ChartCard>
        <ChartCard title="Volume by Channel" subtitle="Comments collected per platform">
          <Bar data={channelData} options={chartDefaults} />
        </ChartCard>
      </div>
    </PageLayout>
  );
};

export default DashboardPage;
