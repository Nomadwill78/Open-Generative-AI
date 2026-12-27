import Link from 'next/link';
import {currentCustomer,supabaseRequest} from '../../../lib/commerce/auth-server';
import {sandboxBrandWorkspace} from '../../../lib/generation/brand-profiles.mjs';
export const dynamic='force-dynamic';
export const metadata={title:'Creative Review Center | Nomad Creative Studio'};
const statuses=['all','draft','review','approved'];
export default async function CreativeReviewCenter({searchParams}){
 const p=await searchParams;
 const status=statuses.includes(p?.status)?p.status:'all';
 const enabled=sandboxBrandWorkspace(),customer=await currentCustomer();
 let campaigns=[],assets=[],failed=false;
 if(enabled&&customer)try{
  const uid=encodeURIComponent(customer.user.id);
  [campaigns,assets]=await Promise.all([
   supabaseRequest('/rest/v1/nomad_campaign_briefs?select=id,title,template_id,status,updated_at&user_id=eq.'+
     uid+'&order=updated_at.desc&limit=75',{token:customer.token}),
   supabaseRequest('/rest/v1/nomad_campaign_assets?select=id,campaign_id,title,status,version_no,day_offset,updated_at&user_id=eq.'+
     uid+'&order=updated_at.desc&limit=500',{token:customer.token})
  ]);
 }catch{failed=true;}
 const items=campaigns.map(c=>{
  const collection=assets.filter(a=>a.campaign_id===c.id);
  const stats={draft:0,review:0,approved:0};
  for(const a of collection)if(stats[a.status]!==undefined)stats[a.status]++;
  return {...c,assets:collection,stats};
 }).filter(c=>status==='all'||c.assets.some(a=>a.status===status));
 const total={
  drafts:assets.filter(a=>a.status==='draft').length,
  reviews:assets.filter(a=>a.status==='review').length,
  approvals:assets.filter(a=>a.status==='approved').length
 };
 return <main className="min-h-screen bg-[#101113] px-6 py-12 text-white">
  <div className="mx-auto max-w-6xl space-y-7">
   <header className="space-y-3">
    <p className="text-xs font-semibold tracking-[.2em] text-[#D4AF37]">NOMAD CREATIVE STUDIO</p>
    <h1 className="text-3xl font-bold">Creative Review & Approval Center</h1>
    <p className="max-w-3xl text-white/65">Track campaign deliverables through draft, review and owner approval. Every revision and decision is recorded; this dashboard never publishes content or spends credits.</p>
    <nav className="flex flex-wrap gap-5 text-sm"><Link href="/campaigns" className="underline">Campaigns</Link>
     <Link href="/brands" className="underline">Brand Library</Link><Link href="/account" className="underline">Account</Link></nav>
   </header>
   {!enabled&&<p role="alert" className="rounded border border-yellow-500/50 p-4">The review center is only available in the isolated development Preview.</p>}
   {!customer&&<p>Sign in through your <Link href="/account" className="underline">account</Link> to review private campaigns.</p>}
   {failed&&<p role="alert">Review data is temporarily unavailable.</p>}
   {enabled&&customer&&!failed&&<>
    <div className="grid gap-3 sm:grid-cols-3">
     {[{label:'Draft items',number:total.drafts},{label:'Awaiting review',number:total.reviews},{label:'Approved items',number:total.approvals}].map(x=>
      <div key={x.label} className="rounded-xl border border-white/20 bg-[#1D1E21] p-5">
       <p className="text-xs text-white/55">{x.label}</p><p className="mt-2 text-3xl font-bold">{x.number}</p>
      </div>)}
    </div>
    <div className="flex flex-wrap gap-3">{statuses.map(k=>
     <Link key={k} href={'/campaigns/review?status='+k}
      className={'rounded-full border px-4 py-2 text-sm capitalize '+(status===k?'border-[#D4AF37] text-[#D4AF37]':'border-white/25')}>
      {k==='all'?'All campaigns':k==='review'?'Needs review':k}</Link>)}</div>
    {items.length===0&&<p className="rounded border border-white/20 p-5 text-white/60">No campaigns match this filter. Create a campaign brief and production kit to begin editorial reviews.</p>}
    <div className="space-y-4">{items.map(c=><section key={c.id} className="rounded-xl border border-white/20 bg-[#1D1E21] p-5">
     <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-semibold">{c.title}</h2>
       <p className="mt-2 text-sm text-white/60">{c.assets.length}/8 deliverables · {c.stats.draft} draft · {c.stats.review} review · {c.stats.approved} approved</p>
      </div>
      <div className="flex flex-wrap gap-3">
       <Link href={'/campaigns/kit?campaign_id='+encodeURIComponent(c.id)}
        className="rounded-lg border border-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#D4AF37]">Review deliverables</Link>
       <Link href={'/campaigns/export?campaign_id='+encodeURIComponent(c.id)}
        className="rounded-lg border border-white/30 px-4 py-2 text-sm">Export status</Link>
      </div>
     </div>
     <div className="mt-4 grid gap-2 sm:grid-cols-2">{c.assets.map(a=><div key={a.id}
      className="flex items-start justify-between gap-3 rounded-lg border border-white/15 px-3 py-2 text-sm">
      <div><p className="font-medium">{a.title}</p><p className="text-xs text-white/55">Version {a.version_no}</p></div>
      <span className={'text-xs capitalize '+(a.status==='approved'?'text-green-300':a.status==='review'?'text-yellow-300':'text-white/55')}>{a.status}</span>
     </div>)}</div>
     {c.assets.length===8&&c.stats.approved===8&&<p className="mt-4 text-sm text-green-300">All deliverables approved. Private downloads are available in the Export Center.</p>}
    </section>)}</div>
   </>}
  </div>
 </main>;
}
