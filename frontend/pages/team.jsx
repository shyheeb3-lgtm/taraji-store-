import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/ui/PageLayout";
import { PageHeader, GoldCard, GoldCardHeader, GoldTable, GoldTr, GoldTd, RoleBadge, UserAvatar } from "@/components/ui/gold";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const TeamPage = () => {
  const { isAuthenticated, isAuthReady } = useAuth();
  const router = useRouter();
  const [operators, setOperators] = useState([]);
  const getToken = () => typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated) { router.replace("/"); return; }
    fetch(`${API_BASE}/auth/users`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then(r => r.json())
      .then(d => setOperators(Array.isArray(d) ? d : Array.isArray(d?.users) ? d.users : []))
      .catch(() => {});
  }, [isAuthenticated, isAuthReady, router]);

  if (!isAuthReady || !isAuthenticated) return null;

  const headers = [{ label: "Member" }, { label: "Username" }, { label: "Role" }, { label: "Email" }];

  return (
    <PageLayout maxWidth="1200px">
      <PageHeader title="Team" subtitle="All registered team members." />

      {/* Team list */}
      <GoldCard>
        <GoldCardHeader title="Team Members" subtitle={`${operators.length} registered account${operators.length !== 1 ? "s" : ""}`} />
        <GoldTable headers={headers}>
          {operators.length === 0 ? (
            <tr><td colSpan={4} className="p-12 text-center text-[rgba(240,237,232,0.3)] text-[0.875rem]">No members found.</td></tr>
          ) : operators.map((op, idx) => (
            <GoldTr key={op.username} delay={0.1 + idx * 0.05}>
              <GoldTd>
                <div className="flex items-center gap-2.5">
                  <UserAvatar initial={op.username.charAt(0).toUpperCase()} index={idx} />
                  <p className="font-semibold text-[rgba(240,237,232,0.9)] text-[0.875rem]">{op.name || op.username}</p>
                </div>
              </GoldTd>
              <GoldTd className="text-[rgba(240,237,232,0.5)]">{op.username}</GoldTd>
              <GoldTd><RoleBadge role={op.role} /></GoldTd>
              <GoldTd className="text-[rgba(240,237,232,0.5)]">{op.email || "—"}</GoldTd>
            </GoldTr>
          ))}
        </GoldTable>
      </GoldCard>
    </PageLayout>
  );
};

export default TeamPage;

