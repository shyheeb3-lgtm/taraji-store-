import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Copy, Check, RefreshCw, Pencil, Save, X } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

const AISuggestionsPanel = ({ item, onReanalyzed, getToken, endpoint, emptyLabel = "comment" }) => {
  const [copied, setCopied]           = useState(false);
  const [isEditing, setIsEditing]     = useState(false);
  const [editedReply, setEditedReply] = useState("");
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [error, setError]             = useState("");
  const [local, setLocal]             = useState(null);

  useEffect(() => {
    setLocal(item); setIsEditing(false); setEditedReply(""); setError("");
  }, [item?.id]);

  const copy = (text) => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const save = () => { setLocal(p => ({ ...p, suggested_reply: editedReply })); setIsEditing(false); };

  const reanalyze = async () => {
    if (!local?.id) return;
    setIsReanalyzing(true); setError("");
    try {
      const url = endpoint || `${API_BASE}/analysis/comment/${local.id}`;
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` }, body: JSON.stringify({}) });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail || "Failed"); }
      const { result: r } = await res.json();
      const updated = { ...local, sentiment: r.sentiment, sentiment_score: r.sentiment_score, classification: r.classification, confidence: r.confidence, suggested_reply: r.suggested_reply, language: r.language, status: "analyzed" };
      setLocal(updated); onReanalyzed?.(updated);
    } catch (err) { setError(err.message); } finally { setIsReanalyzing(false); }
  };

  if (!local) return (
    <p className="p-4 text-[0.8rem] text-[rgba(240,237,232,0.3)]">
      Select a {emptyLabel} to see AI-generated response suggestions.
    </p>
  );

  const hasSuggestedReply = local.suggested_reply?.trim();
  const infoBox = (label, content) => (
    <div className="rounded-lg px-3 py-2.5" style={{ background: "rgba(255,255,255,.03)", border: "1px solid rgba(200,151,42,.1)" }}>
      <p className="text-[0.7rem] text-[rgba(200,151,42,0.6)] font-semibold mb-1">{label}</p>
      <p className="text-[0.8rem] text-[rgba(240,237,232,0.75)] leading-[1.55]">{content}</p>
    </div>
  );

  return (
    <div className="p-4 flex flex-col gap-3">
      {local.subject && infoBox("Subject", local.subject)}
      {infoBox(local.subject ? "Email Preview" : "Original Comment", local.preview || local.text)}

      {hasSuggestedReply ? (
        <div className="rounded-lg px-3 py-2.5 flex flex-col gap-2" style={{ background: "rgba(200,151,42,.05)", border: "1px solid rgba(200,151,42,.2)" }}>
          <div className="flex items-center justify-between">
            <p className="text-[0.7rem] text-[#C8972A] font-semibold">AI Suggested Reply</p>
            {!isEditing && (
              <div className="flex gap-1">
                <button className="bg-transparent border-none cursor-pointer text-[rgba(200,151,42,0.6)] p-1 rounded-md" onClick={() => { setEditedReply(local.suggested_reply); setIsEditing(true); }}><Pencil className="w-[13px] h-[13px]" /></button>
                <button className="bg-transparent border-none cursor-pointer text-[rgba(200,151,42,0.6)] p-1 rounded-md" onClick={() => copy(local.suggested_reply)}>{copied ? <Check className="w-[13px] h-[13px] text-[#4ade80]" /> : <Copy className="w-[13px] h-[13px]" />}</button>
              </div>
            )}
          </div>
          {isEditing ? (
            <div className="flex flex-col gap-2">
              <Textarea value={editedReply} onChange={e => setEditedReply(e.target.value)} className="text-sm min-h-[80px] resize-none bg-[rgba(255,255,255,0.04)] text-white rounded-lg" style={{ border: "1px solid rgba(200,151,42,.2)" }} dir={local.language === "ar" ? "rtl" : "ltr"} placeholder="Edit the suggested reply..." />
              <div className="flex gap-1.5 justify-end">
                <button onClick={() => setIsEditing(false)} className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[0.75rem] cursor-pointer text-[rgba(240,237,232,0.7)]" style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)" }}><X className="w-[11px] h-[11px]" /> Cancel</button>
                <button onClick={save} className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[0.75rem] font-bold cursor-pointer border-none" style={{ background: "linear-gradient(135deg,#C8972A,#E8B84B)", color: "#0A0C0F" }}><Save className="w-[11px] h-[11px]" /> Save</button>
              </div>
            </div>
          ) : (
            <p className="text-[0.8rem] text-[rgba(240,237,232,0.8)] leading-[1.55]" dir={local.language === "ar" ? "rtl" : "ltr"}>{local.suggested_reply}</p>
          )}
          {local.confidence != null && <p className="text-[0.7rem] text-[rgba(240,237,232,0.3)]">Confidence: {Math.round(local.confidence * 100)}%</p>}
        </div>
      ) : (
        <div className="rounded-lg px-3 py-2.5" style={{ background: "rgba(234,179,8,.05)", border: "1px solid rgba(234,179,8,.2)" }}>
          <p className="text-[0.7rem] text-[#E8B84B] font-semibold mb-1">No AI Suggestion Yet</p>
          <p className="text-[0.78rem] text-[rgba(240,237,232,0.4)]">Click Re-analyse to generate a reply.</p>
        </div>
      )}

      {(local.classification || local.language || local.sentiment_score != null) && (
        <div className="flex gap-1.5 flex-wrap">
          {local.classification && <Badge variant="outline">{local.classification}</Badge>}
          {local.language && <Badge variant="outline">{local.language}</Badge>}
          {local.sentiment_score != null && <Badge variant="outline">Score: {local.sentiment_score}</Badge>}
        </div>
      )}

      <button
        onClick={reanalyze} disabled={isReanalyzing}
        className="flex items-center justify-center gap-1.5 w-full py-[7px] rounded-lg text-[0.78rem]"
        style={{ background: "rgba(200,151,42,.06)", border: "1px solid rgba(200,151,42,.2)", color: "rgba(200,151,42,.8)", cursor: isReanalyzing ? "not-allowed" : "pointer" }}
      >
        <RefreshCw className={`w-[13px] h-[13px] ${isReanalyzing ? "animate-spin" : ""}`} />
        {isReanalyzing ? "Re-analysing..." : `Re-analyse ${emptyLabel === "email" ? "Email" : "Comment"}`}
      </button>
      {error && <p className="text-[0.75rem] text-[#ff6b6b] text-center">{error}</p>}
    </div>
  );
};

export default AISuggestionsPanel;
