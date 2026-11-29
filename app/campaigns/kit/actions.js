'use server';
import {redirect} from 'next/navigation';
import {currentCustomer,supabaseRequest} from '../../../lib/commerce/auth-server';
import {validateCampaignId} from '../../../lib/generation/campaign-briefs.mjs';
import {createCampaignProductionKit} from '../../../lib/generation/campaign-production-kit.mjs';

const base='/campaigns/kit';
function sandbox(){
 return process.env.VERCEL_ENV==='preview'
   && process.env.NOMAD_MOCK_DATABASE_REF==='srybidmpvzgddjvcxugz'
   && process.env.NOMAD_SUPABASE_URL==='https://srybidmpvzgddjvcxugz.supabase.co';
}
function campaignId(form){
 try{return validateCampaignId(String(form.get('campaign_id')||''));}
 catch{redirect('/campaigns?notice=invalid');}
}
const view=(id,notice)=>base+'?campaign_id='+encodeURIComponent(id)+'&notice='+notice;
async function ownedBrief(customer,id){
 const rows=await supabaseRequest('/rest/v1/nomad_campaign_briefs?select=id,template_id,title,audience,objective,key_message,call_to_action,channels,tone,status,project_id,brand_id,updated_at&id=eq.'+
 encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(customer.user.id)+'&limit=1',
 {token:customer.token});
 if(!Array.isArray(rows)||rows.length!==1)throw new Error('Campaign unavailable');
 return rows[0];
}
export async function initializeProductionKit(form){
 if(!sandbox())redirect('/campaigns?notice=disabled');
 const customer=await currentCustomer();
 if(!customer)redirect('/account?notice=login');
 const id=campaignId(form);
 try{
  const brief=await ownedBrief(customer,id);
  let brand=null;
  if(brief.brand_id){
   const rows=await supabaseRequest('/rest/v1/nomad_brand_profiles?select=id,name,tagline,primary_color,secondary_color,accent_color,typography,voice,audience,approved_message,avoid_phrases,visual_rules,website_url,status,updated_at&id=eq.'+
    encodeURIComponent(brief.brand_id)+'&user_id=eq.'+encodeURIComponent(customer.user.id)+'&limit=1',{token:customer.token});
   if(!Array.isArray(rows)||rows.length!==1)throw new Error('Brand unavailable');
   brand=rows[0];
  }
  const kit=createCampaignProductionKit(brief,brand);
  await supabaseRequest('/rest/v1/rpc/nomad_create_campaign_kit',{
   method:'POST',token:customer.token,
   body:{p_campaign:id,p_assets:kit}
  });
 }catch{redirect(view(id,'error'));}
 redirect(view(id,'created'));
}
export async function saveProductionAsset(form){
 if(!sandbox())redirect('/campaigns?notice=disabled');
 const customer=await currentCustomer();
 if(!customer)redirect('/account?notice=login');
 const id=campaignId(form);
 const assetId=String(form.get('asset_id')||'');
 let validAssetId;
 try{validAssetId=validateCampaignId(assetId);}catch{redirect(view(id,'invalid'));}
 const body=String(form.get('body')||'').trim();
 const status=String(form.get('status')||'');
 if(body.length<12||body.length>3000||!['draft','review','approved'].includes(status))
  redirect(view(id,'invalid'));
 try{
  // Scope every update to the owner AND the selected campaign and asset.
  await supabaseRequest('/rest/v1/nomad_campaign_assets?id=eq.'+
   encodeURIComponent(validAssetId)+'&campaign_id=eq.'+encodeURIComponent(id)+
   '&user_id=eq.'+encodeURIComponent(customer.user.id),{
   method:'PATCH',token:customer.token,body:{body,status}
  });
 }catch{redirect(view(id,'error'));}
 redirect(view(id,'saved'));
}
