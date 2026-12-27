'use server';
import {redirect} from 'next/navigation';
import {currentCustomer,supabaseRequest} from '../../../lib/commerce/auth-server';
import {brandUUID,sandboxBrandWorkspace} from '../../../lib/generation/brand-profiles.mjs';
import {designFromForm} from '../../../lib/generation/brand-design.mjs';
export async function saveBrandDesign(form){
 if(!sandboxBrandWorkspace())redirect('/brands?notice=disabled');
 const customer=await currentCustomer();
 if(!customer)redirect('/account?notice=login');
 let brandId,validated;
 try{
  brandId=brandUUID(String(form.get('brand_id')||''));
  validated=designFromForm(form);
 }catch{redirect('/brands?notice=invalid');}
 try{
  await supabaseRequest('/rest/v1/rpc/nomad_save_brand_design',{
   method:'POST',token:customer.token,
   body:{
    p_brand:brandId,p_preset:validated.preset,p_layout:validated.layout,
    p_button:validated.button_style,p_background:validated.background_style,
    p_primary:validated.primary_logo_id,p_alternate:validated.alternate_logo_id
   }
  });
 }catch{redirect('/brands/kit?brand_id='+encodeURIComponent(brandId)+'&notice=error');}
 redirect('/brands/kit?brand_id='+encodeURIComponent(brandId)+'&notice=saved');
}
