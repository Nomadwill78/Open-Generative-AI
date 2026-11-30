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
  let design=null;
  if(brand){
   const rows=await supabaseRequest('/rest/v1/nomad_brand_design_kits?select=preset,layout,button_style,background_style,primary_logo_id,alternate_logo_id&brand_id=eq.'+
     encodeURIComponent(brand.id)+'&user_id=eq.'+encodeURIComponent(customer.user.id)+'&limit=1',{token:customer.token});
   design=Array.isArray(rows)?rows[0]||null:null;
  }
  const kit=createCampaignProductionKit(brief,brand,design);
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
 let assetId;
 try{assetId=validateCampaignId(String(form.get('asset_id')||''));}
 catch{redirect(view(id,'invalid'));}
 const body=String(form.get('body')||'').trim();
 const action=String(form.get('review_action')||'');
 const note=String(form.get('note')||'').trim();
 if(!['save','submit','approve','request_changes','reopen','comment'].includes(action)
  ||note.length>1200||(action!=='comment'&&(body.length<12||body.length>3000)))
  redirect(view(id,'invalid'));
 try{
  // All writes are serializable under the locked row; direct owner PATCH is denied.
  await supabaseRequest('/rest/v1/rpc/nomad_change_asset',{
   method:'POST',token:customer.token,
   body:{p_campaign:id,p_asset:assetId,p_action:action,p_body:body,p_note:note}
  });
 }catch{redirect(view(id,'error'));}
 redirect(view(id,action==='approve'?'approved':action==='submit'?'review':
  action==='comment'?'commented':action==='request_changes'?'changes':
  action==='reopen'?'reopened':'saved'));
}
