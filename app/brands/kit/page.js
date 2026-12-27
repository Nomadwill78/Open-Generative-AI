import Link from 'next/link';
import {currentCustomer,supabaseRequest} from '../../../lib/commerce/auth-server';
import {sandboxBrandWorkspace,brandUUID} from '../../../lib/generation/brand-profiles.mjs';
import BrandDesigner from './BrandDesigner';
export const dynamic='force-dynamic';
export const metadata={title:'Brand Kit Designer | Nomad Creative Studio'};
export default async function BrandKitDesignerPage({searchParams}){
 const p=await searchParams;
 let id=null;
 try{id=brandUUID(typeof p?.brand_id==='string'?p.brand_id:'');}catch{}
 const customer=await currentCustomer();
 const enabled=sandboxBrandWorkspace();
 let brand=null,logos=[],design=null,error=false;
 if(enabled&&customer&&id)try{
  const uid=encodeURIComponent(customer.user.id),bid=encodeURIComponent(id);
  const [b,l,d]=await Promise.all([
   supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,name,tagline,primary_color,secondary_color,accent_color,typography,voice,audience,approved_message,avoid_phrases,visual_rules,website_url,status&id=eq.'+bid+'&user_id=eq.'+uid+'&limit=1',{token:customer.token}),
   supabaseRequest('/rest/v1/nomad_brand_assets?select=id,title,mime_type&brand_id=eq.'+bid+'&user_id=eq.'+uid+'&kind=eq.logo&status=eq.active&limit=40',{token:customer.token}),
   supabaseRequest('/rest/v1/nomad_brand_design_kits?select=preset,layout,button_style,background_style,primary_logo_id,alternate_logo_id&brand_id=eq.'+bid+'&user_id=eq.'+uid+'&limit=1',{token:customer.token})
  ]);
  brand=b?.[0]||null;
  logos=Array.isArray(l)?l.filter(x=>x.mime_type.startsWith('image/')):[];
  design=d?.[0]||null;
 }catch{error=true;}
 return <main className="min-h-screen bg-[#101113] px-5 py-12 text-white">
  <div className="mx-auto max-w-6xl space-y-7">
   <header className="space-y-3">
    <p className="text-xs font-semibold tracking-[.2em] text-[#D4AF37]">NOMAD CREATIVE STUDIO</p>
    <h1 className="text-3xl font-bold">Brand Kit Designer</h1>
    <p className="max-w-2xl text-white/65">Design a reusable visual system from your existing brand colors and licensed logos.</p>
    <nav className="flex flex-wrap gap-5 text-sm"><Link className="underline" href="/brands">Brand Library</Link><Link className="underline" href="/campaigns">Campaigns</Link></nav>
   </header>
   {!enabled&&<p role="alert" className="rounded border border-yellow-500/50 p-4">The designer is disabled outside the isolated Preview.</p>}
   {!customer&&<p role="alert">Sign in through your <Link href="/account" className="underline">account</Link> to edit your private brand kit.</p>}
   {!id&&<p>Select a brand from your <Link href="/brands" className="underline">Brand Library</Link>.</p>}
   {error&&<p role="alert">Unable to load brand details. No changes made.</p>}
   {id&&customer&&enabled&&!brand&&!error&&<p role="alert">Brand not found or not owned by this account.</p>}
   {p?.notice==='saved'&&<p role="status" className="rounded border border-green-500/50 p-4">Brand kit saved. New campaign production kits can use its design directions.</p>}
   {p?.notice==='error'&&<p role="alert" className="rounded border border-yellow-500/50 p-4">Could not save these settings. Check the brand and selected logos.</p>}
   {brand&&brand.status==='archived'&&<p role="alert">This brand is archived. Activate it in the Brand Library before editing its design.</p>}
   {brand&&brand.status==='active'&&<BrandDesigner brand={brand} logos={logos} design={design}/>}
  </div>
 </main>;
}
