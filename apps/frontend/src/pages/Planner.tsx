import { useState } from "react";
import { api } from "../services/api";

const options = {
  category: [["course_promotion","Course promotion"],["educational","Educational"],["coding_tips","Coding tips"],["ai_news","AI news"],["institute_promotion","Institute promotion"],["admission_campaign","Admission campaign"]],
  platform: [["instagram","Instagram"],["youtube","YouTube"],["website","Website"]],
  language: [["Hindi","Hindi"],["English","English"],["Hinglish","Hinglish"]],
  duration: [["15","15 sec"],["30","30 sec"],["45","45 sec"],["60","60 sec"]],
  tone: [["educational","Educational"],["professional","Professional"],["energetic","Energetic"],["promotional","Promotional"],["inspirational","Inspirational"]],
  audience: [["school_students","School students"],["college_students","College students"],["working_professionals","Working professionals"],["beginners","Beginners"]]
};

type Result = { id: string; provider: string; mode: string; title: string; hook: string; idea: string; script: string; scenes: Array<{order:number;visual:string;voiceover:string;onscreenText:string}>; voiceoverText:string; caption:string; hashtags:string[]; cta:string };

export default function Planner() {
  const [form, setForm] = useState({ category:"course_promotion", platform:"instagram", language:"Hinglish", duration:"30", tone:"educational", audience:"beginners" });
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(undefined);
    try {
      const generated = await api<Result>("/content/generate", {
        method: "POST",
        body: JSON.stringify({ ...form, duration: Number(form.duration) })
      });
      setResult(generated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">AI Content Planner</h1>
      <p className="mt-1 text-slate-500">Create a structured content brief for your marketing team.</p>
      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-xl border bg-white p-5 shadow-sm lg:grid-cols-3">
        {Object.entries(options).map(([key, values]) => (
          <label key={key} className="text-sm font-medium capitalize">{key.replace(/_/g, " ")}
            <select className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" value={(form as Record<string,string>)[key]} onChange={(e) => setForm({...form,[key]:e.target.value})}>
              {values.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        ))}
        <div className="lg:col-span-3"><button disabled={loading} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white disabled:opacity-60">{loading ? "Generating…" : "Generate content plan"}</button></div>
      </form>
      {error && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{error}</div>}
      {result && <PlanResult result={result} />}
    </div>
  );
}

function PlanResult({ result }: { result: Result }) {
  return (
    <section className="mt-6 rounded-xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{result.title}</h2><span className={`rounded-full px-3 py-1 text-xs ${result.mode === "real" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{result.provider} · {result.mode}</span></div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Block title="Idea & hook"><p>{result.idea}</p><p className="mt-2 font-medium">{result.hook}</p></Block>
        <Block title="Script"><p className="whitespace-pre-wrap">{result.script}</p></Block>
        <Block title="Voiceover"><p>{result.voiceoverText}</p></Block>
        <Block title="Caption & CTA"><p>{result.caption}</p><p className="mt-2 font-medium">{result.cta}</p><p className="mt-2 text-indigo-600">{result.hashtags.join(" ")}</p></Block>
      </div>
      <Block title="Scenes"><div className="mt-2 space-y-3">{result.scenes?.map((scene) => <div key={scene.order} className="rounded-lg bg-slate-50 p-3"><b>Scene {scene.order}</b><p>{scene.visual}</p><p className="text-sm text-slate-600">{scene.voiceover}</p></div>)}</div></Block>
    </section>
  );
}
function Block({title,children}:{title:string;children:React.ReactNode}) { return <div><h3 className="mb-2 font-bold">{title}</h3><div className="text-sm leading-6 text-slate-700">{children}</div></div>; }
