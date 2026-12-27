'use server';
import {redirect} from 'next/navigation';
import {currentCustomer,supabaseRequest} from '../../lib/commerce/auth-server';
import {brandFromForm,brandUUID,assetMetaFromForm,sandboxBrandWorkspace} from '../../lib/generation/brand-profiles.mjs';
import {brandStorageFetch,brandStorageObjectEndpoint} from '../../lib/generation/brand-storage.mjs';

const view=(id,notice)=>'/brands?brand_id='+encodeURIComponent(id)+'&notice='+notice;
async function session(){
 if(!sandboxBrandWorkspace())redirect('/brands?notice=disabled');
 const c=await currentCustomer();
 if(!c)redirect('/account?notice=login');
 return c;
}
async function ownedBrand(customer,id){
 const rows=await supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,status&id=eq.'+
 encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(customer.user.id)+'&limit=1',{token:customer.token});
 if(!Array.isArray(rows)||rows.length!==1)throw new Error('Brand not accessible');
 return rows[0];
}
export async function saveBrandProfile(form){
 const customer=await session();
 let brand,id=null;
 try{
  brand=brandFromForm(form);
  const v=String(form.get('brand_id')||'').trim();
  if(v)id=brandUUID(v);
 }catch{redirect('/brands?notice=invalid');}
 try{
  if(id){
   await ownedBrand(customer,id);
   await supabaseRequest('/rest/v1/nomad_brand_profiles?id=eq.'+encodeURIComponent(id)+
    '&user_id=eq.'+encodeURIComponent(customer.user.id),{
    token:customer.token,method:'PATCH',body:brand
   });
  }else{
   // Generate IDs server-side and return directly to the newly created profile.
   const {randomUUID}=await import('node:crypto');
   id=randomUUID();
   await supabaseRequest('/rest/v1/nomad_brand_profiles',{
    token:customer.token,method:'POST',body:{id,user_id:customer.user.id,...brand}
   });
  }
 }catch{redirect('/brands?notice=error');}
 redirect(view(id,'saved'));
}
export async function saveBrandAssetDetails(form){
 const customer=await session();
 let id,assetId,values;
 try{
  id=brandUUID(String(form.get('brand_id')||''));
  assetId=brandUUID(String(form.get('asset_id')||''));
  values=assetMetaFromForm(form);
 }catch{redirect('/brands?notice=invalid');}
 try{
  const rows=await supabaseRequest('/rest/v1/nomad_brand_assets?select=id&brand_id=eq.'+
   encodeURIComponent(id)+'&id=eq.'+encodeURIComponent(assetId)+'&user_id=eq.'+
   encodeURIComponent(customer.user.id)+'&limit=1',{token:customer.token});
  if(!Array.isArray(rows)||rows.length!==1)throw new Error('Asset not accessible');
  await supabaseRequest('/rest/v1/nomad_brand_assets?id=eq.'+
   encodeURIComponent(assetId)+'&user_id=eq.'+encodeURIComponent(customer.user.id),{
   token:customer.token,method:'PATCH',body:values
  });
 }catch{redirect(view(id,'error'));}
 redirect(view(id,'asset-saved'));
}
export async function deleteBrandAsset(form){
 const customer=await session();
 let id,assetId;
 try{
  id=brandUUID(String(form.get('brand_id')||''));
  assetId=brandUUID(String(form.get('asset_id')||''));
  if(form.get('confirm')!=='remove')throw new Error('Removal not confirmed');
 }catch{redirect('/brands?notice=invalid');}
 try{
  const rows=await supabaseRequest('/rest/v1/nomad_brand_assets?select=id,storage_path&brand_id=eq.'+
   encodeURIComponent(id)+'&id=eq.'+encodeURIComponent(assetId)+
   '&user_id=eq.'+encodeURIComponent(customer.user.id)+'&limit=1',{token:customer.token});
  if(!Array.isArray(rows)||rows.length!==1)throw new Error('Asset not accessible');
  const endpoint=brandStorageObjectEndpoint(rows[0].storage_path);
  // Delete the storage object through the supported API, not storage.objects SQL.
  await brandStorageFetch(endpoint,{token:customer.token,method:'DELETE'});
  await supabaseRequest('/rest/v1/nomad_brand_assets?id=eq.'+encodeURIComponent(assetId)+
   '&brand_id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+
   encodeURIComponent(customer.user.id),{token:customer.token,method:'DELETE'});
 }catch{redirect(view(id,'error'));}
 redirect(view(id,'deleted'));
}
