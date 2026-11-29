import Link from 'next/link';
import {currentCustomer,supabaseRequest} from '../../lib/commerce/auth-server';
import {sandboxBrandWorkspace,BRAND_ASSET_KINDS,BRAND_ASSET_RIGHTS} from '../../lib/generation/brand-profiles.mjs';
import {saveBrandProfile,saveBrandAssetDetails,deleteBrandAsset} from './actions';
export const dynamic='force-dynamic';
export const metadata={title:'Brand Profiles & Creative Assets | Nomad Creative Studio'};
const input='mt-1 block w-full rounded-md border border-white/25 bg-[#202124] p-3 text-white';
const button='rounded-md bg-[#D4AF37] px-5 py-3 font-semibold text-black';
const label='block text-sm font-medium text-white/85';
const fields=[
 {key:'name',title:'Brand name',limit:100,required:true},
 {key:'tagline',title:'Tagline',limit:180},
 {key:'typography',title:'Typography / font guidance',limit:120,required:true},
 {key:'voice',title:'Brand voice',limit:400,required:true,multi:3},
 {key:'audience',title:'Primary audience',limit:600,multi:3},
 {key:'approved_message',title:'Approved messaging and claims',limit:700,multi:3},
 {key:'avoid_phrases',title:'Terms and promises to avoid',limit:400,multi:3},
 {key:'visual_rules',title:'Visual guidelines',limit:700,multi:3},
 {key:'website_url',title:'Approved website URL (https)',limit:240}
];
const valueOf=(brand,key)=>brand?.[key]??({typography:'Sans serif',voice:'Professional'}[key]??'');
const typeName=(s)=>s.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' ');

