import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/ui/PageLayout";
import {
  PageHeader, GoldCard, GoldCardHeader, GoldButton, InputField, AlertBox,
} from "@/components/ui/gold";
import { RefreshCw, Play } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
const GOLD     = "#C8972A";
const GOLD_L   = "#E8B84B";

const ScrapingPage = () => {
  const { isAuthenticated, isAuthReady } = useAuth();
  const router     = useRouter();
  const getToken   = () => typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
  const authHeader = () => ({ Authorization: `Bearer ${getToken()}` });

  const [apifyToken, setApifyToken] = useState("");
  const [activeTab,  setActiveTab]  = useState("facebook");
  const [loading,    setLoading]    = useState(false);
  const [result,     setResult]     = useState(null);
  const [error,      setError]      = useState("");
  const [stats,      setStats]      = useState(null);

  const [fbUrl,      setFbUrl]      = useState("https://www.facebook.com/tarajistoreofficiel");
  const [fbPosts,    setFbPosts]    = useState(20);
  const [fbComments, setFbComments] = useState(200);

  const [igUrl,      setIgUrl]      = useState("https://www.instagram.com/tarajistore19/");
  const [igPosts,    setIgPosts]    = useState(20);
  const [igComments, setIgComments] = useState(200);

  const [ttUrl,      setTtUrl]      = useState("https://www.tiktok.com/@taraji.store");
  const [ttVideos,   setTtVideos]   = useState(10);
  const [ttComments, setTtComments] = useState(200);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) { router.replace("/"); return; }
    const shared = localStorage.getItem("shared-apify-token");
    if (shared) setApifyToken(shared);
    fetchStats();
  }, [isAuthenticated, isAuthReady]);

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/scrape/status`, { headers: authHeader() });
      if (res.ok) setStats((await res.json()).statistics);
    } catch {}
  };

  const scrapeApify = async (endpoint, body) => {
    if (!apifyToken) { setError("Apify token is required"); return; }
    setLoading(true); setResult(null); setError("");
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ apify_token: apifyToken, ...body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
      setResult(data);
      fetchStats();
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  if (!isAuthReady || !isAuthenticated) return null;

  const kpis = [
    { label: "Facebook",     value: stats?.facebook           ?? 0, color: "#1877f2" },
    { label: "Instagram",    value: stats?.instagram          ?? 0, color: "#e1306c" },
    { label: "TikTok",       value: stats?.tiktok             ?? 0, color: "#ffffff" },
    { label: "Total",        value: stats?.total              ?? 0, color: GOLD      },
    { label: "Posts saved",  value: stats?.posts_saved        ?? 0, color: GOLD_L    },
    { label: "With product", value: stats?.posts_with_product ?? 0, color: "#4ade80" },
  ];

  const tabs = [
    { key: "facebook",  label: "Facebook"  },
    { key: "instagram", label: "Instagram" },
    { key: "tiktok",    label: "TikTok"    },
  ];

  const ScraperForm = ({ children }) => (
    <div className="flex flex-col gap-3 mt-3">
      {children}
      {error  && <AlertBox type="error">{error}</AlertBox>}
      {result && (
        <AlertBox type="success">
          {[
            result.posts_saved       != null ? `${result.posts_saved} posts saved`              : null,
            result.comments_imported != null ? `${result.comments_imported} comments imported`  : null,
            result.comments_linked_to_product != null
              ? `${result.comments_linked_to_product} linked to product` : null,
          ].filter(Boolean).join(" · ") || result.message || "Done."}
        </AlertBox>
      )}
    </div>
  );

  return (
    <PageLayout maxWidth="860px">
      <PageHeader
        title="Scraping"
        subtitle="Import posts and comments from Facebook, Instagram and TikTok via Apify."
        action={
          <button onClick={fetchStats}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg cursor-pointer"
            style={{ background: "rgba(200,151,42,.06)", border: "1px solid rgba(200,151,42,.2)", color: "rgba(200,151,42,.7)" }}>
            <RefreshCw className="w-4 h-4" />
          </button>
        }
      />

      {/* Stats */}
      <div className="grid gap-3 mb-6" style={{ gridTemplateColumns: "repeat(6,1fr)" }}>
        {kpis.map((k, i) => (
          <GoldCard key={k.label} className="p-3 text-center">
            <p className="text-[1.3rem] font-extrabold leading-none" style={{ color: k.color }}>{k.value}</p>
            <p className="text-[0.62rem] text-[rgba(240,237,232,0.35)] uppercase tracking-widest mt-1 leading-tight">{k.label}</p>
          </GoldCard>
        ))}
      </div>

      {/* Apify Token */}
      <GoldCard className="p-5 mb-5">
        <GoldCardHeader title="Apify Token" subtitle="Required for all scrapers — get yours free at apify.com" />
        <div className="mt-3 flex flex-col gap-2">
          <InputField label="API Token" type="password" value={apifyToken}
            onChange={e => setApifyToken(e.target.value)} placeholder="apify_api_xxxxxxxxxxxx" />
          {typeof window !== "undefined" && localStorage.getItem("shared-apify-token") && (
            <p className="text-[0.75rem] text-[rgba(200,151,42,0.6)] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80] inline-block" />
              Token provided by admin — ready to use.
            </p>
          )}
        </div>
      </GoldCard>

      {/* Platform tabs */}
      <div className="flex gap-1 mb-4" style={{ borderBottom: "1px solid rgba(200,151,42,0.15)" }}>
        {tabs.map(t => (
          <button key={t.key}
            onClick={() => { setActiveTab(t.key); setResult(null); setError(""); }}
            className="px-4 py-2 text-[0.85rem] font-medium bg-transparent border-none cursor-pointer -mb-px transition-colors duration-150"
            style={{
              borderBottom: `2px solid ${activeTab === t.key ? GOLD : "transparent"}`,
              color: activeTab === t.key ? GOLD : "rgba(156,163,175,0.8)",
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Facebook */}
      {activeTab === "facebook" && (
        <GoldCard className="p-5">
          <GoldCardHeader title="Facebook Scraper" subtitle="Scrape posts and comments from a Facebook page" />
          <ScraperForm>
            <InputField label="Page URL" value={fbUrl} onChange={e => setFbUrl(e.target.value)}
              placeholder="https://www.facebook.com/tarajistoreofficiel" readOnly />
            <div className="grid grid-cols-2 gap-3">
              <InputField label="Max Posts"    type="number" value={fbPosts}
                onChange={e => setFbPosts(Number(e.target.value))}    placeholder="20"  />
              <InputField label="Max Comments" type="number" value={fbComments}
                onChange={e => setFbComments(Number(e.target.value))} placeholder="200" />
            </div>
            <GoldButton onClick={() => scrapeApify("/scrape/facebook/auto", {
              page_url: fbUrl, max_posts: fbPosts, max_comments: fbComments,
            })} disabled={loading}>
              {loading
                ? <><RefreshCw className="w-4 h-4 animate-spin" />Scraping…</>
                : <><Play className="w-4 h-4" />Start Scrape</>}
            </GoldButton>
          </ScraperForm>
        </GoldCard>
      )}

      {/* Instagram */}
      {activeTab === "instagram" && (
        <GoldCard className="p-5">
          <GoldCardHeader title="Instagram Scraper" subtitle="Scrape posts and comments from an Instagram account" />
          <ScraperForm>
            <InputField label="Profile URL" value={igUrl} onChange={e => setIgUrl(e.target.value)}
              placeholder="https://www.instagram.com/tarajistore19/" readOnly />
            <div className="grid grid-cols-2 gap-3">
              <InputField label="Max Posts"    type="number" value={igPosts}
                onChange={e => setIgPosts(Number(e.target.value))}    placeholder="20"  />
              <InputField label="Max Comments" type="number" value={igComments}
                onChange={e => setIgComments(Number(e.target.value))} placeholder="200" />
            </div>
            <GoldButton onClick={() => scrapeApify("/scrape/instagram/auto", {
              page_url: igUrl, max_posts: igPosts, max_comments: igComments,
            })} disabled={loading}>
              {loading
                ? <><RefreshCw className="w-4 h-4 animate-spin" />Scraping…</>
                : <><Play className="w-4 h-4" />Start Scrape</>}
            </GoldButton>
          </ScraperForm>
        </GoldCard>
      )}

      {/* TikTok */}
      {activeTab === "tiktok" && (
        <GoldCard className="p-5">
          <GoldCardHeader title="TikTok Scraper" subtitle="Scrape videos and comments from a TikTok account" />
          <ScraperForm>
            <InputField label="Profile URL" value={ttUrl} onChange={e => setTtUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@taraji.store" readOnly />
            <div className="grid grid-cols-2 gap-3">
              <InputField label="Max Videos"   type="number" value={ttVideos}
                onChange={e => setTtVideos(Number(e.target.value))}   placeholder="10"  />
              <InputField label="Max Comments" type="number" value={ttComments}
                onChange={e => setTtComments(Number(e.target.value))} placeholder="200" />
            </div>
            <GoldButton onClick={() => scrapeApify("/scrape/tiktok/auto", {
              page_url: ttUrl, max_videos: ttVideos, max_comments: ttComments,
            })} disabled={loading}>
              {loading
                ? <><RefreshCw className="w-4 h-4 animate-spin" />Scraping…</>
                : <><Play className="w-4 h-4" />Start Scrape</>}
            </GoldButton>
          </ScraperForm>
        </GoldCard>
      )}
    </PageLayout>
  );
};

export default ScrapingPage;
