import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/router";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import HexCanvas from "@/components/HexCanvas";
import LoginCard from "@/components/LoginCard";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
const inputCls = "bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] text-white rounded-lg focus:border-[rgba(200,151,42,0.5)]";

const VIEW_LOGIN  = "login";
const VIEW_OTP    = "otp";      // enter OTP + new password
const VIEW_OP_MSG = "operator"; // operator contact admin message

const LoginPage = () => {
  const [view, setView]             = useState(VIEW_LOGIN);
  const [username, setUsername]     = useState("");
  const [password, setPassword]     = useState("");
  const [otp, setOtp]               = useState("");
  const [newPass, setNewPass]       = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [error, setError]           = useState("");
  const [info, setInfo]             = useState("");
  const [loading, setLoading]       = useState(false);
  const [mounted, setMounted]       = useState(false);
  const [visible, setVisible]       = useState(false);
  const { login } = useAuth();
  const router    = useRouter();

  useEffect(() => { setMounted(true); setTimeout(() => setVisible(true), 100); }, []);
  if (!mounted) return null;

  const reset = () => { setError(""); setInfo(""); };

  // ── Sign In ──
  const handleLogin = async (e) => {
    e.preventDefault(); reset();
    if (!username || !password) { setError("Please fill in all fields"); return; }
    setLoading(true);
    try {
      await login(username, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err.message || "Invalid username or password");
    } finally { setLoading(false); }
  };

  // ── Forgot — check if admin or operator ──
  const handleForgotCheck = async (e) => {
    e.preventDefault(); reset();
    if (!username) { setError("Please enter your username first"); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/user-role?username=${encodeURIComponent(username)}`);
      const data = await res.json();
      const role = data.role || "operator";
      if (role.toLowerCase() === "admin") {
        // Send OTP directly using username — no email input needed
        const otpRes = await fetch(`${API_BASE}/auth/forgot-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username }),
        });
        const otpData = await otpRes.json();
        if (!otpRes.ok) throw new Error(otpData.detail || "Failed to send OTP");
        setInfo("OTP code sent to your registered email.");
        setView(VIEW_OTP);
      } else {
        setView(VIEW_OP_MSG);
      }
    } catch (err) {
      // If role endpoint doesn't exist, try sending OTP directly
      const otpRes = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      if (otpRes.ok) {
        setInfo("OTP code sent to your registered email.");
        setView(VIEW_OTP);
      } else {
        setError(err.message || "Failed. Please try again.");
      }
    } finally { setLoading(false); }
  };

  // ── Reset password with OTP ──
  const handleResetPassword = async (e) => {
    e.preventDefault(); reset();
    if (!otp || !newPass) { setError("Please fill in all fields"); return; }
    if (newPass !== confirmPass) { setError("Passwords do not match"); return; }
    if (newPass.length < 6) { setError("Password must be at least 6 characters"); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, code: otp, new_password: newPass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to reset password");
      setInfo("Password reset successfully!");
      setTimeout(() => { setView(VIEW_LOGIN); setOtp(""); setNewPass(""); setConfirmPass(""); reset(); }, 1500);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const GoldBtn = ({ loading: l, label, loadingLabel }) => (
    <button type="submit" disabled={l}
      className="w-full py-[11px] mt-2 rounded-lg font-bold text-[0.875rem] border-none cursor-pointer transition-opacity duration-200"
      style={{ background: "linear-gradient(135deg,#C8972A,#E8B84B)", color: "#0A0C0F", opacity: l ? 0.7 : 1 }}>
      {l ? loadingLabel : label}
    </button>
  );

  const BackBtn = () => (
    <button type="button" onClick={() => { setView(VIEW_LOGIN); reset(); }}
      className="w-full text-center text-[0.8rem] text-[rgba(200,151,42,0.5)] hover:text-[#C8972A] bg-transparent border-none cursor-pointer mt-1 transition-colors">
      Back to login
    </button>
  );

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      <HexCanvas />
      <LoginCard visible={visible}>

        {/* Logo */}
        <div className="flex flex-col items-center gap-3 mb-8">
          <div className="relative w-[220px] h-[80px] animate-logo-pulse">
            <Image src="/taraji-store.png" alt="Taraji Store" fill className="object-contain" priority />
          </div>
          <p className="text-[0.8rem] text-[rgba(200,151,42,0.72)] tracking-[.06em] text-center">
            {view === VIEW_LOGIN  && "Welcome to Taraji Store"}
            {view === VIEW_OTP   && "Enter the OTP sent to your email"}
            {view === VIEW_OP_MSG && "Contact your admin"}
          </p>
        </div>

        {/* ── Login ── */}
        {view === VIEW_LOGIN && (
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="username" className="text-[rgba(209,213,219,1)] text-[0.875rem]">Username</Label>
              <Input id="username" value={username} onChange={e => setUsername(e.target.value)} placeholder="admin" autoComplete="username" className={inputCls} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="text-[rgba(209,213,219,1)] text-[0.875rem]">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" className={inputCls} />
            </div>
            {error && <p className="text-[0.875rem] text-[#f87171]">{error}</p>}
            <GoldBtn loading={loading} label="Sign In" loadingLabel="Signing in..." />
            <button type="button"
                onClick={e => { e.preventDefault(); handleForgotCheck(e); }}
                className="w-full text-center text-[0.8rem] text-[rgba(200,151,42,0.5)] hover:text-[#C8972A] bg-transparent border-none cursor-pointer mt-1 transition-colors">
                Forgot password?
              </button>
          </form>
        )}

        {/* ── OTP + new password ── */}
        {view === VIEW_OTP && (
          <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
            {info && <p className="text-[0.875rem] text-[#4ade80] text-center">{info}</p>}
            <div className="flex flex-col gap-1.5">
              <Label className="text-[rgba(209,213,219,1)] text-[0.875rem]">OTP Code</Label>
              <Input value={otp} onChange={e => setOtp(e.target.value)} placeholder="Enter OTP from email" className={inputCls} maxLength={10} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[rgba(209,213,219,1)] text-[0.875rem]">New Password</Label>
              <Input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="••••••••" className={inputCls} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[rgba(209,213,219,1)] text-[0.875rem]">Confirm Password</Label>
              <Input type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} placeholder="••••••••" className={inputCls} />
            </div>
            {error && <p className="text-[0.875rem] text-[#f87171]">{error}</p>}
            <GoldBtn loading={loading} label="Reset Password" loadingLabel="Resetting..." />
            <BackBtn />
          </form>
        )}

        {/* ── Operator contact admin message ── */}
        {view === VIEW_OP_MSG && (
          <div className="flex flex-col gap-5 text-center">
            <div className="rounded-xl p-5" style={{ background:"rgba(200,151,42,0.06)", border:"1px solid rgba(200,151,42,0.2)" }}>
              <p className="text-[1.1rem] mb-2">🔐</p>
              <p className="text-[0.9rem] font-semibold text-[rgba(240,237,232,0.9)] mb-2">
                Forgot your password?
              </p>
              <p className="text-[0.8rem] text-[rgba(240,237,232,0.5)] leading-relaxed">
                As an operator, you cannot reset your password yourself.<br />
                Please contact your <span className="text-[#C8972A] font-semibold">administrator</span> to reset it for you.
              </p>
            </div>
            <BackBtn />
          </div>
        )}

      </LoginCard>
    </div>
  );
};

export default LoginPage;
