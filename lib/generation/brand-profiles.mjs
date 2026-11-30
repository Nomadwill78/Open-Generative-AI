// Sprint 4E: brand and creative asset validation, no paid services or network.
export const BRAND_ASSET_MIME=Object.freeze({
 'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp','application/pdf':'.pdf'
});
export const BRAND_ASSET_MAX_BYTES=5*1024*1024;
export const BRAND_ASSET_KINDS=Object.freeze(['logo','photo','graphic','reference','brand-guide']);
export const BRAND_ASSET_RIGHTS=Object.freeze(['owned','licensed','authorized']);
export const BRAND_ASSET_STATUS=Object.freeze(['active','archived']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COLORS=/^#[0-9a-fA-F]{6}$/;
const text=(value,min,max,name)=>{
 if(typeof value!=='string')throw new Error('Invalid '+name);
 const x=value.trim().replace(/\s+/g,' ');
 if(x.length<min||x.length>max)throw new Error('Invalid '+name);
 return x;
};
export function sandboxBrandWorkspace(){
 return process.env.VERCEL_ENV==='preview'
  &&process.env.NOMAD_MOCK_DATABASE_REF==='srybidmpvzgddjvcxugz'
  &&process.env.NOMAD_SUPABASE_URL==='https://srybidmpvzgddjvcxugz.supabase.co'
  &&typeof process.env.NOMAD_SUPABASE_PUBLISHABLE_KEY==='string'
  &&process.env.NOMAD_SUPABASE_PUBLISHABLE_KEY.length>4;
}
export function brandUUID(x){
 if(typeof x!=='string'||!UUID.test(x))throw new Error('Invalid identifier');
 return x;
}
export function validateBrandProfile(raw){
 if(!raw||typeof raw!=='object')throw new Error('Invalid brand');
 const colors=['primary_color','secondary_color','accent_color'];
 const result={
  name:text(raw.name,2,100,'name'),
  tagline:text(raw.tagline??'',0,180,'tagline'),
  typography:text(raw.typography??'Sans serif',2,120,'typography'),
  voice:text(raw.voice??'Professional',3,400,'voice'),
  audience:text(raw.audience??'',0,600,'audience'),
  approved_message:text(raw.approved_message??'',0,700,'approved message'),
  avoid_phrases:text(raw.avoid_phrases??'',0,400,'avoid phrases'),
  visual_rules:text(raw.visual_rules??'',0,700,'visual rules'),
  website_url:text(raw.website_url??'',0,240,'website'),
  status:raw.status??'active'
 };
 for(const c of colors){
  const value=raw[c]??({'primary_color':'#0A0A0A','secondary_color':'#FFFFFF','accent_color':'#D4AF37'}[c]);
  if(typeof value!=='string'||!COLORS.test(value))throw new Error('Invalid '+c);
  result[c]=value.toUpperCase();
 }
 if(!BRAND_ASSET_STATUS.includes(result.status))throw new Error('Invalid brand status');
 if(result.website_url){
  let url;
  try{url=new URL(result.website_url);}catch{throw new Error('Invalid website');}
  if(url.protocol!=='https:'||!url.hostname||url.username||url.password
     ||/^(localhost|127[.]|10[.]|192[.]168[.]|172[.]|0[.]0[.]0[.]0)/i.test(url.hostname))
   throw new Error('Invalid website');
 }
 return Object.freeze(result);
}
export function brandFromForm(form){
 if(!form||typeof form.get!=='function')throw new Error('Invalid form');
 const keys=['name','tagline','typography','voice','audience','approved_message',
 'avoid_phrases','visual_rules','website_url','primary_color','secondary_color','accent_color','status'];
 return validateBrandProfile(Object.fromEntries(keys.map(k=>[k,form.get(k)])));
}
export function assetMetaFromForm(form,{forUpload=false}={}){
 if(!form||typeof form.get!=='function')throw new Error('Invalid form');
 const title=text(form.get('title'),3,140,'asset title');
 const kind=form.get('kind');
 if(!BRAND_ASSET_KINDS.includes(kind))throw new Error('Invalid asset type');
 const notes=text(form.get('notes')??'',0,600,'asset notes');
 const rawTags=text(form.get('tags')??'',0,248,'asset tags');
 const tags=rawTags?rawTags.split(',').map(x=>x.trim()).filter(Boolean):[];
 if(tags.length>8||new Set(tags.map(x=>x.toLowerCase())).size!==tags.length
    ||tags.some(t=>t.length>30))throw new Error('Invalid asset tags');
 const status=forUpload?'active':form.get('status');
 if(!BRAND_ASSET_STATUS.includes(status))throw new Error('Invalid asset status');
 if(forUpload){
  const rights=form.get('rights');
  if(!BRAND_ASSET_RIGHTS.includes(rights)||form.get('rights_confirmed')!=='on')
   throw new Error('Asset rights must be confirmed');
  return Object.freeze({title,kind,notes,tags,status,rights});
 }
 return Object.freeze({title,kind,notes,tags,status});
}
export function detectBrandFile(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<12||bytes.byteLength>BRAND_ASSET_MAX_BYTES)
  throw new Error('Invalid asset size');
 const head=[...bytes.subarray(0,12)];
 if(head.slice(0,8).join(',')==='137,80,78,71,13,10,26,10')
  return {mime:'image/png',ext:'.png'};
 if(head[0]===255&&head[1]===216&&head[2]===255)
  return {mime:'image/jpeg',ext:'.jpg'};
 if(String.fromCharCode(...head.slice(0,4))==='RIFF'&&String.fromCharCode(...head.slice(8,12))==='WEBP')
  return {mime:'image/webp',ext:'.webp'};
 if(String.fromCharCode(...head.slice(0,5))==='%PDF-')
  return {mime:'application/pdf',ext:'.pdf'};
 throw new Error('Unsupported or mismatched asset file');
}
export function storageObjectPath(userId,assetId,mime){
 brandUUID(userId);brandUUID(assetId);
 const ext=BRAND_ASSET_MIME[mime];
 if(!ext)throw new Error('Unsupported asset MIME');
 return userId+'/'+assetId+ext;
}
