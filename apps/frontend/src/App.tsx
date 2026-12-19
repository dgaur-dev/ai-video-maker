import { NavLink, Route, Routes } from "react-router-dom";
import { LayoutDashboard, WandSparkles, Video, Film, Mic2, Library, Palette, PlugZap, CircleDollarSign } from "lucide-react";
import Dashboard from "./pages/Dashboard";
import Planner from "./pages/Planner";
import VideoEditor from "./pages/VideoEditor";

const nav = [
  ["/", "Dashboard", LayoutDashboard],
  ["/planner", "Content Planner", WandSparkles],
  ["/create", "Create Video", Video],
  ["/footage", "Real Footage Editor", Film],
  ["/voiceovers", "Voiceovers", Mic2],
  ["/library", "Content Library", Library],
  ["/brand", "Brand Settings", Palette],
  ["/providers", "API Providers", PlugZap],
  ["/usage", "Usage & Costs", CircleDollarSign]
] as const;

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      <aside className="bg-ink text-white md:w-64 md:min-h-screen">
        <div className="px-5 py-6 text-lg font-bold">AI Video <span className="text-indigo-400">Maker</span></div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">
          {nav.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${isActive ? "bg-indigo-600" : "text-slate-300 hover:bg-slate-800"}`}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:p-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/editor" element={<VideoEditor />} />
          <Route path="/create" element={<VideoEditor />} />
          <Route path="*" element={<div className="rounded-xl border bg-white p-8"><h1 className="text-xl font-bold">Phase 1 module</h1><p className="mt-2 text-slate-600">This module is planned for a later phase.</p></div>} />
        </Routes>
      </main>
    </div>
  );
}
