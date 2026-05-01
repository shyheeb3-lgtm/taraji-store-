// Shared gold design-system primitives

export const GoldDivider = () => (
  <div
    className="h-px my-5 animate-divider-glow"
    style={{ background: "linear-gradient(90deg,transparent,rgba(200,151,42,.35),transparent)" }}
  />
);

export const PageHeader = ({ title, subtitle, action }) => (
  <>
    <div className="flex flex-wrap items-start justify-between gap-4 mb-6 animate-fade-slide-up">
      <div>
        <h1 className="text-[1.4rem] font-extrabold text-[rgba(240,237,232,0.92)] tracking-tight">{title}</h1>
        {subtitle && <p className="text-[0.8rem] text-[rgba(240,237,232,0.38)] mt-[3px]">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
    <GoldDivider />
  </>
);

export const GoldCard = ({ children, className = "", style = {} }) => (
  <div
    className={`rounded-xl animate-card-glow ${className}`}
    style={{ background: "rgba(18,21,28,.85)", border: "1px solid rgba(200,151,42,.14)", ...style }}
  >
    {children}
  </div>
);

export const GoldCardHeader = ({ title, subtitle }) => (
  <div className="px-5 py-4" style={{ borderBottom: "1px solid rgba(200,151,42,.12)" }}>
    <p className="font-semibold text-[rgba(240,237,232,0.85)] text-[0.9rem]">{title}</p>
    {subtitle && <p className="text-[0.75rem] text-[rgba(240,237,232,0.35)] mt-0.5">{subtitle}</p>}
  </div>
);

export const StatCard = ({ icon, label, value, color, delay = 0 }) => (
  <div
    className="rounded-[10px] px-[1.1rem] py-4 animate-stat-pop animate-card-glow"
    style={{
      background: "rgba(18,21,28,.9)",
      border: "1px solid rgba(200,151,42,.12)",
      borderLeft: `3px solid ${color}`,
      animationDelay: `${delay}s`,
    }}
  >
    {icon ? (
      <div className="flex items-center gap-2 mb-2">
        <div className="rounded-[7px] p-[5px] flex bg-[rgba(200,151,42,0.1)]">{icon}</div>
        <span className="text-[0.72rem] text-[rgba(240,237,232,0.4)] uppercase tracking-[.06em]">{label}</span>
      </div>
    ) : (
      <p className="text-[0.72rem] text-[rgba(240,237,232,0.4)] uppercase tracking-[.06em] mb-1">{label}</p>
    )}
    <p className="font-extrabold leading-none" style={{ color, fontSize: icon ? "1.75rem" : "2rem" }}>{value}</p>
  </div>
);

export const GoldTable = ({ headers, children, emptyMessage, colSpan }) => (
  <div className="overflow-x-auto">
    <table className="w-full border-collapse">
      <thead style={{ background: "rgba(200,151,42,.04)", borderBottom: "1px solid rgba(200,151,42,.1)" }}>
        <tr>
          {headers.map(({ label, align = "left" }) => (
            <th
              key={label}
              className="text-[0.72rem] font-semibold text-[rgba(200,151,42,0.65)] uppercase tracking-[.06em] px-4 py-2.5 whitespace-nowrap"
              style={{ textAlign: align }}
            >{label}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

export const GoldTr = ({ children, delay = 0, onClick, selected = false, className = "" }) => (
  <tr
    onClick={onClick}
    className={`animate-row-in transition-colors duration-150 hover:bg-[rgba(200,151,42,0.04)] ${selected ? "bg-[rgba(200,151,42,0.07)]" : ""} ${onClick ? "cursor-pointer" : ""} ${className}`}
    style={{ borderBottom: "1px solid rgba(200,151,42,.06)", animationDelay: `${delay}s` }}
  >
    {children}
  </tr>
);

export const GoldTd = ({ children, className = "" }) => (
  <td className={`px-4 py-3 text-[0.78rem] text-[rgba(240,237,232,0.7)] ${className}`}>{children}</td>
);

export const GoldButton = ({ children, onClick, type = "button", disabled = false, className = "" }) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    className={`inline-flex items-center gap-1.5 px-[18px] py-2 rounded-lg font-bold text-[0.8rem] tracking-[.03em] border-none cursor-pointer animate-pulse-ring transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_6px_24px_rgba(200,151,42,0.5)] active:translate-y-0 disabled:opacity-70 disabled:cursor-not-allowed ${className}`}
    style={{ background: "linear-gradient(135deg,#C8972A,#E8B84B)", color: "#0A0C0F", boxShadow: "0 4px 16px rgba(200,151,42,.3)" }}
  >
    {children}
  </button>
);

export const CancelButton = ({ children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[0.875rem] cursor-pointer text-[rgba(240,237,232,0.7)] transition-colors"
    style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)" }}
  >
    {children}
  </button>
);

export const RoleBadge = ({ role }) =>
  role === "admin" ? (
    <span className="inline-flex items-center px-[9px] py-[2px] rounded-full text-[0.7rem] font-semibold text-[#E8B84B]"
      style={{ background: "rgba(200,151,42,.15)", border: "1px solid rgba(200,151,42,.3)" }}>{role}</span>
  ) : (
    <span className="inline-flex items-center px-[9px] py-[2px] rounded-full text-[0.7rem] font-semibold text-[#93c5fd]"
      style={{ background: "rgba(59,130,246,.12)", border: "1px solid rgba(59,130,246,.25)" }}>{role}</span>
  );

export const FilterSelect = ({ label, value, onChange, options, minWidth = "140px" }) => (
  <select
    value={value}
    onChange={e => onChange(e.target.value)}
    className="h-[38px] px-2.5 rounded-lg text-[0.8rem] cursor-pointer text-[rgba(240,237,232,0.8)]"
    style={{ border: "1px solid rgba(200,151,42,.2)", background: "rgba(18,21,28,.9)", minWidth }}
  >
    {options.map(o => (
      <option key={o} value={o} style={{ background: "#0E1117" }}>
        {o === "all" ? `All ${label}` : o}
      </option>
    ))}
  </select>
);

export const SearchInput = ({ value, onChange, placeholder }) => (
  <div className="relative flex-1 min-w-[200px]">
    <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[rgba(200,151,42,0.5)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
    </svg>
    <input
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full h-[38px] pl-8 pr-3 rounded-lg text-[0.8rem] text-white bg-[rgba(18,21,28,0.9)] outline-none"
      style={{ border: "1px solid rgba(200,151,42,.18)" }}
    />
  </div>
);

export const AIPanelHeader = () => (
  <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid rgba(200,151,42,.1)" }}>
    <svg className="w-3.5 h-3.5 text-[#C8972A]" fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 2L9.09 8.26L2 9.27L7 14.14L5.82 21.02L12 17.77L18.18 21.02L17 14.14L22 9.27L14.91 8.26L12 2Z"/>
    </svg>
    <p className="text-[0.85rem] font-semibold text-[rgba(240,237,232,0.85)]">AI Suggestions</p>
  </div>
);

export const GoldDialogContent = ({ children, borderColor = "rgba(200,151,42,.2)" }) => (
  <div
    className="bg-[#0E1117] rounded-[14px] p-6 flex flex-col gap-4"
    style={{ border: `1px solid ${borderColor}` }}
  >
    {children}
  </div>
);

export const InputField = ({ label, type = "text", value, onChange, placeholder, readOnly = false }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[rgba(240,237,232,0.65)] text-[0.8rem] font-medium">{label}</label>
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      readOnly={readOnly}
      className={`h-10 px-3 rounded-lg text-[0.875rem] text-white outline-none transition-[border-color] duration-150 placeholder:text-[rgba(240,237,232,0.2)] ${readOnly ? "cursor-default opacity-70" : "focus:border-[rgba(200,151,42,0.5)]"}`}
      style={{ background: readOnly ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.05)", border: "1px solid rgba(200,151,42,0.2)" }}
    />
  </div>
);

export const GoldToggleButton = ({ active, onToggle, children }) => (
  <button
    onClick={onToggle}
    className="h-[38px] px-3.5 rounded-lg text-[0.8rem] cursor-pointer transition-all duration-180"
    style={{
      border: `1px solid ${active ? "rgba(200,151,42,.4)" : "rgba(200,151,42,.18)"}`,
      background: active ? "rgba(200,151,42,.12)" : "rgba(18,21,28,.9)",
      color: active ? "#C8972A" : "rgba(240,237,232,.6)",
    }}
  >
    {children}
  </button>
);

export const TabBar = ({ tabs, active, onChange }) => (
  <div className="flex gap-1.5 mb-3">
    {tabs.map(({ key, label }) => (
      <button
        key={key}
        onClick={() => onChange(key)}
        className={`px-4 py-[7px] rounded-lg text-[0.78rem] font-medium border cursor-pointer transition-[background,color] duration-150 ${
          active === key
            ? "bg-[rgba(200,151,42,0.12)] text-[#C8972A] border-[rgba(200,151,42,0.25)]"
            : "bg-transparent text-[rgba(240,237,232,0.4)] border-transparent hover:text-[rgba(240,237,232,0.7)] hover:bg-[rgba(255,255,255,0.04)]"
        }`}
      >
        {label}
      </button>
    ))}
  </div>
);

export const Pagination = ({ page, totalPages, total, onPrev, onNext }) => (
  <div className="flex items-center justify-between px-4 py-2.5" style={{ borderTop: "1px solid rgba(200,151,42,.1)" }}>
    <p className="text-[0.75rem] text-[rgba(240,237,232,0.3)]">Page {page} of {totalPages} — {total} total</p>
    <div className="flex gap-2">
      <button onClick={onPrev} disabled={page === 1} className="px-3 py-1 text-[0.75rem] rounded-md text-[rgba(200,151,42,0.7)] disabled:opacity-40" style={{ border: "1px solid rgba(200,151,42,.2)", background: "rgba(200,151,42,.05)" }}>Prev</button>
      <button onClick={onNext} disabled={page === totalPages} className="px-3 py-1 text-[0.75rem] rounded-md text-[rgba(200,151,42,0.7)] disabled:opacity-40" style={{ border: "1px solid rgba(200,151,42,.2)", background: "rgba(200,151,42,.05)" }}>Next</button>
    </div>
  </div>
);

export const EmptyState = ({ colSpan, message }) => (
  <tr>
    <td colSpan={colSpan} className="p-12 text-center text-[rgba(240,237,232,0.25)] text-[0.875rem]">{message}</td>
  </tr>
);

export const LoadingState = ({ message = "Loading..." }) => (
  <div className="flex items-center justify-center p-16 text-[rgba(240,237,232,0.3)] text-[0.85rem]">{message}</div>
);

export const ErrorMessage = ({ message }) =>
  message ? <p className="text-[0.85rem] text-[#ff6b6b] mb-4">{message}</p> : null;

// ── IconBox ── small rounded icon container
export const IconBox = ({ children, className = "" }) => (
  <div className={`rounded-lg p-2 flex items-center justify-center bg-[rgba(200,151,42,0.1)] ${className}`}>
    {children}
  </div>
);

// ── UserAvatar ── gold circle with initial or icon
export const UserAvatar = ({ initial, icon, size = "md", index = 0 }) => {
  const sz = size === "sm" ? "w-8 h-8 text-[0.8rem]" : "w-[34px] h-[34px] text-[0.85rem]";
  return (
    <div
      className={`${sz} rounded-full flex items-center justify-center font-bold text-[#C8972A] shrink-0`}
      style={{ background: `rgba(200,151,42,${0.08 + index * 0.04})`, border: "1px solid rgba(200,151,42,0.2)" }}
    >
      {icon || initial}
    </div>
  );
};

// ── AlertBox ── colored feedback box
export const AlertBox = ({ type = "error", children }) => {
  const styles = {
    error:   { color: "#ff6b6b", bg: "rgba(193,26,23,.08)",   border: "rgba(193,26,23,.2)" },
    success: { color: "#4ade80", bg: "rgba(34,197,94,.08)",   border: "rgba(34,197,94,.2)" },
    danger:  { color: "#ff6b6b", bg: "rgba(193,26,23,.08)",   border: "rgba(193,26,23,.2)" },
    warning: { color: "#E8B84B", bg: "rgba(200,151,42,.08)",  border: "rgba(200,151,42,.2)" },
  };
  const s = styles[type] || styles.error;
  return (
    <div
      className="rounded-lg px-3 py-2 text-[0.85rem]"
      style={{ color: s.color, background: s.bg, border: `1px solid ${s.border}` }}
    >
      {children}
    </div>
  );
};

// ── SatisfactionBar ── progress bar for team page
export const SatisfactionBar = ({ value }) => (
  <div className="flex items-center justify-end gap-2">
    <div className="w-[60px] h-[5px] rounded-[10px] overflow-hidden bg-[rgba(255,255,255,0.08)]">
      <div
        className="h-full rounded-[10px] transition-[width] duration-800 ease-out"
        style={{
          width: `${value}%`,
          background: value >= 90 ? "#4ade80" : value >= 75 ? "#E8B84B" : "#ff6b6b",
        }}
      />
    </div>
    <span className="text-[rgba(240,237,232,0.75)] font-semibold text-[0.875rem] min-w-[36px]">{value}%</span>
  </div>
);

// ── GoldDialog removed — use GoldDialogBase instead ──

// ── ProfileCard ── user avatar + name + role
export const ProfileCard = ({ username, userRole }) => (
  <GoldCard className="p-5 mb-4 flex items-center gap-4 animate-card-in" style={{ animationDelay: ".05s" }}>
    <div
      className="w-[52px] h-[52px] rounded-full flex items-center justify-center shrink-0 animate-avatar-pulse"
      style={{ background: "linear-gradient(135deg,rgba(200,151,42,.2),rgba(200,151,42,.05))", border: "2px solid rgba(200,151,42,.3)" }}
    >
      {userRole === "admin"
        ? <svg className="w-[22px] h-[22px] text-[#C8972A]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        : <svg className="w-[22px] h-[22px] text-[#C8972A]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
      }
    </div>
    <div>
      <p className="font-bold text-[#E8B84B] text-[1rem]">{username}</p>
      <div className="mt-1"><RoleBadge role={userRole} /></div>
    </div>
  </GoldCard>
);

// ── PasswordCard ── change password form card
export const PasswordCard = ({ onSubmit, children, delay = ".12s" }) => (
  <GoldCard className="p-6 animate-card-in" style={{ animationDelay: delay }}>
    <div className="flex items-center gap-2.5 mb-5">
      <div className="bg-[rgba(200,151,42,0.1)] rounded-lg p-2 flex">
        <svg className="w-4 h-4 text-[#C8972A]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      </div>
      <div>
        <p className="font-semibold text-[rgba(240,237,232,0.85)] text-[0.9rem]">Change Password</p>
        <p className="text-[0.75rem] text-[rgba(240,237,232,0.35)] mt-px">Update your login credentials</p>
      </div>
    </div>
    <form onSubmit={onSubmit} className="flex flex-col gap-4">{children}</form>
  </GoldCard>
);

// ── GoldDialogBase ── styled DialogContent wrapper
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

export const GoldDialogBase = ({ open, onClose, title, titleIcon, description, borderColor = "rgba(200,151,42,.2)", titleColor = "#E8B84B", footer, children }) => (
  <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
    <DialogContent className="rounded-2xl p-0 overflow-hidden" style={{ background: "rgba(10,12,18,0.98)", border: `1px solid ${borderColor}`, boxShadow: "0 24px 80px rgba(0,0,0,0.8), 0 0 40px rgba(200,151,42,0.06)" }}>
      {/* Header */}
      <div className="px-6 pt-6 pb-4" style={{ borderBottom: "1px solid rgba(200,151,42,0.1)" }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[1.05rem] font-bold" style={{ color: titleColor }}>
            {titleIcon}{title}
          </DialogTitle>
          {description && <DialogDescription className="text-[rgba(240,237,232,0.4)] text-[0.82rem] mt-1">{description}</DialogDescription>}
        </DialogHeader>
      </div>
      {/* Body */}
      <div className="px-6 py-4">{children}</div>
      {/* Footer */}
      {footer && (
        <div className="px-6 pb-6 flex justify-end gap-2" style={{ borderTop: "1px solid rgba(200,151,42,0.08)" }}>
          {footer}
        </div>
      )}
    </DialogContent>
  </Dialog>
);

// ── DeleteInfoCard ── red danger info box shown in delete dialogs
export const DeleteInfoCard = ({ title, subtitle }) => (
  <div className="rounded-[10px] px-4 py-3" style={{ background: "rgba(193,26,23,.08)", border: "1px solid rgba(193,26,23,.2)" }}>
    <p className="font-semibold text-[rgba(240,237,232,0.9)]">{title}</p>
    {subtitle && <p className="text-[0.8rem] text-[rgba(240,237,232,0.4)] mt-0.5">{subtitle}</p>}
  </div>
);

// ── DangerButton ── red delete/danger action button
export const DangerButton = ({ children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[0.875rem] font-semibold text-white cursor-pointer border-none"
    style={{ background: "rgba(193,26,23,.85)" }}
  >
    {children}
  </button>
);

// ── AIPanel ── right-side AI suggestions panel card
import AISuggestionsPanel from "@/components/AISuggestionsPanel";

export const AIPanel = ({ item, onReanalyzed, getToken, emptyLabel }) => (
  <GoldCard className="overflow-hidden animate-panel-in" style={{ animationDelay: ".15s" }}>
    <AIPanelHeader />
    <AISuggestionsPanel item={item} onReanalyzed={onReanalyzed} getToken={getToken} emptyLabel={emptyLabel} />
  </GoldCard>
);
