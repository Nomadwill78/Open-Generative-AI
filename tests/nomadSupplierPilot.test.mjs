import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {prepareSupplierPilotPlan,dispatchSupplierPilot} from '../lib/generation/supplier-pilot-planner.mjs';
import {
 REAL_PROVIDER_USAGE_ENABLED,SUPPLIER_SPENDING_AUTHORIZED,
 SUPPLIER_PILOT_TOTAL_BUDGET_CENTS
} from '../lib/generation/provider-credit-proposals.mjs';

const base=(tierId='image-gemini-lite-1k',maximumSupplierCents=5)=>({
 tierId,maximumSupplierCents,requestKey:randomUUID(),prompt:'A clean photographic product portrait'
});
test('Supplier pilot remains locked and capped to 1000 cents',()=>{
 assert.equal(SUPPLIER_PILOT_TOTAL_BUDGET_CENTS,1000);
 assert.equal(SUPPLIER_SPENDING_AUTHORIZED,false);
 assert.equal(REAL_PROVIDER_USAGE_ENABLED,false);
});
test('Planning-only Gemini and fal request tiers enforce approved cost envelope',()=>{
 const google=prepareSupplierPilotPlan(base());
 assert.equal(google.provider,'google');
 assert.equal(google.model,'gemini-3.1-flash-lite-image');
 assert.equal(google.maximumSupplierCents,5);
 assert.equal(google.mayCallProvider,false);
 assert.equal(google.supplierUrl,null);
 assert.equal(google.planningOnly,true);
 assert.match(google.promptFingerprint,/^[a-f0-9]{64}$/);
 const fal=prepareSupplierPilotPlan(base('video-fal-h3-turbo-5s',10));
 assert.equal(fal.model,'minimax/h3-max-turbo/text-to-video');
 assert.equal(fal.provider,'fal');
 assert.throws(()=>prepareSupplierPilotPlan(base('video-runway-turbo-5s',40)),/not allowlisted/);
 assert.throws(()=>prepareSupplierPilotPlan(base('image-gemini-lite-1k',3)),/outside approved envelope/);
 assert.throws(()=>prepareSupplierPilotPlan(base('image-gemini-lite-1k',7)),/outside approved envelope/);
 assert.throws(()=>prepareSupplierPilotPlan(base('video-fal-h3-turbo-10s',1200)),/outside approved envelope/);
 assert.throws(()=>prepareSupplierPilotPlan({...base(),requestKey:'not-a-uuid'}),/idempotency/);
 assert.throws(()=>prepareSupplierPilotPlan({...base(),prompt:'x'}),/Prompt outside/);
});
test('Supplier dispatch cannot contact either provider or spend money',async()=>{
 const original=globalThis.fetch;
 let outbound=0;
 globalThis.fetch=async()=>{outbound++;throw new Error('NETWORK MUST BE DISABLED');};
 try{
  await assert.rejects(dispatchSupplierPilot(prepareSupplierPilotPlan(base())),/spending disabled/);
  assert.equal(outbound,0);
 }finally{globalThis.fetch=original;}
});
test('USD database admission is transactional, service-only, and denied by default',()=>{
 const file=readFileSync(new URL('../db/generation/sprint-04b-supplier-commitments.sql',import.meta.url),'utf8');
 const helper=readFileSync(new URL('../db/generation/sprint-04b-supplier-auth-guard.sql',import.meta.url),'utf8');
 assert.match(file,/cash_outlay_cents \+ unpaid_supplier_liability_cents \+ reserved_supplier_cents/);
 assert.match(file,/where singleton=true for update/);
 assert.match(file,/if not b.spending_authorized or not b.generation_enabled/);
 assert.match(file,/Supplier USD budget exceeded/);
 assert.match(file,/Supplier idempotency conflict/);
 const settled=readFileSync(new URL('../db/generation/sprint-04b-offline-settlement.sql',import.meta.url),'utf8');
 assert.match(settled,/reserved jobs may still be reconciled/);
 assert.doesNotMatch(settled,/if not b.spending_authorized/);
 const monitor=readFileSync(new URL('../db/generation/sprint-04b-supplier-monitoring.sql',import.meta.url),'utf8');
 const revision=readFileSync(new URL('../db/generation/sprint-04b-revise-10-dollar-cap.sql',import.meta.url),'utf8');
 assert.match(revision,/total_cash_ceiling_cents=1000/);
 assert.match(revision,/max_supplier_cents between 1 and 1000/);
 assert.match(revision,/v_total >= 750/);
 assert.match(monitor,/nomad-supplier-ops-scan/);
 assert.match(monitor,/supplier_budget/);
 assert.match(monitor,/supplier_stale/);
 assert.match(file,/revoke all on function public\.nomad_supplier_reserve/);
 assert.match(file,/grant execute on function public\.nomad_supplier_reserve/);
 assert.match(helper,/security definer/);
 assert.match(helper,/nomad_ops\.supplier_user_verified/);
 assert.match(helper,/revoke all on function nomad_ops\.supplier_user_verified/);
});
