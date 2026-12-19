import { useEffect, useState } from "react";
import { api } from "../services/api";

type DashboardData = {
  totals: { generated: number; drafts: number; awaitingReview: number; approved: number; published: number };
  recentProjects: Array<{ id: string; title: string; status: string; createdAt: string }>;
};

export default function Dashboard() {
  const [data, setData] = useState<DashboardData>();
  const [error, setError] = useState("");
  useEffect(() => { api<DashboardData>("/dashboard").then(setData).catch((e) => setError(e.message)); }, []);

  if (error) return <Alert message={error} />;
  if (!data) return <p>Loading dashboard…</p>;
  const cards = [
    ["Generated", data.totals.generated], ["Drafts", data.totals.drafts], ["Awaiting review", data.totals.awaitingReview],
    ["Approved", data.totals.approved], ["Published", data.totals.published]
  ];
  return (
    <div>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-1 text-slate-500">Content production overview</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(([label, value]) => <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></div>)}
      </div>
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold">Recent projects</h2>
        {data.recentProjects.length === 0 ? <p className="mt-4 text-sm text-slate-500">No projects yet. Generate one from Content Planner.</p> : (
          <div className="mt-4 divide-y">{data.recentProjects.map((project) => <div key={project.id} className="flex items-center justify-between py-3"><div><p className="font-medium">{project.title}</p><p className="text-xs text-slate-500">{new Date(project.createdAt).toLocaleString()}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{project.status}</span></div>)}</div>
        )}
      </section>
    </div>
  );
}

function Alert({ message }: { message: string }) { return <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{message}</div>; }
