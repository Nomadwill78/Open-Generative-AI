'use server';
import {redirect} from 'next/navigation';
import {currentCustomer,supabaseRequest} from '../../lib/commerce/auth-server';
import {campaignFromForm,validateCampaignId} from '../../lib/generation/campaign-briefs.mjs';

function previewOnly(){
 return process.env.VERCEL_ENV==='preview'
   && process.env.NOMAD_MOCK_DATABASE_REF==='srybidmpvzgddjvcxugz'
   && process.env.NOMAD_SUPABASE_URL==='https://srybidmpvzgddjvcxugz.supabase.co';
}
export async function saveCampaignBrief(form){
 if(!previewOnly())redirect('/campaigns?notice=disabled');
 const customer=await currentCustomer();
 if(!customer)redirect('/account?notice=login');
 let validated,id;
 try{
  validated=campaignFromForm(form);
  const candidate=String(form.get('campaign_id')||'').trim();
  id=candidate?validateCampaignId(candidate):null;
 }catch{redirect('/campaigns?notice=invalid');}
 try{
  if(id){
   const result=await supabaseRequest('/rest/v1/nomad_campaign_briefs?id=eq.'+
    encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(customer.user.id),{
     method:'PATCH',token:customer.token,
     body:{title:validated.title,audience:validated.audience,
      objective:validated.objective,key_message:validated.key_message,
      call_to_action:validated.call_to_action,channels:validated.channels,
      tone:validated.tone,status:validated.status,brand_id:validated.brand_id},
   });
   // Preserve original project and template on update; editing changes require a new brief.
   void result;
  }else{
   await supabaseRequest('/rest/v1/nomad_campaign_briefs',{
    method:'POST',token:customer.token,
    body:{...validated,user_id:customer.user.id}
   });
  }
 }catch{redirect('/campaigns?notice=error');}
 redirect('/campaigns?notice=saved');
}
