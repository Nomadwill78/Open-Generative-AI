import Link from 'next/link';
import {currentCustomer,supabaseRequest} from '../../../lib/commerce/auth-server';
import {validateCampaignId,CAMPAIGN_TEMPLATES} from '../../../lib/generation/campaign-briefs.mjs';
import {createCampaignProductionKit} from '../../../lib/generation/campaign-production-kit.mjs';
import {initializeProductionKit,saveProductionAsset} from './actions';
export const dynamic='force-dynamic';
export const metadata={title:'Campaign Production Kit | Nomad Creative Studio'};
const input='mt-2 w-full rounded-lg border border-white/25 bg-[#202124] p-3 text-white';
const button='rounded-md bg-[#D4AF37] px-5 py-3 font-semibold text-black';
const kindLabel={'social':'Social post','ad':'Advertisement','image-prompt':'Image brief','video-script':'Video script','email':'Email draft','schedule':'Content calendar'};
export default async function CampaignKitPage({searchParams}){
 const p=await searchParams;
 const notice=p?.notice||'';
 let id=null;
 try{id=validateCampaignId(p?.campaign_id||'');}catch{}
 const enabled=process.env.VERCEL_ENV==='preview'
  && process.env.NOMAD_MOCK_DATABASE_REF==='srybidmpvzgddjvcxugz'
  && process.env.NOMAD_SUPABASE_URL==='https://srybidmpvzgddjvcxugz.supabase.co';
 const customer=await currentCustomer();
 let brief=null,assets=[],brand=null,brandAssets=[],design=null,versions=[],notes=[],error=false;
 if(enabled&&customer&&id)try{
  const uid=encodeURIComponent(customer.user.id);
  const b=await supabaseRequest('/rest/v1/nomad_campaign_briefs?select=id,title,template_id,audience,objective,key_message,call_to_action,channels,tone,status,project_id,brand_id,updated_at&id=eq.'+
    encodeURIComponent(id)+'&user_id=eq.'+uid+'&limit=1',{token:customer.token});
  brief=b?.[0]||null;
  if(brief){
   assets=await supabaseRequest('/rest/v1/nomad_campaign_assets?select=id,asset_key,kind,title,body,channel,day_offset,status,source_brief_updated_at,source_brand_updated_at,source_design_updated_at,version_no,updated_at&campaign_id=eq.'+
    encodeURIComponent(id)+'&user_id=eq.'+uid+'&order=day_offset.asc&limit=20',{token:customer.token});
   if(brief.brand_id){
    const rows=await supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,name,tagline,primary_color,secondary_color,accent_color,typography,voice,audience,approved_message,avoid_phrases,visual_rules,website_url,status,updated_at&id=eq.'+
     encodeURIComponent(brief.brand_id)+'&user_id=eq.'+uid+'&limit=1',{token:customer.token});
    brand=rows?.[0]||null;
    if(brand){
     [brandAssets]=await Promise.all([
      supabaseRequest('/rest/v1/nomad_brand_assets?select=id,title,kind,mime_type,tags,notes,status&brand_id=eq.'+
       encodeURIComponent(brand.id)+'&user_id=eq.'+uid+'&status=eq.active&order=created_at.desc&limit=20',{token:customer.token})
     ]);
     const dk=await supabaseRequest('/rest/v1/nomad_brand_design_kits?select=preset,layout,button_style,background_style,primary_logo_id,alternate_logo_id,updated_at&brand_id=eq.'+
      encodeURIComponent(brand.id)+'&user_id=eq.'+uid+'&limit=1',{token:customer.token});
     design=dk?.[0]||null;
    }
   }
   if(assets.length){
    const keys=assets.map(a=>a.id).filter(x=>/^[0-9a-f-]{36}$/.test(x));
    if(keys.length===assets.length){
     const filter=keys.join(',');
     [versions,notes]=await Promise.all([
      supabaseRequest('/rest/v1/nomad_asset_versions?select=asset_id,version_no,body,status,action,note,created_at&asset_id=in.('+filter+')&user_id=eq.'+uid+'&order=created_at.desc&limit=150',{token:customer.token}),
      supabaseRequest('/rest/v1/nomad_asset_review_notes?select=asset_id,version_no,kind,note,created_at&asset_id=in.('+filter+')&user_id=eq.'+uid+'&order=created_at.desc&limit=150',{token:customer.token})
     ]);
    }
   }
  }
 }catch{error=true;}
 const drafts=brief?createCampaignProductionKit(brief,brand,design):[];
 const stale=brief&&assets.some(a=>
  new Date(a.source_brief_updated_at).getTime()<new Date(brief.updated_at).getTime()
  ||(brand&&(!a.source_brand_updated_at||
   new Date(a.source_brand_updated_at).getTime()<new Date(brand.updated_at).getTime()))
  ||(design&&(!a.source_design_updated_at||
   new Date(a.source_design_updated_at).getTime()<new Date(design.updated_at).getTime()))
 );
 return <main className="min-h-screen bg-[#101113] px-6 py-12 text-white">
  <div className="mx-auto max-w-5xl space-y-7">
   <header className="space-y-3">
    <p className="text-xs font-semibold tracking-[.2em] text-[#D4AF37]">NOMAD CREATIVE STUDIO</p>
    <h1 className="text-3xl font-bold">Campaign Production Kit</h1>
    <nav className="flex gap-5 text-sm"><Link className="underline" href="/campaigns">Campaign workspace</Link><Link className="underline" href="/account">Account</Link><Link className="underline" href="/mock-studio">Mock studio</Link><Link className="underline text-[#D4AF37]" href="/campaigns/review">Creative Review Center</Link>{id&&<Link className="underline text-[#D4AF37]" href={'/campaigns/export?campaign_id='+encodeURIComponent(id)}>Export Center</Link>}</nav>
    <p className="max-w-3xl text-white/70">Eight coordinated deliverable drafts from one saved brief. This version uses original, rule-based templates, not paid AI generation. Review, customize and approve each item before external use.</p>
   </header>
   {!enabled&&<p role="alert" className="rounded border border-yellow-500/50 p-4">Production kits are available only in the protected sandbox Preview. They are disabled in production.</p>}
   {!customer&&<p className="rounded border border-white/20 p-5">Sign in to access your private campaign kit. <Link href="/account" className="text-[#D4AF37] underline">Open account</Link></p>}
   {customer&&!id&&<p role="alert">Select a saved campaign from your <Link href="/campaigns" className="underline">workspace</Link> to start a kit.</p>}
   {error&&<p role="alert" className="rounded border border-red-500/50 p-4">Unable to load your campaign. No records were modified.</p>}
   {notice==='created'&&<p role="status" className="rounded border border-green-500/50 p-4">Production kit saved to your workspace. Existing edits were preserved.</p>}
   {notice==='saved'&&<p role="status" className="rounded border border-green-500/50 p-4">Draft changes saved.</p>}
   {notice==='error'&&<p role="alert" className="rounded border border-yellow-500/50 p-4">The requested change could not be saved. Check your session and try again.</p>}
   {notice==='invalid'&&<p role="alert">Please use 12–3,000 characters and a valid review status.</p>}
   {customer&&id&&!brief&&!error&&enabled&&<p role="alert">Campaign not found or not accessible to this account.</p>}
   {brief&&enabled&&<section className="rounded-xl border border-white/20 bg-[#1D1E21] p-6">
    <p className="text-sm text-[#D4AF37]">{CAMPAIGN_TEMPLATES.find(t=>t.id===brief.template_id)?.name||'Campaign'}</p>
    <h2 className="mt-1 text-2xl font-semibold">{brief.title}</h2>
    <p className="mt-3 text-sm text-white/70">Goal: {brief.objective}</p>
    <p className="mt-2 text-sm text-white/70">Audience: {brief.audience}</p>
    <p className="mt-3 text-xs text-white/55">Deliverables are private drafts. No posts, ads or emails are published, and no supplier credits are charged.</p>
   </section>}
   {brief&&brand&&enabled&&<section className="rounded-xl border border-white/20 p-5">
    <div className="flex flex-wrap items-start justify-between gap-4">
     <div><h2 className="text-lg font-semibold">Brand applied: {brand.name}</h2>
      <p className="mt-2 text-sm text-white/65">Voice: {brand.voice}</p>
      <p className="mt-1 text-sm text-white/65">Typography: {brand.typography}</p></div>
     <div className="flex gap-2">{[brand.primary_color,brand.secondary_color,brand.accent_color].map((c,i)=>
      <span key={i} title={c} className="h-10 w-10 rounded-full border border-white/30" style={{backgroundColor:c}}/>)}</div>
    </div>
    {brand.approved_message&&<p className="mt-3 text-sm text-white/70">Approved messaging: {brand.approved_message}</p>}
    {design&&<p className="mt-2 text-sm text-white/70">Design kit: {design.preset} · {design.layout} · {design.background_style} treatment</p>}
    {brand.avoid_phrases&&<p className="mt-2 text-sm text-white/70">Avoid: {brand.avoid_phrases}</p>}
    <div className="mt-3 flex flex-wrap gap-4 text-sm">
     <Link href={'/brands?brand_id='+encodeURIComponent(brand.id)} className="text-[#D4AF37] underline">Manage brand & assets</Link>
     <Link href={'/brands/kit?brand_id='+encodeURIComponent(brand.id)} className="text-[#D4AF37] underline">Edit Brand Kit Designer</Link>
    </div>
    {brandAssets.length>0&&<div className="mt-5">
     <h3 className="font-medium">Approved creative references ({brandAssets.length})</h3>
     <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {brandAssets.map(a=><a key={a.id} href={'/api/brand-assets/'+encodeURIComponent(a.id)}
       target="_blank" rel="noreferrer" className="rounded-lg border border-white/20 p-3">
       {a.mime_type.startsWith('image/')?<img src={'/api/brand-assets/'+encodeURIComponent(a.id)}
        alt={a.title} className="h-24 w-full object-contain"/>:
        <div className="flex h-24 items-center justify-center text-xs text-white/65">PDF reference</div>}
       <span className="mt-2 block text-xs text-white/80">{a.title}</span>
      </a>)}
     </div>
    </div>}
   </section>}
   {brief&&assets.length===0&&enabled&&<section className="space-y-5">
    <div className="rounded-xl border border-white/20 p-5">
      <h2 className="text-xl font-semibold">Ready-to-customize kit outline</h2>
      <p className="mt-2 text-sm text-white/65">The drafts below are generated locally from your campaign brief. Save your kit to edit and track each deliverable.</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">{drafts.map(a=><li key={a.key} className="rounded-lg border border-white/15 p-3">
       <span className="text-xs text-[#D4AF37]">Day {a.day} · {kindLabel[a.kind]}</span><p className="mt-1 font-medium">{a.title}</p>
      </li>)}</ul>
      <form className="mt-5" action={initializeProductionKit}>
       <input type="hidden" name="campaign_id" value={brief.id}/>
       <button className={button}>Save eight draft deliverables</button>
      </form>
    </div>
   </section>}
   {brief&&assets.length>0&&enabled&&<section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
     <h2 className="text-xl font-semibold">Your deliverables ({assets.length}/8)</h2>
     <div className="flex items-center gap-4">
      <span className="rounded-full border border-white/25 px-3 py-1 text-xs text-white/70">Versioned · private</span>
      <Link className="text-sm font-semibold text-[#D4AF37] underline" href={'/campaigns/export?campaign_id='+encodeURIComponent(brief.id)}>Review exports</Link>
     </div>
    </div>
    {stale&&<p role="status" className="rounded border border-yellow-600/50 p-4 text-sm">The campaign brief or its selected brand has changed since this kit was created. Your existing edits are preserved. Review each draft against the latest brief before approving.</p>}
    {assets.map(a=><article key={a.id} className="rounded-xl border border-white/20 bg-[#1D1E21] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
       <div><p className="text-xs uppercase tracking-wide text-[#D4AF37]">Day {a.day_offset} · {kindLabel[a.kind]} · {a.channel}</p>
        <h3 className="mt-1 text-lg font-semibold">{a.title}</h3></div>
       <span className="rounded-full border border-white/25 px-3 py-1 text-xs capitalize">{a.status}</span>
      </div>
      <form action={saveProductionAsset} className="mt-4 space-y-4">
       <input type="hidden" name="campaign_id" value={brief.id}/>
       <input type="hidden" name="asset_id" value={a.id}/>
       <label className="block text-sm text-white/85">Editable content
        <textarea className={input} name="body" rows={a.kind==='schedule'?11:7} minLength={12} maxLength={3000} defaultValue={a.body} required/>
       </label>
       <label className="block text-sm text-white/85">Revision note or reviewer feedback (optional except when requesting changes or reopening)
        <textarea className={input} name="note" rows={2} maxLength={1200} placeholder="Explain the change, give feedback or record approval conditions"/>
       </label>
       <div className="flex flex-wrap items-center gap-3">
        {a.status!=='approved'&&<button name="review_action" value="save" className={button}>Save draft</button>}
        {a.status==='draft'&&<button name="review_action" value="submit" className="rounded-md border border-[#D4AF37] px-5 py-3 font-semibold text-[#D4AF37]">Submit for review</button>}
        {a.status==='review'&&<button name="review_action" value="approve" className="rounded-md bg-green-700 px-5 py-3 font-semibold text-white">Approve unchanged copy</button>}
        {a.status==='review'&&<button name="review_action" value="request_changes" className="rounded-md border border-red-300 px-5 py-3 text-red-200">Request changes</button>}
        {a.status==='approved'&&<button name="review_action" value="reopen" className="rounded-md border border-yellow-300 px-5 py-3 text-yellow-200">Reopen approved draft</button>}
        <button name="review_action" value="comment" className="rounded-md border border-white/30 px-5 py-3">Leave feedback</button>
       </div>
       <p className="text-xs text-white/55">Review decisions cannot change text at the same time. Submit changed text for review first. Approved content must be reopened with a reason before editing.</p>
      </form>
      <details className="mt-5 rounded-lg border border-white/15 p-4">
       <summary className="cursor-pointer text-sm font-semibold">Revision history · version {a.version_no}</summary>
       <ol className="mt-3 space-y-3 text-sm">
        {versions.filter(v=>v.asset_id===a.id).slice(0,8).map(v=><li key={v.version_no} className="border-b border-white/10 pb-2">
         <strong>v{v.version_no} · {v.action}</strong> <span className="text-white/50">{new Date(v.created_at).toLocaleDateString('en-US',{timeZone:'UTC'})}</span>
         {v.note&&<p className="mt-1 text-white/70">{v.note}</p>}
        </li>)}
       </ol>
       {versions.some(v=>v.asset_id===a.id&&v.body!==a.body)&&
        <section className="mt-5">
         <h4 className="text-sm font-semibold">Compare copy revisions</h4>
         <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-white/20 bg-black/20 p-3">
           <p className="mb-2 text-xs text-yellow-300">Previous distinct copy</p>
           <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words font-sans text-xs text-white/75">{versions.find(v=>v.asset_id===a.id&&v.body!==a.body)?.body}</pre>
          </div>
          <div className="rounded-lg border border-white/20 bg-black/20 p-3">
           <p className="mb-2 text-xs text-green-300">Current copy</p>
           <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words font-sans text-xs text-white/75">{a.body}</pre>
          </div>
         </div>
        </section>}
       <h4 className="mt-4 text-sm font-semibold">Review comments</h4>
       <ul className="mt-2 space-y-2 text-sm">
        {notes.filter(n=>n.asset_id===a.id).slice(0,8).map((n,i)=><li key={n.version_no+'-'+i} className="border-b border-white/10 pb-2">
         <strong>{n.kind.replaceAll('_',' ')}</strong> <span className="text-white/50">v{n.version_no}</span>
         <p className="text-white/70">{n.note}</p>
        </li>)}
        {!notes.some(n=>n.asset_id===a.id)&&<li className="text-white/50">No feedback recorded yet.</li>}
       </ul>
      </details>
     </article>)}
   </section>}
  </div>
 </main>;
}
