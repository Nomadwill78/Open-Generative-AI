import {currentCustomer,supabaseRequest} from '../../../../lib/commerce/auth-server';
import {sandboxBrandWorkspace,brandUUID,BRAND_ASSET_MAX_BYTES} from '../../../../lib/generation/brand-profiles.mjs';
import {brandStorageFetch,brandStorageObjectEndpoint} from '../../../../lib/generation/brand-storage.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const noStore={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function GET(_request,{params}){
 if(!sandboxBrandWorkspace())return new Response('Unavailable',{status:404,headers:noStore});
 const customer=await currentCustomer();
 if(!customer)return new Response('Unauthorized',{status:401,headers:noStore});
 let id;
 try{id=brandUUID((await params).id);}catch{return new Response('Invalid asset',{status:400,headers:noStore});}
 try{
  const rows=await supabaseRequest('/rest/v1/nomad_brand_assets?select=id,storage_path,mime_type,byte_size&id=eq.'+
   encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(customer.user.id)+'&limit=1',
   {token:customer.token});
  if(!Array.isArray(rows)||rows.length!==1)
   return new Response('Asset not found',{status:404,headers:noStore});
  const asset=rows[0];
  if(!['image/png','image/jpeg','image/webp','application/pdf'].includes(asset.mime_type)
   ||asset.byte_size>BRAND_ASSET_MAX_BYTES)
   return new Response('Asset unavailable',{status:404,headers:noStore});
  const stored=await brandStorageFetch(
   brandStorageObjectEndpoint(asset.storage_path,{download:true}),
   {token:customer.token}
  );
  const bytes=await stored.arrayBuffer();
  if(bytes.byteLength>BRAND_ASSET_MAX_BYTES)
   return new Response('Asset size mismatch',{status:502,headers:noStore});
  const filename=id+(asset.mime_type==='image/jpeg'?'.jpg':
   asset.mime_type==='image/png'?'.png':
   asset.mime_type==='image/webp'?'.webp':'.pdf');
  return new Response(bytes,{
   status:200,
   headers:{
    ...noStore,
    'Content-Type':asset.mime_type,
    'Content-Length':String(bytes.byteLength),
    'Content-Disposition':(asset.mime_type==='application/pdf'?'attachment':'inline')+
      '; filename="'+filename+'"',
    'Content-Security-Policy':"default-src 'none'; sandbox",
    'Cross-Origin-Resource-Policy':'same-origin'
   }
  });
 }catch{return new Response('Private asset unavailable',{status:503,headers:noStore});}
}
