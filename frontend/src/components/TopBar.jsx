import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  LayoutDashboard, Newspaper, BarChart3, Database,
  ShoppingBag, Users, Settings, LogOut,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const GOLD = "#C8972A";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/posts",     label: "Posts",     icon: Newspaper       },
  { href: "/reports",   label: "Reports",   icon: BarChart3       },
  { href: "/scraping",  label: "Scraping",  icon: Database        },
  { href: "/products",  label: "Products",  icon: ShoppingBag     },
  { href: "/operators", label: "Operators", icon: Users           },
  { href: "/settings",  label: "Settings",  icon: Settings        },
];

const TopBar = () => {
  const router = useRouter();
  const { logout, userRole, username } = useAuth();

  const role     = userRole || (typeof window !== "undefined" ? localStorage.getItem("est-role") : "");
  const isAdmin  = role?.toLowerCase() === "admin";
  const filtered = navItems.filter(item => item.href !== "/operators" || isAdmin);

  const handleLogout = () => { logout(); router.replace("/"); };

  return (
    <header
      className="sticky top-0 z-30 shrink-0 flex items-center"
      style={{
        background:     "rgba(10,12,15,0.98)",
        borderBottom:   "1px solid rgba(200,151,42,0.18)",
        height:         "56px",
        backdropFilter: "blur(12px)",
      }}
    >
      {/* Logo */}
      <div className="flex items-center px-4 shrink-0"
        style={{ borderRight: "1px solid rgba(200,151,42,0.12)" }}>
        <div className="relative w-[110px] h-[36px]">
          <Image src="/taraji-store.png" alt="Taraji Store" fill className="object-contain" priority />
        </div>
      </div>

      {/* Nav */}
      <nav className="flex items-center flex-1 overflow-x-auto px-2 gap-0.5 scrollbar-none">
        {filtered.map(({ href, label, icon: Icon }) => {
          const active = router.pathname === href;
          return (
            <Link key={href} href={href}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[0.78rem] font-medium no-underline whitespace-nowrap shrink-0 transition-all duration-150"
              style={{
                background:   active ? "rgba(200,151,42,.15)" : "transparent",
                color:        active ? GOLD : "rgba(200,151,42,0.55)",
                borderBottom: active ? `2px solid ${GOLD}` : "2px solid transparent",
              }}>
              <Icon size={13} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* User + logout */}
      <div className="flex items-center gap-2 px-4 shrink-0"
        style={{ borderLeft: "1px solid rgba(200,151,42,0.12)" }}>
        {username && (
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-[0.72rem] font-bold"
              style={{ background: "rgba(200,151,42,.15)", border: "1px solid rgba(200,151,42,.3)", color: GOLD }}>
              {username[0]?.toUpperCase()}
            </div>
            <div className="hidden sm:flex flex-col leading-none">
              <span className="text-[0.72rem] font-semibold text-[rgba(240,237,232,0.7)]">{username}</span>
              <span className="text-[0.62rem] text-[rgba(200,151,42,0.5)] capitalize">{role}</span>
            </div>
          </div>
        )}
        <button onClick={handleLogout} title="Logout"
          className="flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer border-none transition-colors"
          style={{ background: "rgba(193,26,23,.08)", color: "rgba(255,107,107,.7)" }}
          onMouseEnter={e => { e.currentTarget.style.background = "rgba(193,26,23,.2)"; e.currentTarget.style.color = "#ff6b6b"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "rgba(193,26,23,.08)"; e.currentTarget.style.color = "rgba(255,107,107,.7)"; }}>
          <LogOut size={14} />
        </button>
      </div>
    </header>
  );
};

export default TopBar;
