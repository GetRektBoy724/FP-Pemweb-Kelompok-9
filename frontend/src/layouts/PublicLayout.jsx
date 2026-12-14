import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Navbar />
      <main id="main-content" tabIndex="-1" className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
