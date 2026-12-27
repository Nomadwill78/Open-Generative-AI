// Sprint 4B: no-spend Google/fal integration planner.
import {createHash} from 'node:crypto';
import {
 REAL_PROVIDER_PRICE_PROPOSALS,REAL_PROVIDER_USAGE_ENABLED,
 SUPPLIER_SPENDING_AUTHORIZED,SUPPLIER_PILOT_TOTAL_BUDGET_CENTS
} from './provider-credit-proposals.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Human-vetted direct Google image and fal queued video APIs.
// Model names/offerings must be reconfirmed with providers before paid enablement.
const allowlisted=Object.freeze({
 'image-gemini-lite-1k':{provider:'google',model:'gemini-3.1-flash-lite-image',output:'1024px'},
 'image-gemini-flash-1k':{provider:'google',model:'gemini-3.1-flash-image',output:'1024px'},
 'image-gemini-flash-2k':{provider:'google',model:'gemini-3.1-flash-image',output:'2048px'},
 'image-gemini-flash-4k':{provider:'google',model:'gemini-3.1-flash-image',output:'4096px'},
 'video-fal-h3-turbo-5s':{provider:'fal',model:'minimax/h3-max-turbo/text-to-video',output:'5 sec'},
 'video-fal-h3-turbo-10s':{provider:'fal',model:'minimax/h3-max-turbo/text-to-video',output:'10 sec'}
});

export function prepareSupplierPilotPlan({requestKey,tierId,prompt,maximumSupplierCents}){
 if(!UUID.test(requestKey??''))throw new Error('Invalid idempotency key');
 const profile=allowlisted[tierId];
 if(!profile)throw new Error('Supplier tier not allowlisted');
 if(typeof prompt!=='string'||prompt.trim().length<5||
    prompt.trim().length>500||Buffer.byteLength(prompt.trim(),'utf8')>1800)
   throw new Error('Prompt outside development limits');
 const approval=REAL_PROVIDER_PRICE_PROPOSALS.find(p=>p.id===tierId);
 if(!approval||!approval.approvedForFuturePilotDevelopment)
   throw new Error('Pilot tier not approved');
 if(approval.provider.toLowerCase()!==profile.provider||approval.model!==profile.model)
   throw new Error('Provider model mismatch');
 const retailCents=approval.credits;
 const baselineCents=Math.ceil(approval.supplierListUsd*100);
 const supplierMaxAllowedCents=Math.floor(retailCents*0.25);
 // The provider's MAX inclusive of inputs, video duration, retries and tax must
 // fit this quote; callers cannot choose a lower-than-baseline value.
 if(!Number.isSafeInteger(maximumSupplierCents)||
     maximumSupplierCents<baselineCents||
     maximumSupplierCents>supplierMaxAllowedCents||
     maximumSupplierCents>SUPPLIER_PILOT_TOTAL_BUDGET_CENTS)
   throw new Error('Supplier cost quote outside approved envelope');
 const promptFingerprint=createHash('sha256').update(prompt.trim()).digest('hex');
 return Object.freeze({
  requestKey,tierId,provider:profile.provider,model:profile.model,
  output:profile.output,retailCredits:approval.credits,
  baselineCents,maximumSupplierCents,promptFingerprint,
  planningOnly:true,mayCallProvider:false,
  supplierUrl:null
 });
}

export async function dispatchSupplierPilot(_plan){
 // A future isolated Supabase Edge worker must enforce a DB reservation,
 // vendor prepaid spend cap, receipt reconciliation and per-provider kill switch.
 // Intentionally no fetch/network path, even if flags were changed elsewhere.
 if(!REAL_PROVIDER_USAGE_ENABLED||!SUPPLIER_SPENDING_AUTHORIZED)
  throw new Error('Supplier spending disabled by business authorization');
 throw new Error('Supplier adapter uncommissioned: no live provider calls implemented');
}
