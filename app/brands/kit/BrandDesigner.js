'use client';
import {useState} from 'react';
import {
 BRAND_DESIGN_PRESETS,BRAND_DESIGN_LAYOUTS,
 BRAND_DESIGN_BUTTONS,BRAND_DESIGN_BACKGROUNDS,logoForPreviewSurface
} from '../../../lib/generation/brand-design.mjs';
import {saveBrandDesign} from './actions';
const field='mt-2 block w-full rounded-lg border border-white/25 bg-[#202124] p-3 text-white';
const label='block text-sm font-medium text-white/90';
export default function BrandDesigner({brand,logos,design}){
 const [preset,setPreset]=useState(design?.preset||'minimal');
 const [layout,setLayout]=useState(design?.layout||'square');
 const [buttonStyle,setButtonStyle]=useState(design?.button_style||'rounded');
 const [background,setBackground]=useState(design?.background_style||'soft');
 const [primary,setPrimary]=useState(design?.primary_logo_id||'');
 const [alternate,setAlternate]=useState(design?.alternate_logo_id||'');
 const [previewSurface,setPreviewSurface]=useState('light');
 // Primary is the light-background logo; alternate is the dark-background logo.
 // Preview-only selection never changes the saved brand kit or triggers supplier usage.
 const selectedLogo=logoForPreviewSurface({primary_logo_id:primary,alternate_logo_id:alternate},previewSurface);
 const image=logos.find(x=>x.id===selectedLogo);
 const bg=background==='soft'
  ?(previewSurface==='light'?'#F4F5F7':'#202124')
  :(previewSurface==='light'?brand.secondary_color:brand.primary_color);
 const foreground=previewSurface==='light'?brand.primary_color:brand.secondary_color;
 const ratio=layout==='square'?'1/1':layout==='portrait'?'4/5':'16/9';
 const radius=buttonStyle==='square'?'0':buttonStyle==='pill'?'999px':'12px';
 return <div className="grid gap-7 lg:grid-cols-[1fr_1fr]">
  <form action={saveBrandDesign} className="space-y-6 rounded-xl border border-white/20 bg-[#1D1E21] p-6">
   <input type="hidden" name="brand_id" value={brand.id}/>
   <div><h2 className="text-xl font-semibold">Reusable design rules</h2>
    <p className="mt-2 text-sm text-white/60">Choose how this brand appears across campaign mockups, social graphics and creative briefs.</p></div>
   <fieldset><legend className="text-sm font-medium">Design direction</legend>
    <div className="mt-3 grid gap-3">{BRAND_DESIGN_PRESETS.map(x=><label key={x.id}
     className={'cursor-pointer rounded-lg border p-4 '+(preset===x.id?'border-[#D4AF37] bg-white/10':'border-white/20')}>
     <input type="radio" name="preset" value={x.id} checked={preset===x.id}
      onChange={()=>setPreset(x.id)} className="mr-2"/>
     <strong>{x.label}</strong><span className="mt-1 block text-xs text-white/60">{x.description}</span>
    </label>)}</div>
   </fieldset>
   <label className={label}>Composition
    <select name="layout" value={layout} onChange={e=>setLayout(e.target.value)} className={field}>
     {BRAND_DESIGN_LAYOUTS.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
    </select>
   </label>
   <div className="grid gap-4 sm:grid-cols-2">
    <label className={label}>Button style
     <select name="button_style" className={field} value={buttonStyle} onChange={e=>setButtonStyle(e.target.value)}>
      {BRAND_DESIGN_BUTTONS.map(x=><option key={x} value={x}>{x}</option>)}
     </select>
    </label>
    <label className={label}>Background treatment
     <select name="background_style" className={field} value={background} onChange={e=>setBackground(e.target.value)}>
      {BRAND_DESIGN_BACKGROUNDS.map(x=><option key={x} value={x}>{x}</option>)}
     </select>
    </label>
   </div>
   <p className="text-sm text-white/70">For the supplied Nomad Consulting marks, select the navy-on-white logo as the primary (light-background) version and the white-on-navy logo as the alternate (dark-background) version. Both remain private assets in your Brand Library.</p>
   <label className={label}>Primary logo (light backgrounds)
    <select name="primary_logo_id" className={field} value={primary} onChange={e=>setPrimary(e.target.value)}>
     <option value="">No logo selected</option>
     {logos.filter(x=>x.id!==alternate).map(x=><option key={x.id} value={x.id}>{x.title}</option>)}
    </select>
   </label>
   <label className={label}>Alternate logo (dark backgrounds)
    <select name="alternate_logo_id" className={field} value={alternate} onChange={e=>setAlternate(e.target.value)}>
     <option value="">No alternate logo</option>
     {logos.filter(x=>x.id!==primary).map(x=><option key={x.id} value={x.id}>{x.title}</option>)}
    </select>
   </label>
   <button className="rounded-lg bg-[#D4AF37] px-6 py-3 font-semibold text-black">Save brand kit</button>
  </form>
  <section className="space-y-5">
   <div className="rounded-xl border border-white/20 p-5">
    <h2 className="text-xl font-semibold">Live design preview</h2>
    <p className="mt-2 text-sm text-white/60">Illustrative brand layout, not AI-generated artwork. Switch surfaces to verify logo legibility before approving a campaign.</p>
    <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Preview background">
     {[{id:'light',label:'Light background'},{id:'dark',label:'Dark background'}].map(x=><button
       key={x.id} type="button" onClick={()=>setPreviewSurface(x.id)} aria-pressed={previewSurface===x.id}
       className={'rounded-md border px-3 py-2 text-sm '+(previewSurface===x.id?'border-[#D4AF37] text-[#D4AF37]':'border-white/30 text-white/75')}>{x.label}</button>)}
    </div>
    <div className="mx-auto mt-5 overflow-hidden rounded-lg border border-white/30"
     style={{maxWidth:480,aspectRatio:ratio,background:bg,color:foreground}}>
     <div className="flex h-full flex-col justify-between gap-5 p-6 sm:p-8">
      <div className="flex items-start justify-between gap-3">
       {image?
        <img src={'/api/brand-assets/'+encodeURIComponent(image.id)} alt={image.title}
         className="max-h-14 max-w-36 object-contain"/>:
        <span className="text-xs font-bold uppercase tracking-[.19em]">{brand.name}</span>}
       <span className="h-7 w-7 rounded-full" style={{backgroundColor:brand.accent_color}}/>
      </div>
      <div className="space-y-3">
       <div className="h-1 w-14" style={{backgroundColor:brand.accent_color}}/>
       <h3 className={'break-words '+(preset==='bold'?'text-4xl font-black uppercase':
        preset==='editorial'?'font-serif text-4xl':'text-3xl font-semibold')}>
        {brand.tagline||brand.name}
       </h3>
       <p className="line-clamp-3 text-sm opacity-80">{brand.approved_message||'Campaign message. Your approved creative copy will go here.'}</p>
       <span className="inline-block px-4 py-2 text-sm font-bold"
        style={{backgroundColor:brand.accent_color,color:brand.primary_color,borderRadius:radius}}>Your call to action</span>
      </div>
      <span className="text-xs opacity-70">{brand.website_url||brand.name}</span>
     </div>
    </div>
    <p className="mt-3 text-xs text-white/60">{previewSurface==='light'?'Primary logo preview on light background':'Alternate logo preview on dark background'} · {image?image.title:'No logo selected for this surface'} · Background treatment: {background}</p>
   </div>
   <div className="rounded-xl border border-white/20 p-5">
    <h3 className="font-semibold">Saved identity</h3>
    <p className="mt-2 text-sm text-white/65">Voice: {brand.voice}</p>
    <p className="mt-1 text-sm text-white/65">Typography: {brand.typography}</p>
    <div className="mt-4 flex gap-2">{[brand.primary_color,brand.secondary_color,brand.accent_color].map((c,i)=>
     <span key={i} className="h-10 w-10 rounded-lg border border-white/30" style={{backgroundColor:c}} title={c}/>)}</div>
   </div>
  </section>
 </div>;
}
