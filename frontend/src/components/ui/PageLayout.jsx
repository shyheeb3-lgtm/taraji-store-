import TopBar from "@/components/TopBar";
import Footer from "@/components/Footer";

const PageLayout = ({ children, maxWidth = "1280px" }) => (
  <div className="min-h-screen bg-[#0A0C0F] flex flex-col">
    <TopBar />
    <main className="flex-1 overflow-y-auto">
      <div className="mx-auto p-6" style={{ maxWidth }}>
        {children}
      </div>
    </main>
    <Footer />
  </div>
);

export default PageLayout;
