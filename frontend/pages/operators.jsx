import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/ui/PageLayout";
import {
  PageHeader, GoldCard, GoldCardHeader, GoldTable, GoldTr, GoldTd,
  GoldButton, CancelButton, InputField, UserAvatar, AlertBox,
  GoldDialogBase, DeleteInfoCard, DangerButton, RoleBadge,
} from "@/components/ui/gold";
import { Trash2, X, Check, UserPlus, AlertTriangle, User, Pencil, KeyRound, Key, Send } from "lucide-react";
import { parseApiError } from "@/lib/parseError";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const OperatorsPage = () => {
  const { isAuthenticated, isAuthReady, userRole } = useAuth();
  const router = useRouter();
  const role = userRole || (typeof window !== "undefined" ? localStorage.getItem("est-role") : null);

  const [allUsers, setAllUsers]   = useState([]);
  const [userStats, setUserStats] = useState({});
  const [isAdding, setIsAdding]   = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSendToken, setIsSendToken] = useState(false);
  const [toDelete, setToDelete]   = useState(null);
  const [toEdit, setToEdit]       = useState(null);
  const [form, setForm]   = useState({ name:"", email:"", username:"", password:"", role:"operator" });
  const [edit, setEdit]   = useState({ name:"", email:"", newPassword:"", confirmPassword:"" });
  const [apifyToken, setApifyToken] = useState("");
  const [tokenSent, setTokenSent] = useState(false);
  const [error, setError]         = useState("");
  const [editError, setEditError] = useState("");

  const getToken = () => typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
  const operators = allUsers; // already filtered to operators only

  const fetchAll = async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/users`, { headers: { Authorization: `Bearer ${getToken()}` } });
      const data = await res.json();
      const users = Array.isArray(data) ? data : data?.users || [];
      setAllUsers(users.filter(u => u.role === "operator"));

      // Fetch per-user stats
      const statsMap = {};
      await Promise.all(users.map(async u => {
        try {
          const r = await fetch(`${API_BASE}/auth/users/${u.username}/stats`, { headers: { Authorization: `Bearer ${getToken()}` } });
          if (r.ok) statsMap[u.username] = await r.json();
        } catch {}
      }));
      setUserStats(statsMap);
    } catch {}
  };

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) { router.replace("/"); return; }
    if (!role) return;
    if (role.toLowerCase() !== "admin") { router.replace("/dashboard"); return; }
    // Load saved apify token
    const saved = localStorage.getItem("admin-apify-token");
    if (saved) setApifyToken(saved);
    fetchAll();
  }, [isAuthenticated, isAuthReady, role, router]);

  if (!isAuthReady || !isAuthenticated) return null;
  if (role && role.toLowerCase() !== "admin") return null;

  const reset = () => {
    setIsAdding(false); setIsDeleting(false); setIsEditing(false); setIsSendToken(false);
    setToDelete(null); setToEdit(null);
    setForm({ name:"", email:"", username:"", password:"", role:"operator" });
    setEdit({ name:"", email:"", newPassword:"", confirmPassword:"" });
    setError(""); setEditError(""); setTokenSent(false);
  };

  const handleSave = async () => {
    setError("");
    if (!form.username || !form.password) { setError("Username and password are required"); return; }
    try {
      const res = await fetch(`${API_BASE}/auth/register`, { method:"POST", headers:{ "Content-Type":"application/json", Authorization:`Bearer ${getToken()}` }, body:JSON.stringify(form) });
      if (!res.ok) { const d = await res.json(); throw new Error(parseApiError(d)); }
      await fetchAll(); reset();
    } catch (err) { setError(err.message); }
  };

  const handleEditSave = async () => {
    setEditError("");
    if (edit.newPassword && edit.newPassword !== edit.confirmPassword) { setEditError("Passwords do not match"); return; }
    try {
      const payload = { name:edit.name, email:edit.email };
      if (edit.newPassword) payload.password = edit.newPassword;
      const res = await fetch(`${API_BASE}/auth/users/${toEdit.username}`, { method:"PUT", headers:{ "Content-Type":"application/json", Authorization:`Bearer ${getToken()}` }, body:JSON.stringify(payload) });
      if (!res.ok) { const d = await res.json(); throw new Error(parseApiError(d)); }
      await fetchAll(); reset();
    } catch (err) { setEditError(err.message); }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await fetch(`${API_BASE}/auth/users/${toDelete.username}`, { method:"DELETE", headers:{ Authorization:`Bearer ${getToken()}` } });
      await fetchAll(); reset();
    } catch {}
  };

  // Save apify token to localStorage so operators can read it
  const handleSendToken = () => {
    if (!apifyToken.trim()) return;
    localStorage.setItem("admin-apify-token", apifyToken.trim());
    // Also store with a shared key operators will read
    localStorage.setItem("shared-apify-token", apifyToken.trim());
    setTokenSent(true);
    setTimeout(() => setIsSendToken(false), 1500);
  };

  return (
    <PageLayout maxWidth="1200px">
      <PageHeader
        title="Operators"
        subtitle="Manage team access, distribute the Apify token, and monitor activity."
        action={
          <div className="flex gap-2">
            <button onClick={() => setIsSendToken(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold text-[0.8rem] cursor-pointer border transition-colors duration-150 text-[#C8972A] hover:bg-[rgba(200,151,42,0.1)]"
              style={{ background:"rgba(200,151,42,.06)", border:"1px solid rgba(200,151,42,.3)" }}>
              <Key size={14} /> Set Apify Token
            </button>
            <GoldButton onClick={() => { setIsAdding(true); setError(""); }}>
              <UserPlus size={15} /> Add Operator
            </GoldButton>
          </div>
        }
      />

      {/* Apify token status */}
      {localStorage.getItem("shared-apify-token") && (
        <div className="mb-4 px-4 py-2.5 rounded-lg flex items-center gap-2 text-[0.8rem]"
          style={{ background:"rgba(200,151,42,.06)", border:"1px solid rgba(200,151,42,.2)" }}>
          <Key size={13} className="text-[#C8972A]" />
          <span className="text-[rgba(240,237,232,0.6)]">Apify token is set and available to all operators.</span>
          <span className="ml-auto text-[rgba(200,151,42,0.5)] font-mono text-[0.72rem]">
            {localStorage.getItem("shared-apify-token").slice(0, 12)}...
          </span>
        </div>
      )}

      {/* Users table */}
      <GoldCard>
        <GoldCardHeader title="Operators" subtitle={`${allUsers.length} operator${allUsers.length !== 1 ? "s" : ""}`} />
        <GoldTable headers={[{ label:"Member" }, { label:"Email" }, { label:"Role" }, { label:"Scraped", align:"right" }, { label:"Analyzed", align:"right" }, { label:"Actions", align:"right" }]}>
          {allUsers.length === 0 ? (
            <tr><td colSpan={6} className="p-12 text-center text-[rgba(240,237,232,0.3)] text-[0.875rem]">No users yet.</td></tr>
          ) : allUsers.map((op, idx) => {
            const s = userStats[op.username] || {};
            return (
            <GoldTr key={op.username} delay={0.1 + idx * 0.05}>
              <GoldTd>
                <div className="flex items-center gap-2.5">
                  <UserAvatar icon={<User size={15} color="rgba(200,151,42,.6)" />} index={idx} />
                  <div>
                    <p className="font-semibold text-[rgba(240,237,232,0.9)] leading-tight">{op.username}</p>
                    {op.name && <p className="text-[0.75rem] text-[rgba(240,237,232,0.35)] mt-px">{op.name}</p>}
                  </div>
                </div>
              </GoldTd>
              <GoldTd className="text-[rgba(240,237,232,0.5)]">{op.email || "—"}</GoldTd>
              <GoldTd><RoleBadge role={op.role} /></GoldTd>
              <GoldTd className="text-right font-bold text-[#93c5fd]">{s.scraped ?? "—"}</GoldTd>
              <GoldTd className="text-right font-bold text-[#4ade80]">{s.analyzed ?? "—"}</GoldTd>
              <GoldTd className="text-right">
                <div className="inline-flex gap-1.5">
                  <button onClick={() => { setToEdit(op); setEdit({ name:op.name||"", email:op.email||"", newPassword:"", confirmPassword:"" }); setEditError(""); setIsEditing(true); }}
                    className="inline-flex items-center gap-1 px-2.5 py-[5px] rounded-[7px] text-[0.8rem] cursor-pointer transition-colors duration-150 text-[#E8B84B] hover:bg-[rgba(200,151,42,0.2)]"
                    style={{ background:"rgba(200,151,42,.1)", border:"1px solid rgba(200,151,42,.2)" }}>
                    <Pencil size={13} /> Edit
                  </button>
                  <button onClick={() => { setToDelete(op); setIsDeleting(true); }}
                    className="inline-flex items-center gap-1 px-2.5 py-[5px] rounded-[7px] text-[0.8rem] cursor-pointer transition-colors duration-150 text-[#ff6b6b] hover:bg-[rgba(193,26,23,0.22)]"
                    style={{ background:"rgba(193,26,23,.12)", border:"1px solid rgba(193,26,23,.2)" }}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </GoldTd>
            </GoldTr>
          );})}
        </GoldTable>
      </GoldCard>

      {/* Set Apify Token Dialog */}
      <GoldDialogBase
        open={isSendToken} onClose={reset}
        title="Set Apify Token" titleIcon={<Key size={16} />}
        description="This token will be available to all operators for scraping."
        footer={
          <>
            <CancelButton onClick={reset}><X size={14} /> Cancel</CancelButton>
            <GoldButton onClick={handleSendToken} disabled={!apifyToken.trim()}>
              {tokenSent ? <><Check size={14} /> Saved!</> : <><Send size={14} /> Save & Share</>}
            </GoldButton>
          </>
        }
      >
        <div className="py-2">
          <InputField label="Apify API Token" type="password" value={apifyToken} onChange={e => setApifyToken(e.target.value)} placeholder="apify_api_xxxxxxxxxxxx" />
          <p className="text-[0.75rem] text-[rgba(240,237,232,0.35)] mt-2">
            Operators will automatically use this token when scraping.
          </p>
        </div>
      </GoldDialogBase>

      {/* Add Dialog */}
      <GoldDialogBase open={isAdding} onClose={reset} title="Add New Operator"
        description="Fill in the details below to create a new account."
        footer={<><CancelButton onClick={reset}><X size={14} /> Cancel</CancelButton><GoldButton onClick={handleSave}><Check size={14} /> Save Operator</GoldButton></>}>
        <div className="flex flex-col gap-3.5 py-2">
          {[["Name","text","name","Full name"],["Email","email","email","Email address"],["Username","text","username","Username"],["Password","password","password","Password"]].map(([label,type,key,ph]) => (
            <InputField key={key} label={label} type={type} value={form[key]} onChange={e => setForm({...form,[key]:e.target.value})} placeholder={ph} />
          ))}          {error && <AlertBox type="error">{error}</AlertBox>}
        </div>
      </GoldDialogBase>

      {/* Edit Dialog */}
      <GoldDialogBase open={isEditing} onClose={reset} title="Edit Operator" titleIcon={<Pencil size={16} />}
        description={<>Updating <strong className="text-[rgba(240,237,232,0.7)]">{toEdit?.username}</strong></>}
        footer={<><CancelButton onClick={reset}><X size={14} /> Cancel</CancelButton><GoldButton onClick={handleEditSave}><Check size={14} /> Save Changes</GoldButton></>}>
        <div className="flex flex-col gap-3.5 py-2">
          <p className="text-[0.72rem] text-[rgba(200,151,42,0.7)] uppercase tracking-[.06em]">Profile Info</p>
          <InputField label="Name" value={edit.name} onChange={e => setEdit({...edit,name:e.target.value})} placeholder="Full name" />
          <InputField label="Email" type="email" value={edit.email} onChange={e => setEdit({...edit,email:e.target.value})} placeholder="Email address" />
          <div className="pt-3.5" style={{ borderTop:"1px solid rgba(200,151,42,.12)" }}>
            <p className="flex items-center gap-1.5 text-[0.72rem] text-[rgba(200,151,42,0.7)] uppercase tracking-[.06em] mb-2.5">
              <KeyRound size={13} /> Change Password <span className="text-[rgba(240,237,232,0.25)] font-normal normal-case tracking-normal"> — leave blank to keep current</span>
            </p>
            <div className="flex flex-col gap-3">
              <InputField label="New Password" type="password" value={edit.newPassword} onChange={e => setEdit({...edit,newPassword:e.target.value})} placeholder="New password" />
              <InputField label="Confirm Password" type="password" value={edit.confirmPassword} onChange={e => setEdit({...edit,confirmPassword:e.target.value})} placeholder="Confirm new password" />
            </div>
          </div>
          {editError && <AlertBox type="error">{editError}</AlertBox>}
        </div>
      </GoldDialogBase>

      {/* Delete Dialog */}
      <GoldDialogBase open={isDeleting} onClose={reset} title="Confirm Delete" titleIcon={<AlertTriangle size={18} />}
        titleColor="#ff6b6b" borderColor="rgba(193,26,23,.25)" description="This action cannot be undone."
        footer={<><CancelButton onClick={reset}>Cancel</CancelButton><DangerButton onClick={confirmDelete}><Trash2 size={14} /> Delete</DangerButton></>}>
        {toDelete && <DeleteInfoCard title={toDelete.username} subtitle={toDelete.email} />}
      </GoldDialogBase>
    </PageLayout>
  );
};

export default OperatorsPage;
