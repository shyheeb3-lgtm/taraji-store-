import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/router";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/ui/PageLayout";
import {
  PageHeader, GoldCard, FilterSelect, SearchInput,
  LoadingState, ErrorMessage, Pagination,
} from "@/components/ui/gold";
import { Textarea } from "@/components/ui/textarea";
import {
  ExternalLink, MessageCircle, Heart, Share2, ShoppingBag,
  RefreshCw, ChevronDown, ChevronUp, Sparkles, Trash2,
  Copy, Check, Pencil, Save, X,
} from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
const GOLD     = "#C8972A";
const GOLD_L   = "#E8B84B";

const SOURCE_STYLES = {
  facebook:  { color: "#1877f2", bg: "rgba(24,119,242,.1)",   border: "rgba(24,119,242,.25)"  },
  instagram: { color: "#e1306c", bg: "rgba(225,48,108,.1)",   border: "rgba(225,48,108,.25)"  },
  tiktok:    { color: "#ffffff", bg: "rgba(255,255,255,.06)", border: "rgba(255,255,255,.18)"  },
};

const SENTIMENT = {
  positive: { bg: "rgba(34,197,94,.12)",  border: "rgba(34,197,94,.3)",  color: "#4ade80" },
  negative: { bg: "rgba(193,26,23,.12)",  border: "rgba(193,26,23,.3)",  color: "#ff6b6b" },
  neutral:  { bg: "rgba(200,151,42,.1)",  border: "rgba(200,151,42,.25)", color: GOLD_L   },
};

// ── Tiny atoms ────────────────────────────────────────────────────────────────

const SourceBadge = ({ source }) => {
  const s = SOURCE_STYLES[source] || SOURCE_STYLES.facebook;
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[0.68rem] font-semibold capitalize"
      style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.color }}>
      {source}
    </span>
  );
};

const SentimentBadge = ({ sentiment }) => {
  if (!sentiment) return null;
  const s = SENTIMENT[sentiment];
  return (
    <span className="text-[0.65rem] font-semibold px-1.5 py-0.5 rounded capitalize"
      style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.color }}>
      {sentiment}
    </span>
  );
};

const StatPill = ({ icon, value, color = "rgba(240,237,232,0.4)" }) => (
  <span className="inline-flex items-center gap-1 text-[0.7rem]" style={{ color }}>
    {icon}{value ?? 0}
  </span>
);

const IconBtn = ({ onClick, title, children, danger = false, disabled = false }) => (
  <button onClick={onClick} title={title} disabled={disabled}
    className="inline-flex items-center justify-center w-7 h-7 rounded-md cursor-pointer transition-colors border-none"
    style={{
      background: danger ? "rgba(193,26,23,.1)" : "rgba(200,151,42,.07)",
      color:      danger ? "#ff6b6b"            : "rgba(200,151,42,.7)",
      opacity:    disabled ? 0.5 : 1,
      cursor:     disabled ? "not-allowed" : "pointer",
    }}>
    {children}
  </button>
);

// ── AI Suggestions inline panel ───────────────────────────────────────────────

