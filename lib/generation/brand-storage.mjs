// Server-only Supabase Storage access. Never expose JWTs in client URLs.
import {sandboxBrandWorkspace} from './brand-profiles.mjs';
export const BRAND_BUCKET='nomad-brand-assets';
export function brandStorageUrl(path){
 if(!sandboxBrandWorkspace())throw new Error('Brand storage disabled outside sandbox');
 if(typeof path!=='string'||!path.startsWith('/storage/v1/'))throw new Error('Invalid storage path');
 return 'https://srybidmpvzgddjvcxugz.supabase.co'+path;
}
export async function brandStorageFetch(path,{token,method='GET',body,mime}={}){
 if(typeof token!=='string'||token.length<20)throw new Error('Authenticated user required');
 const headers={
  apikey:process.env.NOMAD_SUPABASE_PUBLISHABLE_KEY,
  Authorization:'Bearer '+token
 };
 if(mime)headers['Content-Type']=mime;
 const response=await fetch(brandStorageUrl(path),{
  method,headers,body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000)
 });
 if(!response.ok)throw new Error('Private asset storage unavailable');
 return response;
}
export function brandStorageObjectEndpoint(storagePath,{download=false}={}){
 if(typeof storagePath!=='string'||
  !/^[0-9a-f-]{36}[/][0-9a-f-]{36}[.](png|jpg|webp|pdf)$/.test(storagePath))
  throw new Error('Invalid stored asset identifier');
 const segments=storagePath.split('/').map(encodeURIComponent).join('/');
 return '/storage/v1/object/'+(download?'authenticated/':'')+BRAND_BUCKET+'/'+segments;
}
