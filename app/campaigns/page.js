import Link from 'next/link';
import {currentCustomer,supabaseRequest} from '../../lib/commerce/auth-server';
import {
 CAMPAIGN_TEMPLATES,CAMPAIGN_CHANNELS,CAMPAIGN_TONES,
 CAMPAIGN_STATUSES
} from '../../lib/generation/campaign-briefs.mjs';
import {saveCampaignBrief} from './actions';

export const dynamic='force-dynamic';
export const metadata={title:'Campaign Workspace | Nomad Creative Studio'};
const input='mt-1 block w-full rounded-md border border-white/25 bg-[#202124] px-3 py-3 text-white';
const button='rounded-md bg-[#D4AF37] px-5 py-3 font-semibold text-black';
const label='block text-sm font-medium text-white/90';
export default async function CampaignsPage({searchParams}){
 const params=await searchParams;
 const notice=params?.notice;
 const requestedId=typeof params?.edit==='string'?params.edit:'';
 const customer=await currentCustomer();
 const enabled=process.env.VERCEL_ENV==='preview'
   && process.env.NOMAD_MOCK_DATABASE_REF==='srybidmpvzgddjvcxugz'
   && process.env.NOMAD_SUPABASE_URL==='https://srybidmpvzgddjvcxugz.supabase.co';
 let campaigns=[],projects=[],brands=[],failed=false;
 if(customer&&enabled)try{
  const uid=encodeURIComponent(customer.user.id);
  [campaigns,projects,brands]=await Promise.all([
   supabaseRequest('/rest/v1/nomad_campaign_briefs?select=id,project_id,brand_id,template_id,title,audience,objective,key_message,call_to_action,channels,tone,status,created_at,updated_at&user_id=eq.'+uid+'&order=updated_at.desc&limit=75',{token:customer.token}),
   supabaseRequest('/rest/v1/nomad_projects?select=id,title&user_id=eq.'+uid+'&order=created_at.desc&limit=100',{token:customer.token}),
   supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,name,status&user_id=eq.'+uid+'&order=updated_at.desc&limit=60',{token:customer.token})
  ]);
 }catch{failed=true;}
 const selected=campaigns.find(c=>c.id===requestedId)||null;
 const defaults=selected||{};
 return <main className="min-h-screen bg-[#101113] px-5 py-12 text-white">
  <div className="mx-auto max-w-6xl space-y-8">
   <div className="flex flex-wrap items-center justify-between gap-4">
    <div><p className="text-xs font-semibold tracking-[.2em] text-[#D4AF37]">NOMAD CREATIVE STUDIO</p>
     <h1 className="mt-2 text-3xl font-bold">Campaign Workspace</h1></div>
    <div className="flex flex-wrap gap-4 text-sm"><Link className="underline" href="/account">My account</Link>
     <Link className="underline" href="/mock-studio">Mock studio</Link><Link className="underline" href="/provider-pricing">Proposed pricing</Link><Link className="underline text-[#D4AF37]" href="/brands">Brand library</Link><Link className="underline text-[#D4AF37]" href="/campaigns/review">Creative Review Center</Link></div>
   </div>
   <p className="max-w-3xl text-white/70">Plan the campaign before generating anything. Capture your audience, campaign goal, main message and calls to action. These are private, editable briefs, not AI-generated content. No supplier API requests, billing or real media generation occur here.</p>
   {!enabled&&<p role="alert" className="rounded-md border border-yellow-500/50 p-4">This workspace is available only in the isolated development Preview. It is disabled for production.</p>}
   {notice==='saved'&&<p role="status" className="rounded-md border border-green-500/50 p-4">Campaign brief saved in your development workspace.</p>}
   {notice==='invalid'&&<p role="alert" className="rounded-md border border-yellow-500/50 p-4">Please complete all fields within their length limits and choose at least one channel.</p>}
   {notice==='error'&&<p role="alert" className="rounded-md border border-red-500/50 p-4">The campaign brief could not be saved. Check your account access and try again.</p>}
   {notice==='disabled'&&<p role="alert" className="rounded-md border border-yellow-500/50 p-4">Campaign editing is disabled outside the isolated Preview.</p>}
   {!customer?<section className="rounded-xl border border-white/20 p-6">
     <p>Sign in with a verified development account to create and edit your own campaign briefs.</p>
     <Link href="/account" className="mt-3 inline-block text-[#D4AF37] underline">Sign in or register</Link>
   </section>:failed?<p role="alert">Campaign storage is currently unavailable. No changes have been made.</p>:enabled&&<>
   <section className="grid gap-4 md:grid-cols-3">
    {CAMPAIGN_TEMPLATES.map(t=><div key={t.id} className="rounded-xl border border-white/20 p-5">
      <h2 className="font-semibold text-[#D4AF37]">{t.name}</h2>
      <p className="mt-2 text-sm text-white/65">{t.description}</p>
     </div>)}
   </section>
   <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
    <section className="space-y-5 rounded-xl border border-white/20 bg-[#1D1E21] p-6">
     <div className="flex items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">{selected?'Edit your campaign':'Create a new campaign'}</h2>
      {selected&&<Link href="/campaigns" className="text-sm text-[#D4AF37] underline">New brief</Link>}
     </div>
     <form key={selected?.id||"new-campaign"} action={saveCampaignBrief} className="space-y-5">
      {selected&&<input type="hidden" name="campaign_id" value={selected.id}/>}
      <label className={label}>Campaign template
       <select name="template_id" defaultValue={defaults.template_id||'small-business'} disabled={Boolean(selected)} className={input}>
        {CAMPAIGN_TEMPLATES.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
       </select>
      </label>
      {selected&&<input type="hidden" name="template_id" value={selected.template_id}/>}
      <label className={label}>Campaign title
       <input className={input} name="title" defaultValue={defaults.title||''} minLength={3} maxLength={140} required placeholder="Spring fundraising appeal / New product launch"/>
      </label>
      <label className={label}>Existing project (optional)
       <select className={input} name="project_id" disabled={Boolean(selected)} defaultValue={defaults.project_id||''}>
        <option value="">Standalone campaign</option>
        {projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
       </select>
      </label>
      <label className={label}>Brand profile (optional)
       <select className={input} name="brand_id" defaultValue={defaults.brand_id||''}>
        <option value="">No brand profile</option>
        {brands.filter(b=>b.status==='active'||b.id===defaults.brand_id).map(b=>
         <option key={b.id} value={b.id}>{b.name}{b.status==='archived'?' (archived)':''}</option>)}
       </select>
       <span className="mt-2 block text-xs text-white/55">The selected brand will guide future campaign-kit drafts. <Link className="underline text-[#D4AF37]" href="/brands">Manage brands</Link></span>
      </label>
      <label className={label}>Target audience
       <textarea className={input} name="audience" rows={3} minLength={8} maxLength={1000} required defaultValue={defaults.audience||''} placeholder="Who should see this campaign and what motivates them?"/>
      </label>
      <label className={label}>Campaign objective
       <textarea className={input} name="objective" rows={3} minLength={8} maxLength={1000} required defaultValue={defaults.objective||''} placeholder="What measurable action or outcome do you need?"/>
      </label>
      <label className={label}>Core message
       <textarea className={input} name="key_message" rows={4} minLength={8} maxLength={1400} required defaultValue={defaults.key_message||''} placeholder="The central value proposition and evidence supporting it."/>
      </label>
      <label className={label}>Call to action
       <input className={input} name="call_to_action" minLength={3} maxLength={350} required defaultValue={defaults.call_to_action||''} placeholder="Donate today / Reserve your place / Presave the single"/>
      </label>
      <fieldset className="space-y-3"><legend className={label}>Distribution channels (choose at least one)</legend>
       <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {CAMPAIGN_CHANNELS.map(c=><label key={c} className="flex items-center gap-2 text-sm capitalize text-white/85">
          <input type="checkbox" name="channels" value={c} defaultChecked={(defaults.channels||[]).includes(c)||(!selected&&c==='instagram')}/>
          {c}</label>)}
       </div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
       <label className={label}>Voice and tone
        <select name="tone" className={input} defaultValue={defaults.tone||'professional'}>
         {CAMPAIGN_TONES.map(t=><option key={t} value={t}>{t[0].toUpperCase()+t.slice(1)}</option>)}
        </select>
       </label>
       <label className={label}>Workflow status
        <select name="status" className={input} defaultValue={defaults.status||'draft'}>
         {CAMPAIGN_STATUSES.map(t=><option key={t} value={t}>{t[0].toUpperCase()+t.slice(1)}</option>)}
        </select>
       </label>
      </div>
      <button className={button} type="submit">{selected?'Save changes':'Save campaign brief'}</button>
     </form>
    </section>
    <section className="space-y-4">
     <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Your campaigns</h2><span className="text-sm text-white/60">{campaigns.length} saved</span></div>
     {campaigns.length===0?<div className="rounded-xl border border-white/20 p-6 text-white/65">No campaigns saved yet. Start with a template and create your first brief.</div>:
      <ul className="space-y-3">{campaigns.map(c=><li key={c.id} className="rounded-xl border border-white/20 p-4">
       <div className="flex flex-wrap items-start justify-between gap-2"><strong>{c.title}</strong><span className="rounded-full border border-white/30 px-2 py-1 text-xs capitalize">{c.status}</span></div>
       <p className="mt-2 line-clamp-2 text-sm text-white/65">{c.objective}</p>
       {c.brand_id&&<p className="mt-1 text-xs text-white/55">Brand: {brands.find(b=>b.id===c.brand_id)?.name||'Archived brand'}</p>}
       <p className="mt-2 text-xs text-[#D4AF37]">{CAMPAIGN_TEMPLATES.find(t=>t.id===c.template_id)?.name||'Campaign'} · {(c.channels||[]).join(', ')}</p>
       <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <Link href={'/campaigns?edit='+encodeURIComponent(c.id)} className="underline">Edit brief</Link>
        <Link href={'/campaigns/kit?campaign_id='+encodeURIComponent(c.id)} className="font-semibold text-[#D4AF37] underline">Open production kit</Link>
       </div>
      </li>)}</ul>}
     <p className="text-sm text-white/55">Campaign status is organizational only. Marking a brief ready does not publish it or initiate an AI job.</p>
    </section>
   </div>
   </>}
  </div>
 </main>;
}
