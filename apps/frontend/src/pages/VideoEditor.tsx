import { useEffect, useState } from "react";
import { api } from "../services/api";

type Asset = { id:string; originalName:string; kind:string; relativePath:string; mimeType:string; size:number; createdAt:string };
type Scene = { id:string; title:string; description:string; prompt:string; voiceoverText:string; onscreenText:string; duration:number; assetId?:string; voiceoverAssetId?:string; order:number; status:string };
type Project = { id:string; title:string; status:"draft"|"processing"|"ready_for_review"|"approved"|"exported"|"rejected"; scenes:Scene[]; preset:"instagram_reels"|"youtube_shorts"|"landscape"; voiceover:{provider:"mock"|"elevenlabs";voice:string;language:"Hindi"|"English"|"Hinglish";speed:number}; backgroundMusicAssetId?:string; voiceVolume?:number; musicVolume?:number; subtitlesEnabled?:boolean; outputPath?:string };

const statusLabels:Record<Project["status"],string> = { draft:"Draft", processing:"Processing", ready_for_review:"Ready for review", approved:"Approved", exported:"Exported", rejected:"Draft (rejected)" };

export default function VideoEditor() {
  const [projects,setProjects]=useState<Project[]>([]);
  const [assets,setAssets]=useState<Asset[]>([]);
  const [contents,setContents]=useState<Array<{id:string,title:string}>>([]);
  const [project,setProject]=useState<Project>();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState("");

  async function refresh() {
    const [p,c,a]=await Promise.all([api<Project[]>("/projects"),api<Array<{id:string,title:string}>>("/content"),api<Asset[]>("/media")]);
    setProjects(p); setContents(c); setAssets(a);
  }
  useEffect(()=>{refresh().catch(e=>setError(e.message));},[]);

  async function openProject(id:string){setProject(await api<Project>(`/projects/${id}`));}
  async function create(contentId:string){try{const p=await api<Project>(`/projects/from-content/${contentId}`,{method:"POST"});await refresh();setProject(p);}catch(e){setError(e instanceof Error?e.message:"Could not create project");}}
  async function save(updated:Project){try{setProject(await api<Project>(`/projects/${updated.id}`,{method:"PUT",body:JSON.stringify(updated)}));}catch(e){setError(e instanceof Error?e.message:"Could not save");}}
  async function upload(file:File){
    if(!project)return;
    const form=new FormData();form.append("file",file);form.append("projectId",project.id);
    const response=await fetch("http://localhost:4100/api/media",{method:"POST",body:form});
    if(!response.ok){const body=await response.json();throw new Error(body.error||"Upload failed");}
    await refresh();
  }
  async function sceneAction(path:string,method="POST",body?:unknown){
    if(!project)return;
    setBusy(path);
    try{setProject(await api<Project>(`/projects/${project.id}${path}`,{method,body:body===undefined?undefined:JSON.stringify(body)}));}
    catch(e){setError(e instanceof Error?e.message:"Scene action failed");}
    finally{setBusy("");}
  }
  async function voiceover(scene:Scene){
    if(!project)return;
    setBusy(`voice-${scene.id}`);
    try{
      const result=await api<{assetId:string}>("/providers/voice/generate",{method:"POST",body:JSON.stringify({text:scene.voiceoverText,language:project.voiceover.language,voice:project.voiceover.voice==="default"?undefined:project.voiceover.voice,model:undefined,projectId:project.id,sceneId:scene.id})});
      const updated={...project,scenes:project.scenes.map(s=>s.id===scene.id?{...s,voiceoverAssetId:result.assetId}:s)};
      await save(updated);await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Voiceover failed");}
    finally{setBusy("");}
  }
  async function render(){
    if(!project)return;
    setBusy("render");
    try{setProject(await api<Project>(`/render/${project.id}`,{method:"POST"}));}
    catch(e){setError(e instanceof Error?e.message:"Render failed");}
    finally{setBusy("");}
  }
  async function deleteAsset(asset:Asset){
    if(!confirm(`Delete ${asset.originalName}?`))return;
    await fetch(`http://localhost:4100/api/media/${asset.id}`,{method:"DELETE"});
    await refresh();
  }
  async function clearProjectsAndContent(){
    if(!confirm("Permanently delete all projects and content? Uploaded media and renders will be kept."))return;
    try{
      await api("/projects/all",{method:"DELETE"});
      await api("/content/all",{method:"DELETE"});
      setProject(undefined);
      await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Could not clear projects and content");}
  }

  return <div>
    <div className="flex items-center justify-between">
      <h1 className="text-2xl font-bold">Video Editor</h1>
      <button onClick={clearProjectsAndContent} className="rounded border border-red-300 px-3 py-2 text-sm text-red-700">Clear projects and content</button>
    </div>
    {error&&<div className="mt-4 rounded bg-red-50 p-3 text-red-700">{error}</div>}
    <div className="mt-5 grid gap-5 lg:grid-cols-[260px_1fr]">
      <aside className="rounded-xl border bg-white p-4">
        <h2 className="font-bold">Projects</h2>
        {projects.map(p=><button key={p.id} onClick={()=>openProject(p.id)} className="mt-2 block w-full rounded border px-3 py-2 text-left text-sm">{p.title}<br/><span className="text-xs text-slate-500">{statusLabels[p.status]}</span></button>)}
        <h2 className="mt-5 font-bold">Create from content</h2>
        {contents.map(c=><button key={c.id} onClick={()=>create(c.id)} className="mt-2 block w-full rounded bg-slate-100 px-3 py-2 text-left text-sm">{c.title}</button>)}
      </aside>
      {project?<div className="space-y-5">
        <div className="rounded-xl border bg-white p-4">
          <div className="flex flex-wrap items-center gap-3">
            <b>{project.title}</b><span className="rounded bg-slate-100 px-2 py-1 text-xs">{statusLabels[project.status]}</span>
            <label className="text-sm">Preset<select className="ml-2 rounded border p-2" value={project.preset} onChange={e=>save({...project,preset:e.target.value as Project["preset"]})}><option value="instagram_reels">Instagram Reels 9:16</option><option value="youtube_shorts">YouTube Shorts 9:16</option><option value="landscape">Landscape 16:9</option></select></label>
            <label className="text-sm">Voice provider<select className="ml-2 rounded border p-2" value={project.voiceover.provider} onChange={e=>save({...project,voiceover:{...project.voiceover,provider:e.target.value as Project["voiceover"]["provider"]}})}><option value="mock">Mock / macOS voice</option><option value="elevenlabs">ElevenLabs</option></select></label>
            <label className="text-sm">Voice language<select className="ml-2 rounded border p-2" value={project.voiceover.language} onChange={e=>save({...project,voiceover:{...project.voiceover,language:e.target.value as Project["voiceover"]["language"]}})}><option>Hindi</option><option>English</option><option>Hinglish</option></select></label>
            <span className="text-xs text-slate-500">Voice language config does not translate existing script text. Edit scene voiceover/on-screen text for Hindi or Hinglish.</span>
            <label className="text-sm">Subtitles<input className="ml-2" type="checkbox" checked={Boolean(project.subtitlesEnabled)} onChange={e=>save({...project,subtitlesEnabled:e.target.checked})}/></label>
            <button onClick={()=>sceneAction("/scenes","POST",{})} className="rounded border px-3 py-2">Add scene</button>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-sm">Upload<input className="ml-2" type="file" accept=".mp4,.mov,.jpg,.jpeg,.png,.mp3,.wav,.m4a" onChange={e=>e.target.files?.[0]&&upload(e.target.files[0]).catch(x=>setError(x.message))}/></label>
            <label className="text-sm">Music<select className="ml-2 rounded border p-2" value={project.backgroundMusicAssetId||""} onChange={e=>save({...project,backgroundMusicAssetId:e.target.value||undefined})}><option value="">No music</option>{assets.filter(a=>a.kind==="audio").map(a=><option value={a.id} key={a.id}>{a.originalName}</option>)}</select></label>
            <button onClick={render} disabled={Boolean(busy)} className="rounded bg-indigo-600 px-4 py-2 text-white">{busy==="render"?"Rendering…":"Render MP4"}</button>
            {project.status==="ready_for_review"&&<button onClick={()=>sceneAction("/approve")} className="rounded bg-emerald-600 px-4 py-2 text-white">Approve</button>}
            {project.status==="ready_for_review"&&<button onClick={()=>sceneAction("/reject")} className="rounded border px-4 py-2">Reject</button>}
            {project.status==="approved"&&<button onClick={()=>sceneAction("/exported")} className="rounded border px-4 py-2">Mark exported</button>}
          </div>
          {project.scenes.some(scene => !scene.assetId) && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">Scenes without assigned media use a branded AI Video Maker backdrop. Upload a real photo/video and assign it to the scene if you need human or classroom footage; the app does not synthesize a person from text.</p>}
          {project.outputPath&&<div className="mt-4"><video className="max-h-[520px] w-full rounded bg-black" controls src={`http://localhost:4100/${project.outputPath}`}/><a className="mt-2 inline-block rounded border px-3 py-2" href={`http://localhost:4100/${project.outputPath}`} download>Download MP4</a></div>}
        </div>
        <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
          <div className="space-y-3">
            {[...project.scenes].sort((a,b)=>a.order-b.order).map((scene,index)=>{
              const update=(patch:Partial<Scene>)=>setProject({...project,scenes:project.scenes.map(s=>s.id===scene.id?{...s,...patch}:s)});
              return <div key={scene.id} className="rounded-xl border bg-white p-4">
                <div className="flex items-center justify-between"><b>Scene {index+1}</b><div className="flex gap-2"><button onClick={()=>sceneAction("/scenes/reorder","POST",{sceneId:scene.id,direction:"up"})} disabled={index===0}>↑</button><button onClick={()=>sceneAction("/scenes/reorder","POST",{sceneId:scene.id,direction:"down"})} disabled={index===project.scenes.length-1}>↓</button><button onClick={()=>sceneAction(`/scenes/${scene.id}`, "DELETE")}>Delete</button></div></div>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <label className="text-sm">Title<input className="mt-1 w-full rounded border p-2" value={scene.title} onChange={e=>update({title:e.target.value})}/></label>
                  <label className="text-sm">Duration<input type="number" min="1" className="mt-1 w-full rounded border p-2" value={scene.duration} onChange={e=>update({duration:Number(e.target.value)})}/></label>
                  <label className="text-sm">Description<textarea className="mt-1 w-full rounded border p-2" value={scene.description} onChange={e=>update({description:e.target.value})}/></label>
                  <label className="text-sm">Visual prompt<textarea className="mt-1 w-full rounded border p-2" value={scene.prompt} onChange={e=>update({prompt:e.target.value})}/></label>
                  <label className="text-sm">Voiceover<textarea className="mt-1 w-full rounded border p-2" value={scene.voiceoverText} onChange={e=>update({voiceoverText:e.target.value})}/></label>
                  <label className="text-sm">On-screen text<textarea className="mt-1 w-full rounded border p-2" value={scene.onscreenText} onChange={e=>update({onscreenText:e.target.value})}/></label>
                  <label className="text-sm md:col-span-2">Media<select className="mt-1 w-full rounded border p-2" value={scene.assetId||""} onChange={e=>{
                    const next={...project,scenes:project.scenes.map(s=>s.id===scene.id?{...s,assetId:e.target.value||undefined}:s)};
                    setProject(next);
                    save(next);
                  }}><option value="">No media</option>{assets.map(a=><option value={a.id} key={a.id}>{a.originalName} ({a.kind})</option>)}</select></label>
                </div>
                <div className="mt-3 flex gap-2"><button onClick={()=>save(project)} className="rounded border px-3 py-2">Save</button><button onClick={()=>voiceover(scene)} className="rounded border px-3 py-2" disabled={Boolean(busy)}>Generate voiceover</button><button onClick={()=>sceneAction(`/scenes/${scene.id}/regenerate`)} className="rounded border px-3 py-2">Regenerate scene</button></div>
              </div>
            })}
          </div>
          <aside className="rounded-xl border bg-white p-4"><h2 className="font-bold">Asset Library</h2>{assets.map(a=><div key={a.id} className="mt-3 border-b pb-3 text-sm"><p className="font-medium">{a.originalName}</p><p className="text-xs text-slate-500">{a.mimeType} · {(a.size/1024/1024).toFixed(2)} MB</p>{a.kind==="image"&&<img className="mt-2 max-h-28 w-full object-cover" src={`http://localhost:4100/${a.relativePath}`} alt="" />}{a.kind==="video"&&<video className="mt-2 max-h-28 w-full" controls src={`http://localhost:4100/${a.relativePath}`}/>}<button onClick={()=>deleteAsset(a)} className="mt-2 text-xs text-red-600">Delete</button></div>)}</aside>
        </div>
      </div>:<div className="rounded-xl border bg-white p-8 text-slate-500">Select or create a project to begin.</div>}
    </div>
  </div>;
}
