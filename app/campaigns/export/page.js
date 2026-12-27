import Link from 'next/link';
import {currentCustomer,supabaseRequest} from '../../../lib/commerce/auth-server';
import {sandboxBrandWorkspace,brandUUID} from '../../../lib/generation/brand-profiles.mjs';
export const dynamic='force-dynamic';
export const metadata={title:'Campaign Export Center | Nomad Creative Studio'};
const exports=[
 {type:'pdf',title:'PDF campaign summary',description:'A printable overview and all eight approved deliverables.'},
 {type:'csv',title:'CSV content calendar',description:'Spreadsheet-friendly schedule, channels and approved copy.'},
 {type:'json',title:'Structured JSON package',description:'Portable campaign details for internal systems and future integrations.'},
 {type:'zip',title:'Complete approved ZIP kit',description:'PDF, CSV, JSON, individual copy files and up to six private brand references.'}
];
export default async function CampaignExportPage({searchParams}){
 const p=await searchParams;
 let id=null;
 try{id=brandUUID(typeof p?.campaign_id==='string'?p.campaign_id:'');}catch{}
 const enabled=sandboxBrandWorkspace(),customer=await currentCustomer();
 let brief=null,assets=[],brand=null,error=false;
 if(enabled&&customer&&id)try{
  const uid=encodeURIComponent(customer.user.id),bid=encodeURIComponent(id);
  const rows=await supabaseRequest('/rest/v1/nomad_campaign_briefs?select=id,title,brand_id,objective,updated_at&id=eq.'+
   bid+'&user_id=eq.'+uid+'&limit=1',{token:customer.token});
  brief=rows?.[0]||null;
  if(brief){
   assets=await supabaseRequest('/rest/v1/nomad_campaign_assets?select=id,asset_key,title,kind,status,version_no,day_offset&campaign_id=eq.'+
    bid+'&user_id=eq.'+uid+'&order=day_offset.asc&limit=20',{token:customer.token});
   if(brief.brand_id){
    const b=await supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,name&user_id=eq.'+uid+'&id=eq.'+
     encodeURIComponent(brief.brand_id)+'&limit=1',{token:customer.token});
    brand=b?.[0]||null;
   }
  }
 }catch{error=true;}
 const approved=assets.filter(a=>a.status==='approved').length,ready=assets.length===8&&approved===8;
 return <main className="min-h-screen bg-[#101113] px-6 py-12 text-white">
  <div className="mx-auto max-w-5xl space-y-7">
   <header className="space-y-3">
    <p className="text-xs font-semibold tracking-[.2em] text-[#D4AF37]">NOMAD CREATIVE STUDIO</p>
    <h1 className="text-3xl font-bold">Campaign Export Center</h1>
    <p className="max-w-2xl text-white/65">Deliver a complete campaign package, after every item has been reviewed and explicitly approved. Downloads are private and do not publish content.</p>
    <nav className="flex flex-wrap gap-5 text-sm"><Link className="underline" href="/campaigns">Campaigns</Link>
     {id&&<Link className="underline" href={'/campaigns/kit?campaign_id='+encodeURIComponent(id)}>Production kit</Link>}
     <Link className="underline" href="/brands">Brand Library</Link>
    </nav>
   </header>
   {!enabled&&<p role="alert" className="rounded border border-yellow-500/50 p-4">Exports are disabled outside the isolated development Preview.</p>}
   {!customer&&<p role="alert">Sign in through your <Link href="/account" className="underline">account</Link> to download private content.</p>}
   {enabled&&customer&&!id&&<p>Choose a campaign from your <Link href="/campaigns" className="underline">workspace</Link>.</p>}
   {error&&<p role="alert">Unable to load campaign data. Please retry.</p>}
   {enabled&&customer&&id&&!brief&&!error&&<p role="alert">Campaign not found or not owned by this account.</p>}
   {brief&&<section className="rounded-xl border border-white/20 bg-[#1D1E21] p-6">
    <h2 className="text-2xl font-semibold">{brief.title}</h2>
    <p className="mt-2 text-white/65">{brief.objective}</p>
    {brand&&<p className="mt-2 text-sm text-[#D4AF37]">Brand: {brand.name}</p>}
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
     <div><p className="text-3xl font-bold">{approved} / 8</p><p className="text-sm text-white/65">Deliverables approved</p></div>
     <span className={'rounded-full border px-4 py-2 text-sm font-semibold '+(ready?'border-green-500 text-green-300':'border-yellow-400/60 text-yellow-300')}>
      {ready?'Ready for export':'Review in progress'}
     </span>
    </div>
    {!ready&&<p className="mt-4 text-sm text-yellow-200">Before exporting, open the production kit, submit each draft for review and approve the unchanged reviewed copy. Unreviewed or reopened items block all downloads.</p>}
    {!ready&&<Link href={'/campaigns/kit?campaign_id='+encodeURIComponent(id)} className="mt-4 inline-block rounded bg-[#D4AF37] px-5 py-3 font-semibold text-black">Complete editorial review</Link>}
   </section>}
   {brief&&<section className="space-y-3">
    <h2 className="text-xl font-semibold">Deliverable checklist</h2>
    <ul className="grid gap-3 sm:grid-cols-2">{assets.map(a=><li key={a.id} className="flex justify-between gap-3 rounded-lg border border-white/20 p-4 text-sm">
     <div><strong>{a.title}</strong><p className="mt-1 text-xs text-white/55">Day {a.day_offset} · v{a.version_no}</p></div>
     <span className={a.status==='approved'?'text-green-300':'text-white/60'}>{a.status}</span>
    </li>)}</ul>
   </section>}
   {brief&&ready&&<section className="space-y-4">
    <h2 className="text-xl font-semibold">Download approved files</h2>
    <div className="grid gap-4 sm:grid-cols-2">
     {exports.map(x=><a key={x.type}
      href={'/api/campaign-exports/'+encodeURIComponent(id)+'?format='+x.type}
      className="rounded-xl border border-[#D4AF37]/60 bg-[#1D1E21] p-5 hover:border-[#D4AF37]">
      <h3 className="font-semibold text-[#D4AF37]">{x.title}</h3>
      <p className="mt-2 text-sm text-white/70">{x.description}</p>
      <p className="mt-3 text-sm font-semibold underline">Download {x.type.toUpperCase()}</p>
     </a>)}
    </div>
    <p className="text-xs text-white/55">ZIP bundles include up to six owned or licensed private brand references, within an 18 MB total file-size limit. Other references remain in your private Brand Library. Confirm legal usage rights before commercial publication.</p>
   </section>}
  </div>
 </main>;
}
