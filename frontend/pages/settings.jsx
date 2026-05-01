import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/ui/PageLayout";
import { PageHeader, GoldButton, InputField, ProfileCard, AlertBox, PasswordCard } from "@/components/ui/gold";
import { Check } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const SettingsPage = () => {
  const { isAuthenticated, isAuthReady, userRole, username } = useAuth();
  const router = useRouter();
  const [password, setPassword]               = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus]                   = useState("");
  const [error, setError]                     = useState("");
  const getToken = () => typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) router.replace("/");
  }, [isAuthenticated, isAuthReady, router]);

  if (!isAuthReady || !isAuthenticated) return null;

  const handleSave = async (e) => {
    e.preventDefault(); setStatus(""); setError("");
    if (!password) { setError("Please enter a new password."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }
    try {
      const res = await fetch(`${API_BASE}/auth/users/${username}/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail || "Failed"); }
      setPassword(""); setConfirmPassword(""); setStatus("Password updated successfully!");
    } catch (err) { setError(err.message || "Failed to update."); }
  };

  return (
    <PageLayout maxWidth="680px">
      <PageHeader title="Settings" subtitle="Manage your account preferences and security." />
      <ProfileCard username={username} userRole={userRole} />
      <PasswordCard onSubmit={handleSave}>
        <InputField label="New Password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter new password" />
        <InputField label="Confirm New Password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Re-enter new password" />
        {error  && <AlertBox type="error">{error}</AlertBox>}
        {status && <AlertBox type="success"><Check size={14} className="inline mr-1" />{status}</AlertBox>}
        <div><GoldButton type="submit"><Check size={14} /> Save Changes</GoldButton></div>
      </PasswordCard>
    </PageLayout>
  );
};

export default SettingsPage;
