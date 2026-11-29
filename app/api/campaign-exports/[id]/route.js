import {currentCustomer,supabaseRequest} from '../../../../lib/commerce/auth-server';
import {sandboxBrandWorkspace,brandUUID,detectBrandFile,BRAND_ASSET_MIME} from '../../../../lib/generation/brand-profiles.mjs';
import {brandStorageFetch,brandStorageObjectEndpoint} from '../../../../lib/generation/brand-storage.mjs';
import {
 requireApprovedCampaign,exportCalendarCsv,exportCampaignPdf,
 campaignManifest,makeCampaignZip,campaignTextEntries,safeExportName,
 CAMPAIGN_EXPORT_MAX_REFERENCES,CAMPAIGN_EXPORT_MAX_BYTES,brandReferenceExportName
} from '../../../../lib/generation/campaign-export.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const privateHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
 'Content-Security-Policy':"default-src 'none'; sandbox"};
const error=(message,status)=>new Response(message,{status,headers:privateHeaders});
const fileResponse=(data,mime,name)=>{
 const payload=Buffer.isBuffer(data)?data:Buffer.from(data);
 return new Response(payload,{status:200,headers:{
  ...privateHeaders,'Content-Type':mime,
  'Content-Length':String(payload.length),
  'Content-Disposition':'attachment; filename="'+name+'"',
  'Cross-Origin-Resource-Policy':'same-origin'
 }});
};

export async function GET(request,{params}){
 if(!sandboxBrandWorkspace())return error('Unavailable',404);
 const customer=await currentCustomer();
 if(!customer)return error('Login required',401);
 let id;
 try{id=brandUUID((await params).id);}catch{return error('Invalid campaign',400);}
 const format=new URL(request.url).searchParams.get('format')||'pdf';
 if(!['pdf','csv','json','zip'].includes(format))return error('Unsupported export type',400);
 try{
  const uid=encodeURIComponent(customer.user.id),cid=encodeURIComponent(id);
  const briefs=await supabaseRequest('/rest/v1/nomad_campaign_briefs?select=id,brand_id,template_id,title,audience,objective,key_message,call_to_action,channels,updated_at&id=eq.'+cid+'&user_id=eq.'+uid+'&limit=1',{token:customer.token});
  if(!Array.isArray(briefs)||briefs.length!==1)return error('Campaign not found',404);
  const brief=briefs[0];
  const assets=await supabaseRequest('/rest/v1/nomad_campaign_assets?select=id,asset_key,kind,title,body,status,version_no,channel,day_offset&campaign_id=eq.'+cid+'&user_id=eq.'+uid+'&order=day_offset.asc&limit=20',{token:customer.token});
  try{requireApprovedCampaign(brief,assets);}catch{return error('All eight deliverables require explicit approval before export',409);}
  let brand=null,design=null,references=[];
  if(brief.brand_id){
   const bid=encodeURIComponent(brief.brand_id);
   const [b,d,refs]=await Promise.all([
    supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,name,primary_color,secondary_color,accent_color,typography,voice,approved_message,visual_rules&user_id=eq.'+uid+'&id=eq.'+bid+'&limit=1',{token:customer.token}),
    supabaseRequest('/rest/v1/nomad_brand_design_kits?select=preset,layout,button_style,background_style,primary_logo_id,alternate_logo_id&user_id=eq.'+uid+'&brand_id=eq.'+bid+'&limit=1',{token:customer.token}),
    format==='zip'?supabaseRequest('/rest/v1/nomad_brand_assets?select=id,kind,title,mime_type,byte_size,storage_path,rights,status&user_id=eq.'+uid+'&brand_id=eq.'+bid+'&status=eq.active&order=created_at.desc&limit=40',{token:customer.token}):[]
   ]);
   brand=b?.[0]||null;design=d?.[0]||null;references=Array.isArray(refs)?refs:[];
  }
  const stem=safeExportName(brief.title)+'-'+id.slice(0,8);
  if(format==='csv')return fileResponse(exportCalendarCsv(assets),'text/csv; charset=utf-8',stem+'-calendar.csv');
  const context={brief,assets,brand,design};
  if(format==='pdf')return fileResponse(exportCampaignPdf(context),'application/pdf',stem+'-summary.pdf');
  const manifest=campaignManifest(context);
  if(format==='json')
   return fileResponse(Buffer.from(JSON.stringify(manifest,null,2),'utf8'),'application/json; charset=utf-8',stem+'.json');
  // ZIP includes only approved output, safe structured files, plus up to six private brand references.
  // Each media file is fetched using the authenticated owner's JWT, never a public URL.
  const entries=[
   {name:'README.txt',data:Buffer.from(
    'Nomad Creative Studio - Approved campaign files\n'+
    'Contents: PDF summary, CSV schedule, JSON manifest, eight text drafts and up to six owned/licensed reference files.\n'+
    'Selected marks: brand-references/logo-primary-light and brand-references/logo-alternate-dark (when available).\n'+
    'Reference media rights are self-attested by the account owner. Recheck actual license terms before use.\n'+
    'No posts, emails, paid ads, or AI generation are triggered by this export.\n','utf8')},
   {name:'summary.pdf',data:exportCampaignPdf(context)},
   {name:'calendar.csv',data:exportCalendarCsv(assets)},
   {name:'manifest.json',data:Buffer.from(JSON.stringify(manifest,null,2),'utf8')},
   ...campaignTextEntries(manifest)
  ];
  let bytes=entries.reduce((total,x)=>total+x.data.byteLength,0);
  if(brand&&references.length){
   const preferred=[design?.primary_logo_id,design?.alternate_logo_id].filter(Boolean);
   const rank=id=>{const n=preferred.indexOf(id);return n<0?99:n;};
   references.sort((a,b)=>rank(a.id)-rank(b.id));
   for(const a of references.slice(0,CAMPAIGN_EXPORT_MAX_REFERENCES)){
    const ext=BRAND_ASSET_MIME[a.mime_type];
    if(!ext||!Number.isInteger(a.byte_size)||a.byte_size<1||
       a.byte_size>5*1024*1024||bytes+a.byte_size>CAMPAIGN_EXPORT_MAX_BYTES)
     continue;
    const response=await brandStorageFetch(brandStorageObjectEndpoint(a.storage_path,{download:true}),
     {token:customer.token});
    const file=Buffer.from(await response.arrayBuffer());
    if(file.byteLength!==a.byte_size||detectBrandFile(file).mime!==a.mime_type)
     throw new Error('Private reference file invalid');
    entries.push({name:brandReferenceExportName(a,design),data:file});
    bytes+=file.length;
   }
  }
  return fileResponse(makeCampaignZip(entries),'application/zip',stem+'-approved-kit.zip');
 }catch{
  return error('Private export temporarily unavailable. No files were published.',503);
 }
}