export default async function BrandLibraryPage({searchParams}){
 const params=await searchParams;
 const notice=params?.notice||'';
 const requested=typeof params?.brand_id==='string'?params.brand_id:'';
 const enabled=sandboxBrandWorkspace();
 const customer=await currentCustomer();
 let brands=[],assets=[],error=false;
 if(enabled&&customer)try{
  const uid=encodeURIComponent(customer.user.id);
  brands=await supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,user_id,name,tagline,primary_color,secondary_color,accent_color,typography,voice,audience,approved_message,avoid_phrases,visual_rules,website_url,status,updated_at&user_id=eq.'+uid+'&order=updated_at.desc&limit=60',{token:customer.token});
  const selectedId=requested||brands[0]?.id;
  if(selectedId&&brands.some(b=>b.id===selectedId)){
   assets=await supabaseRequest('/rest/v1/nomad_brand_assets?select=id,brand_id,title,kind,mime_type,byte_size,rights,notes,tags,status,created_at&brand_id=eq.'+encodeURIComponent(selectedId)+'&user_id=eq.'+uid+'&order=created_at.desc&limit=50',{token:customer.token});
  }
 }catch{error=true;}
 const brand=brands.find(b=>b.id===(requested||brands[0]?.id))||null;
 const createNew=params?.new==='1';
 const editing=createNew?null:brand;
 const assetList=editing?assets:[];
 return <main className="min-h-screen bg-[#101113] px-5 py-12 text-white">
  <div className="mx-auto max-w-6xl space-y-7">
   <header className="flex flex-wrap justify-between gap-4">
    <div><p className="text-xs font-semibold tracking-[.2em] text-[#D4AF37]">NOMAD CREATIVE STUDIO</p>
     <h1 className="mt-2 text-3xl font-bold">Brand Profiles & Creative Assets</h1>
     <p className="mt-3 max-w-3xl text-white/70">Save approved colors, brand voice and visual guidelines. Organize licensed reference material and reuse your brand across marketing campaigns. No AI providers, billing or publishing are activated here.</p>
    </div>
    <nav className="flex flex-wrap gap-4 text-sm"><Link className="underline" href="/campaigns">Campaigns</Link><Link className="underline" href="/account">Account</Link><Link className="underline" href="/mock-studio">Mock studio</Link></nav>
   </header>
   {!enabled&&<p role="alert" className="rounded border border-yellow-500/50 p-4">Brand Library is only enabled in the isolated development Preview.</p>}
   {notice==='saved'&&<p role="status" className="rounded border border-green-500/50 p-4">Brand settings saved.</p>}
   {notice==='uploaded'&&<p role="status" className="rounded border border-green-500/50 p-4">Private asset uploaded to your brand library.</p>}
   {notice==='asset-saved'&&<p role="status" className="rounded border border-green-500/50 p-4">Asset details updated.</p>}
   {notice==='deleted'&&<p role="status" className="rounded border border-green-500/50 p-4">Asset removal completed.</p>}
   {['invalid','invalid-upload','upload-error','error','file-too-large'].includes(notice)&&<p role="alert" className="rounded border border-red-500/50 p-4">Unable to complete that change. Check the fields, file rights, size, or your development account and try again.</p>}
   {!customer&&<section className="rounded border border-white/20 p-6">Please <Link className="text-[#D4AF37] underline" href="/account">sign in</Link> to your verified sandbox account.</section>}
   {customer&&error&&<p role="alert">The Brand Library could not load. No data was modified.</p>}
   {customer&&enabled&&!error&&<>
    <section className="grid gap-4 lg:grid-cols-[250px_1fr]">
     <aside className="space-y-3 rounded-xl border border-white/20 p-4">
      <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Your brands</h2><Link href="/brands?new=1" className="text-xs font-semibold text-[#D4AF37] underline">New brand</Link></div>
      {brands.length===0&&<p className="text-sm text-white/60">Create your first brand profile.</p>}
      {brands.map(b=><Link key={b.id} href={'/brands?brand_id='+encodeURIComponent(b.id)}
       className={'block rounded-lg border p-3 text-sm '+(editing?.id===b.id?'border-[#D4AF37] bg-white/10':'border-white/15')}>
       <span className="font-medium">{b.name}</span><span className="mt-1 block text-xs text-white/60 capitalize">{b.status}</span>
       <span className="mt-2 flex gap-1">{[b.primary_color,b.secondary_color,b.accent_color].map((c,i)=><span key={i} className="h-4 w-4 rounded-full border border-white/40" style={{backgroundColor:c}}/>)}</span>
      </Link>)}
     </aside>
     <section className="space-y-5 rounded-xl border border-white/20 bg-[#1D1E21] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
       <h2 className="text-xl font-semibold">{editing?'Edit brand identity':'Create brand identity'}</h2>
       {editing&&<Link href={'/brands/kit?brand_id='+encodeURIComponent(editing.id)} className="rounded-lg border border-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#D4AF37]">Open Brand Kit Designer</Link>}
      </div>
      <form key={editing?.id||"new-brand"} action={saveBrandProfile} className="space-y-5">
       {editing&&<input type="hidden" name="brand_id" value={editing.id}/>}
       <div className="grid gap-4 md:grid-cols-2">
        {fields.slice(0,3).map(f=><label key={f.key} className={label}>{f.title}
         <input className={input} name={f.key} defaultValue={valueOf(editing,f.key)} required={f.required||false} minLength={f.required?2:0} maxLength={f.limit} type={f.key==='website_url'?'url':'text'}/></label>)}
       </div>
       <div className="grid gap-4 sm:grid-cols-3">
        {['primary_color','secondary_color','accent_color'].map((k,i)=><label key={k} className={label}>
         {['Primary','Secondary','Accent'][i]} color
         <div className="mt-2 flex items-center gap-2 rounded border border-white/20 p-2">
          <input className="h-10 w-12 cursor-pointer" type="color" name={k}
           defaultValue={editing?.[k]||['#0A0A0A','#FFFFFF','#D4AF37'][i]}/>
          <span className="text-xs text-white/60">Hex color</span>
         </div>
        </label>)}
       </div>
       {fields.slice(3).map(f=><label key={f.key} className={label}>{f.title}
        {f.multi?<textarea className={input} name={f.key} rows={f.multi} maxLength={f.limit}
          minLength={f.required?3:0} required={f.required||false} defaultValue={valueOf(editing,f.key)}/>:
         <input className={input} type={f.key==='website_url'?'url':'text'} name={f.key}
          maxLength={f.limit} defaultValue={valueOf(editing,f.key)}/>}
       </label>)}
       <label className={label}>Profile status
        <select name="status" className={input} defaultValue={editing?.status||'active'}>
         <option value="active">Active</option><option value="archived">Archived</option>
        </select>
       </label>
       <button className={button}>{editing?'Save brand settings':'Create brand profile'}</button>
      </form>
     </section>
    </section>
    {editing&&<section className="space-y-6">
     <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-semibold">Creative asset library</h2>
      <p className="text-sm text-white/60">{assetList.length}/40 items · Private bucket</p></div>
     <form action="/api/brand-assets" method="POST" encType="multipart/form-data"
      className="grid gap-4 rounded-xl border border-white/20 bg-[#1D1E21] p-5 md:grid-cols-2">
      <input type="hidden" name="brand_id" value={editing.id}/>
      <h3 className="md:col-span-2 text-lg font-semibold">Upload an approved creative asset</h3>
      {editing.status!=='active'&&<p className="md:col-span-2 text-sm text-yellow-300">This brand is archived. Reactivate it to upload new assets.</p>}
      <label className={label}>Title<input name="title" className={input} required minLength={3} maxLength={140} placeholder="Primary horizontal logo"/></label>
      <label className={label}>Asset category
       <select name="kind" className={input} defaultValue="logo">{BRAND_ASSET_KINDS.map(k=><option key={k} value={k}>{typeName(k)}</option>)}</select>
      </label>
      <label className={label}>Select a file (PNG, JPG, WebP or PDF, maximum 5 MB)
       <input name="file" type="file" className={input} required accept="image/png,image/jpeg,image/webp,application/pdf"/>
      </label>
      <label className={label}>Rights and licensing
       <select name="rights" className={input} required>{BRAND_ASSET_RIGHTS.map(r=><option key={r} value={r}>{r==='owned'?'Owned by this business':r==='licensed'?'Licensed for use':'Permission obtained'}</option>)}</select>
      </label>
      <label className={label}>Tags (comma-separated, up to eight)
       <input name="tags" className={input} maxLength={248} placeholder="logo, social, primary"/>
      </label>
      <label className={label}>Notes / attribution
       <input name="notes" className={input} maxLength={600} placeholder="Source, authorized usage or designer"/>
      </label>
      <label className="flex gap-3 text-sm md:col-span-2"><input type="checkbox" name="rights_confirmed" required/>
       <span>I confirm this organization owns or has permission to store and use this material.</span></label>
      <button className={button+' justify-self-start md:col-span-2'}
       disabled={editing.status!=='active'||assetList.length>=40}>Upload to private library</button>
     </form>
     <div className="grid gap-5 md:grid-cols-2">
      {assetList.length===0&&<p className="text-white/60">No assets yet. Upload your logos, brand examples or approved reference materials.</p>}
      {assetList.map(a=><article key={a.id} className="rounded-xl border border-white/20 bg-[#1D1E21] p-5">
       <div className="flex flex-wrap justify-between gap-3">
        <div><h3 className="font-semibold">{a.title}</h3>
         <p className="text-xs text-white/60">{typeName(a.kind)} · {Math.ceil(a.byte_size/1024)} KB · {a.rights}</p></div>
        <span className="rounded border border-white/20 px-3 py-1 text-xs capitalize">{a.status}</span>
       </div>
       {a.mime_type.startsWith('image/')?
        <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-white/15 bg-black/30 p-3">
         <img src={'/api/brand-assets/'+encodeURIComponent(a.id)} alt={a.title} className="max-h-full max-w-full object-contain"/>
        </div>:
        <div className="mt-4 rounded-lg border border-white/20 p-5 text-center text-white/70">Private PDF brand document</div>}
       <a href={'/api/brand-assets/'+encodeURIComponent(a.id)} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-[#D4AF37] underline">
        {a.mime_type==='application/pdf'?'Download PDF':'View asset'}
       </a>
       <form action={saveBrandAssetDetails} className="mt-4 space-y-3">
        <input type="hidden" name="brand_id" value={editing.id}/>
        <input type="hidden" name="asset_id" value={a.id}/>
        <label className={label}>Asset title<input name="title" className={input} required maxLength={140} minLength={3} defaultValue={a.title}/></label>
        <div className="grid grid-cols-2 gap-3">
         <label className={label}>Type<select name="kind" className={input} defaultValue={a.kind}>{BRAND_ASSET_KINDS.map(k=><option value={k} key={k}>{typeName(k)}</option>)}</select></label>
         <label className={label}>Status<select name="status" className={input} defaultValue={a.status}><option value="active">Active</option><option value="archived">Archived</option></select></label>
        </div>
        <label className={label}>Tags<input name="tags" className={input} maxLength={248} defaultValue={(a.tags||[]).join(', ')}/></label>
        <label className={label}>Notes<textarea name="notes" className={input} maxLength={600} rows={2} defaultValue={a.notes}/></label>
        <button className={button}>Save asset details</button>
       </form>
       <form action={deleteBrandAsset} className="mt-3">
        <input type="hidden" name="brand_id" value={editing.id}/>
        <input type="hidden" name="asset_id" value={a.id}/>
        <button type="submit" name="confirm" value="remove" className="text-sm text-red-300 underline">Permanently remove asset</button>
       </form>
      </article>)}
     </div>
    </section>}
   </>}
  </div>
 </main>;
}