const AIPanel = ({ comment, getToken, onUpdated }) => {
  const [local, setLocal]           = useState(comment);
  const [loading, setLoading]       = useState(false);
  const [editing, setEditing]       = useState(false);
  const [editVal, setEditVal]       = useState("");
  const [copied, setCopied]         = useState(false);
  const [err, setErr]               = useState("");

  useEffect(() => { setLocal(comment); setEditing(false); setErr(""); }, [comment?.id]);

  const analyse = async () => {
    setLoading(true); setErr("");
    try {
      const res = await fetch(`${API_BASE}/analysis/comment/${local.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({}),
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail || "Failed"); }
      const { result: r } = await res.json();
      const updated = {
        ...local,
        sentiment: r.sentiment, sentiment_score: r.sentiment_score,
        classification: r.classification, confidence: r.confidence,
        suggested_reply: r.suggested_reply, language: r.language,
        status: "analyzed",
      };
      setLocal(updated);
      onUpdated?.(updated);
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  };

  const copy = () => {
    navigator.clipboard.writeText(local.suggested_reply || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const saveEdit = () => {
    const updated = { ...local, suggested_reply: editVal };
    setLocal(updated);
    onUpdated?.(updated);
    setEditing(false);
  };

  const hasSuggestion = local?.suggested_reply?.trim();

  return (
    <div className="mt-2 rounded-lg overflow-hidden"
      style={{ border: "1px solid rgba(200,151,42,.12)", background: "rgba(10,12,18,.5)" }}>

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2"
        style={{ borderBottom: "1px solid rgba(200,151,42,.1)" }}>
        <div className="flex items-center gap-1.5">
          <Sparkles size={11} style={{ color: GOLD }} />
          <span className="text-[0.72rem] font-semibold text-[rgba(200,151,42,0.8)]">AI Suggestion</span>
          {local?.classification && (
            <span className="text-[0.62rem] text-[rgba(240,237,232,0.35)] capitalize">{local.classification}</span>
          )}
          {local?.confidence != null && (
            <span className="text-[0.62rem] text-[rgba(240,237,232,0.25)]">{Math.round(local.confidence * 100)}%</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {hasSuggestion && !editing && (
            <>
              <IconBtn onClick={() => { setEditVal(local.suggested_reply); setEditing(true); }} title="Edit">
                <Pencil size={11} />
              </IconBtn>
              <IconBtn onClick={copy} title="Copy">
                {copied ? <Check size={11} style={{ color: "#4ade80" }} /> : <Copy size={11} />}
              </IconBtn>
            </>
          )}
          <button onClick={analyse} disabled={loading}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[0.68rem] font-semibold border-none cursor-pointer"
            style={{
              background: "linear-gradient(135deg,#C8972A,#E8B84B)",
              color: "#0A0C0F",
              opacity: loading ? 0.7 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}>
            <RefreshCw size={10} className={loading ? "animate-spin" : ""} />
            {loading ? "…" : hasSuggestion ? "Re-analyse" : "Analyse"}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="px-3 py-2.5">
        {editing ? (
          <div className="flex flex-col gap-2">
            <Textarea
              value={editVal}
              onChange={e => setEditVal(e.target.value)}
              className="text-[0.78rem] min-h-[60px] resize-none bg-[rgba(255,255,255,0.04)] text-white rounded-lg"
              style={{ border: "1px solid rgba(200,151,42,.2)" }}
              dir={local?.language === "ar" ? "rtl" : "ltr"}
            />
            <div className="flex gap-1.5 justify-end">
              <button onClick={() => setEditing(false)}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[0.72rem] cursor-pointer"
                style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", color: "rgba(240,237,232,.7)" }}>
                <X size={10} /> Cancel
              </button>
              <button onClick={saveEdit}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[0.72rem] font-bold cursor-pointer border-none"
                style={{ background: "linear-gradient(135deg,#C8972A,#E8B84B)", color: "#0A0C0F" }}>
                <Save size={10} /> Save
              </button>
            </div>
          </div>
        ) : hasSuggestion ? (
          <p className="text-[0.78rem] text-[rgba(240,237,232,0.75)] leading-relaxed"
            dir={local?.language === "ar" ? "rtl" : "ltr"}>
            {local.suggested_reply}
          </p>
        ) : (
          <p className="text-[0.72rem] text-[rgba(240,237,232,0.3)] italic">
            No suggestion yet — click Analyse to generate one.
          </p>
        )}
        {err && <p className="text-[0.68rem] text-[#ff6b6b] mt-1">{err}</p>}
      </div>
    </div>
  );
};

// ── Single comment row ────────────────────────────────────────────────────────

const CommentRow = ({ comment: initial, getToken, onDelete, isAdmin }) => {
  const [comment, setComment]   = useState(initial);
  const [showAI, setShowAI]     = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Delete this comment?")) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API_BASE}/comments/${comment.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (res.ok) onDelete?.(comment.id);
    } catch {}
    finally { setDeleting(false); }
  };

  return (
    <div className="px-5 py-3 border-b border-[rgba(200,151,42,0.06)] last:border-0">
      {/* Comment header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[0.73rem] font-semibold text-[rgba(240,237,232,0.65)]">
            {comment.author || "Unknown"}
          </span>
          <SentimentBadge sentiment={comment.sentiment} />
          {comment.language && (
            <span className="text-[0.6rem] text-[rgba(240,237,232,0.25)] uppercase">{comment.language}</span>
          )}
          {comment.status && comment.status !== "pending" && (
            <span className="text-[0.6rem] px-1.5 py-0.5 rounded capitalize"
              style={{ background: "rgba(200,151,42,.07)", border: "1px solid rgba(200,151,42,.15)", color: "rgba(200,151,42,.6)" }}>
              {comment.status}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[0.6rem] text-[rgba(240,237,232,0.2)]">
            {comment.created_at ? new Date(comment.created_at).toLocaleDateString() : ""}
          </span>
          <IconBtn onClick={() => setShowAI(v => !v)} title="AI Suggestions">
            <Sparkles size={11} style={{ color: showAI ? GOLD : undefined }} />
          </IconBtn>
          {isAdmin && (
            <IconBtn onClick={handleDelete} title="Delete" danger disabled={deleting}>
              <Trash2 size={11} />
            </IconBtn>
          )}
        </div>
      </div>

      {/* Comment text */}
      <p className="mt-1 text-[0.78rem] text-[rgba(240,237,232,0.58)] leading-relaxed"
        dir={comment.language === "ar" ? "rtl" : "ltr"}>
        {comment.text}
      </p>

      {/* AI panel */}
      {showAI && (
        <AIPanel
          comment={comment}
          getToken={getToken}
          onUpdated={updated => setComment(updated)}
        />
      )}
    </div>
  );
};

// ── Post card with inline comments ───────────────────────────────────────────

const PostCard = ({ post: initialPost, getToken, isAdmin }) => {
  const [post, setPost]             = useState(initialPost);
  const [comments, setComments]     = useState([]);
  const [loadingC, setLoadingC]     = useState(true);
  const [textExpanded, setTextExp]  = useState(false);
  const [analysingAll, setAnalAll]  = useState(false);
  const [analyseMsg, setAnalMsg]    = useState("");
  const [page, setPage]             = useState(1);
  const [total, setTotal]           = useState(0);
  const limit = 50;

  const loadComments = useCallback(async (p = 1) => {
    setLoadingC(true);
    try {
      const res = await fetch(
        `${API_BASE}/posts/${post.id}/comments?skip=${(p - 1) * limit}&limit=${limit}`,
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
        setTotal(data.total || 0);
      }
    } catch {}
    finally { setLoadingC(false); }
  }, [post.id]);

  useEffect(() => { loadComments(page); }, [page]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const analyseAll = async () => {
    const pending = comments.filter(c => c.status === "pending" || !c.is_analyzed);
    if (!pending.length) { setAnalMsg("All comments already analysed."); return; }
    setAnalAll(true); setAnalMsg("");
    let done = 0;
    for (const c of pending) {
      try {
        const res = await fetch(`${API_BASE}/analysis/comment/${c.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
          body: JSON.stringify({}),
        });
        if (res.ok) {
          const { result: r } = await res.json();
          setComments(prev => prev.map(x => x.id === c.id
            ? { ...x, sentiment: r.sentiment, classification: r.classification, suggested_reply: r.suggested_reply, confidence: r.confidence, language: r.language, status: "analyzed", is_analyzed: true }
            : x
          ));
          done++;
        }
      } catch {}
      await new Promise(r => setTimeout(r, 4200)); // respect Groq rate limit
    }
    setAnalAll(false);
    setAnalMsg(`Analysed ${done}/${pending.length} comments.`);
  };

  const s = SOURCE_STYLES[post.source] || SOURCE_STYLES.facebook;

  return (
    <div className="rounded-xl overflow-hidden"
      style={{ border: "1px solid rgba(200,151,42,.14)", background: "rgba(18,21,28,.88)" }}>

      {/* ── Post header ── */}
      <div className="px-5 py-4" style={{ borderBottom: "1px solid rgba(200,151,42,.1)", background: s.bg }}>
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <SourceBadge source={post.source} />
          {post.author && (
            <span className="text-[0.75rem] font-semibold text-[rgba(240,237,232,0.6)]">{post.author}</span>
          )}
          {post.has_product && (
            <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold px-1.5 py-0.5 rounded"
              style={{ background: "rgba(34,197,94,.1)", border: "1px solid rgba(34,197,94,.25)", color: "#4ade80" }}>
              <ShoppingBag size={9} /> Product
            </span>
          )}
          <span className="text-[0.62rem] text-[rgba(240,237,232,0.2)] ml-auto">
            {post.imported_at
              ? new Date(post.imported_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : ""}
          </span>
        </div>

        {/* Post text */}
        {post.text ? (
          <div>
            <p className={`text-[0.82rem] text-[rgba(240,237,232,0.7)] leading-relaxed ${!textExpanded && post.text.length > 280 ? "line-clamp-3" : ""}`}>
              {post.text}
            </p>
            {post.text.length > 280 && (
              <button onClick={() => setTextExp(v => !v)}
                className="flex items-center gap-1 mt-1 text-[0.7rem] bg-transparent border-none cursor-pointer"
                style={{ color: "rgba(200,151,42,.6)" }}>
                {textExpanded ? <><ChevronUp size={11} />Less</> : <><ChevronDown size={11} />More</>}
              </button>
            )}
          </div>
        ) : (
          <p className="text-[0.75rem] text-[rgba(240,237,232,0.2)] italic">No text</p>
        )}

        {/* Media preview */}
        {(post.thumbnail_url || post.image_url) && (
          <div className="mt-3 rounded-lg overflow-hidden"
            style={{ border: "1px solid rgba(200,151,42,.12)", maxWidth: 340 }}>
            <a href={post.post_url || post.video_url || "#"} target="_blank" rel="noopener noreferrer"
              className="block relative group">
              <img
                src={post.thumbnail_url || post.image_url}
                alt="Post media"
                className="w-full object-cover"
                style={{ maxHeight: 220, display: "block" }}
                onError={e => { e.currentTarget.style.display = "none"; }}
              />
              {/* Play icon overlay for videos */}
              {post.media_type === "video" && (
                <div className="absolute inset-0 flex items-center justify-center"
                  style={{ background: "rgba(0,0,0,0.35)" }}>
                  <div className="w-12 h-12 rounded-full flex items-center justify-center"
                    style={{ background: "rgba(200,151,42,0.85)" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="#0A0C0F">
                      <polygon points="5,3 19,12 5,21" />
                    </svg>
                  </div>
                </div>
              )}
            </a>
          </div>
        )}

        {/* Stats + link */}
        <div className="flex items-center gap-4 mt-2.5">
          <StatPill icon={<Heart size={11} />}         value={post.likes_count}    color="rgba(225,48,108,.75)" />
          <StatPill icon={<MessageCircle size={11} />} value={total || post.comments_count || 0} color="rgba(200,151,42,.7)" />
          <StatPill icon={<Share2 size={11} />}        value={post.shares_count}   color="rgba(240,237,232,.35)" />
          {post.post_url && (
            <a href={post.post_url} target="_blank" rel="noopener noreferrer"
              className="ml-auto flex items-center gap-1 text-[0.68rem] no-underline"
              style={{ color: "rgba(200,151,42,.5)" }}>
              <ExternalLink size={10} /> View original
            </a>
          )}
        </div>

        {/* Product URL */}
        {post.product_url && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg px-3 py-1.5"
            style={{ background: "rgba(200,151,42,.06)", border: "1px solid rgba(200,151,42,.18)" }}>
            <ShoppingBag size={11} style={{ color: GOLD, flexShrink: 0 }} />
            <a href={post.product_url} target="_blank" rel="noopener noreferrer"
              className="text-[0.72rem] no-underline truncate" style={{ color: GOLD_L }}>
              {post.product_url}
            </a>
          </div>
        )}
      </div>

      {/* ── Comments section header ── */}
      <div className="flex items-center justify-between px-5 py-2.5"
        style={{ borderBottom: "1px solid rgba(200,151,42,.08)", background: "rgba(200,151,42,.02)" }}>
        <div className="flex items-center gap-2">
          <MessageCircle size={13} style={{ color: GOLD }} />
          <span className="text-[0.78rem] font-semibold text-[rgba(240,237,232,0.6)]">
            Comments ({total})
          </span>
          {comments.filter(c => c.status === "pending").length > 0 && (
            <span className="text-[0.65rem] px-1.5 py-0.5 rounded"
              style={{ background: "rgba(200,151,42,.1)", border: "1px solid rgba(200,151,42,.2)", color: GOLD_L }}>
              {comments.filter(c => c.status === "pending").length} pending
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {analyseMsg && (
            <span className="text-[0.68rem] text-[#4ade80]">{analyseMsg}</span>
          )}
          <button onClick={analyseAll} disabled={analysingAll}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[0.72rem] font-semibold border-none cursor-pointer"
            style={{
              background: "linear-gradient(135deg,#C8972A,#E8B84B)",
              color: "#0A0C0F",
              opacity: analysingAll ? 0.7 : 1,
              cursor: analysingAll ? "not-allowed" : "pointer",
            }}>
            <Sparkles size={11} className={analysingAll ? "animate-pulse" : ""} />
            {analysingAll ? "Analysing…" : "Analyse All"}
          </button>
        </div>
      </div>

      {/* ── Comments list ── */}
      {loadingC ? (
        <div className="py-8"><LoadingState message="Loading comments…" /></div>
      ) : comments.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-[0.75rem] text-[rgba(240,237,232,0.2)]">No comments scraped for this post.</p>
        </div>
      ) : (
        <>
          <div>
            {comments.map(c => (
              <CommentRow
                key={c.id}
                comment={c}
                getToken={getToken}
                isAdmin={isAdmin}
                onDelete={id => {
                  setComments(prev => prev.filter(x => x.id !== id));
                  setTotal(t => t - 1);
                }}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <div style={{ borderTop: "1px solid rgba(200,151,42,.08)" }}>
              <Pagination
                page={page} totalPages={totalPages} total={total}
                onPrev={() => setPage(p => Math.max(1, p - 1))}
                onNext={() => setPage(p => Math.min(totalPages, p + 1))}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ── Main page ─────────────────────────────────────────────────────────────────

const PostsPage = () => {
  const { isAuthenticated, isAuthReady, userRole } = useAuth();
  const router   = useRouter();
  const getToken = () => typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
  const isAdmin  = (userRole || (typeof window !== "undefined" ? localStorage.getItem("est-role") : ""))?.toLowerCase() === "admin";

  const [posts, setPosts]           = useState([]);
  const [total, setTotal]           = useState(0);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");
  const [search, setSearch]         = useState("");
  const [sourceFilter, setSource]   = useState("all");
  const [productFilter, setProduct] = useState("all");
  const [page, setPage]             = useState(1);
  const limit = 10;

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) { router.replace("/"); return; }
    fetchPosts();
  }, [isAuthenticated, isAuthReady, sourceFilter, productFilter, page]);

  const fetchPosts = async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ limit: String(limit), skip: String((page - 1) * limit) });
      if (sourceFilter !== "all")  params.set("source", sourceFilter);
      if (productFilter === "yes") params.set("has_product", "true");
      if (productFilter === "no")  params.set("has_product", "false");
      const res = await fetch(`${API_BASE}/posts?${params}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setPosts(data.posts || []);
      setTotal(data.total || 0);
    } catch (e) {
      setError("Failed to load posts — " + e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthReady || !isAuthenticated) return null;

  const totalPages  = Math.max(1, Math.ceil(total / limit));
  const withProduct = posts.filter(p => p.has_product).length;
  const filtered    = posts.filter(p =>
    !search ||
    p.text?.toLowerCase().includes(search.toLowerCase()) ||
    p.author?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <PageLayout>
      <PageHeader
        title="Posts & Comments"
        subtitle={
          <>
            {total} posts ·{" "}
            <span style={{ color: "#4ade80" }}>{withProduct} linked to product</span>
          </>
        }
        action={
          <button onClick={fetchPosts}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg cursor-pointer"
            style={{ background: "rgba(200,151,42,.06)", border: "1px solid rgba(200,151,42,.2)", color: "rgba(200,151,42,.7)" }}>
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 mb-6">
        <SearchInput value={search} onChange={setSearch} placeholder="Search posts…" />
        <FilterSelect
          label="Source"
          value={sourceFilter}
          onChange={v => { setSource(v); setPage(1); }}
          options={["all", "facebook", "instagram", "tiktok"]}
        />
        <FilterSelect
          label="Product"
          value={productFilter}
          onChange={v => { setProduct(v); setPage(1); }}
          options={["all", "yes", "no"]}
        />
      </div>

      <ErrorMessage message={error} />

      {loading ? (
        <GoldCard><LoadingState message="Loading posts…" /></GoldCard>
      ) : filtered.length === 0 ? (
        <GoldCard>
          <p className="text-center text-[0.8rem] text-[rgba(240,237,232,0.25)] py-12">
            No posts found. Run a scrape to import posts.
          </p>
        </GoldCard>
      ) : (
        <>
          <div className="flex flex-col gap-6">
            {filtered.map(post => (
              <PostCard
                key={post.id}
                post={post}
                getToken={getToken}
                isAdmin={isAdmin}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6">
              <GoldCard>
                <Pagination
                  page={page} totalPages={totalPages} total={total}
                  onPrev={() => setPage(p => Math.max(1, p - 1))}
                  onNext={() => setPage(p => Math.min(totalPages, p + 1))}
                />
              </GoldCard>
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
};

export default PostsPage;
