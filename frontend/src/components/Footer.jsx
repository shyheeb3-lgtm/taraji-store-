import Image from "next/image";

const items = [
  { type: "text", content: "DAWLA", color: "#C8972A" },
  { type: "logo" },
  { type: "text", content: "TARAJI", color: "#C11A17" },
  { type: "logo" },
  { type: "text", content: "DAWLA", color: "#C8972A" },
  { type: "logo" },
  { type: "text", content: "TARAJI", color: "#C11A17" },
  { type: "logo" },
  { type: "text", content: "DAWLA", color: "#C8972A" },
  { type: "logo" },
  { type: "text", content: "TARAJI", color: "#C11A17" },
  { type: "logo" },
];

const MarqueeItem = ({ item }) => {
  if (item.type === "logo") {
    return (
      <div className="relative w-[90px] h-[32px] shrink-0 mx-6">
        <Image src="/taraji-store.png" alt="Taraji Store" fill className="object-contain" />
      </div>
    );
  }
  return (
    <span
      className="shrink-0 text-[1.6rem] font-black tracking-[.15em] mx-6 select-none"
      style={{
        color: "transparent",
        WebkitTextStroke: `1.5px ${item.color}`,
        fontFamily: "inherit",
        opacity: 0.85,
      }}
    >
      {item.content}
    </span>
  );
};

const Footer = () => (
  <footer
    className="w-full overflow-hidden py-3 shrink-0"
    style={{
      borderTop: "1px solid rgba(200,151,42,0.15)",
      background: "rgba(10,12,15,0.95)",
    }}
  >
    <style>{`
      @keyframes marquee {
        0%   { transform: translateX(0); }
        100% { transform: translateX(-50%); }
      }
      .marquee-track {
        display: flex;
        align-items: center;
        width: max-content;
        animation: marquee 18s linear infinite;
      }
      .marquee-track:hover { animation-play-state: paused; }
    `}</style>

    <div className="marquee-track">
      {/* duplicate for seamless loop */}
      {[...items, ...items].map((item, i) => (
        <MarqueeItem key={i} item={item} />
      ))}
    </div>
  </footer>
);

export default Footer;
