import {NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {currentCustomer,supabaseRequest} from '../../../lib/commerce/auth-server';
import {
 sandboxBrandWorkspace,brandUUID,assetMetaFromForm,detectBrandFile,
 BRAND_ASSET_MAX_BYTES,storageObjectPath
} from '../../../lib/generation/brand-profiles.mjs';
import {brandStorageFetch,brandStorageObjectEndpoint} from '../../../lib/generation/brand-storage.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';

const jump=(request,id,notice)=>{
 const url=new URL('/brands',request.url);
 if(id)url.searchParams.set('brand_id',id);
 url.searchParams.set('notice',notice);
 return NextResponse.redirect(url,303);
};
export async function POST(request){
 if(!sandboxBrandWorkspace())return jump(request,null,'disabled');
 const origin=request.headers.get('origin');
 if(!origin||origin!==new URL(request.url).origin)
  return new Response('Forbidden',{status:403});
 const declared=Number(request.headers.get('content-length')||0);
 if(declared>BRAND_ASSET_MAX_BYTES+256*1024)return jump(request,null,'file-too-large');
 const customer=await currentCustomer();
 if(!customer)return jump(request,null,'login');
 let id,meta,file,bytes,type;
 try{
  const form=await request.formData();
  id=brandUUID(String(form.get('brand_id')||''));
  meta=assetMetaFromForm(form,{forUpload:true});
  const brand=await supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,status&id=eq.'+
   encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(customer.user.id)+'&limit=1',
   {token:customer.token});
  if(!Array.isArray(brand)||brand.length!==1||brand[0].status!=='active')
   throw new Error('Active owned brand required');
  file=form.get('file');
  if(!file||typeof file.arrayBuffer!=='function'||file.size<12||
     file.size>BRAND_ASSET_MAX_BYTES)throw new Error('Invalid file size');
  bytes=new Uint8Array(await file.arrayBuffer());
  type=detectBrandFile(bytes);
  if(file.type&&file.type!==type.mime)throw new Error('File MIME mismatch');
 }catch{return jump(request,id,'invalid-upload');}
 const assetId=randomUUID();
 const storagePath=storageObjectPath(customer.user.id,assetId,type.mime);
 let uploaded=false;
 try{
  await brandStorageFetch(brandStorageObjectEndpoint(storagePath),{
   token:customer.token,method:'POST',body:bytes,mime:type.mime
  });
  uploaded=true;
  await supabaseRequest('/rest/v1/nomad_brand_assets',{
   token:customer.token,method:'POST',
   body:{
    id:assetId,user_id:customer.user.id,brand_id:id,
    storage_path:storagePath,mime_type:type.mime,byte_size:bytes.byteLength,
    ...meta
   }
  });
 }catch{
  if(uploaded)try{
   await brandStorageFetch(brandStorageObjectEndpoint(storagePath),{
    token:customer.token,method:'DELETE'
   });
  }catch{}
  return jump(request,id,'upload-error');
 }
 return jump(request,id,'uploaded');
}
