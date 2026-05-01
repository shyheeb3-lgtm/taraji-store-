const Corner = ({ pos }) => {
  const map = {
    tl: "top-[-1px] left-[-1px] border-t-2 border-l-2 border-[rgba(200,151,42,0.55)] rounded-tl-2xl",
    tr: "top-[-1px] right-[-1px] border-t-2 border-r-2 border-[rgba(200,151,42,0.25)] rounded-tr-2xl",
    bl: "bottom-[-1px] left-[-1px] border-b-2 border-l-2 border-[rgba(200,151,42,0.25)] rounded-bl-2xl",
    br: "bottom-[-1px] right-[-1px] border-b-2 border-r-2 border-[rgba(200,151,42,0.55)] rounded-br-2xl",
  };
  return <div className={`absolute w-[22px] h-[22px] ${map[pos]}`} />;
};

const LoginCard = ({ visible, children }) => (
  <div
    className="relative z-10 w-full max-w-[380px] mx-4 rounded-[18px] px-8 py-10 backdrop-blur-2xl transition-[opacity,transform] duration-600 ease-out"
    style={{
      background: "rgba(12,15,22,0.88)",
      border: "1px solid rgba(200,151,42,0.25)",
      boxShadow: "0 0 0 1px rgba(200,151,42,0.08), 0 32px 80px rgba(0,0,0,0.8), 0 0 60px rgba(200,151,42,0.06), inset 0 1px 0 rgba(200,151,42,0.12)",
      opacity: visible ? 1 : 0,
      transform: visible ? "translateY(0)" : "translateY(28px)",
    }}
  >
    <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
    {children}
  </div>
);

export default LoginCard;
