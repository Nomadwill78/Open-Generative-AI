import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCampaignProductionKit} from '../lib/generation/campaign-production-kit.mjs';

const brief={
 template_id:'nonprofit',title:'Community Giving Day',audience:'Local donors and community partners',
 objective:'Recruit fifty recurring supporters',key_message:'Support accessible skills training',
 call_to_action:'Donate to the community fund',channels:['instagram','email'],
 tone:'warm',status:'draft',project_id:null
};
test('One brief yields eight deterministic original cross-channel deliverables',()=>{
 const a=createCampaignProductionKit(brief);
 const b=createCampaignProductionKit(brief);
 assert.deepEqual(a,b);
 assert.equal(a.length,8);
 assert.deepEqual(a.map(x=>x.key),[
  'social-primary','social-followup','ad-copy','image-hero',
  'image-secondary','video-short','email-outreach','posting-calendar'
 ]);
 assert.deepEqual(a.map(x=>x.kind),[
  'social','social','ad','image-prompt','image-prompt','video-script','email','schedule'
 ]);
 assert.equal(a[0].channel,'instagram');
 assert.equal(a[1].channel,'email');
 assert(a.every(x=>x.body.length>=12&&x.body.length<=3000));
 assert(a.every(x=>x.day>=0&&x.day<=30));
 assert(a.every(Object.isFrozen));
 assert(a.every(x=>!Object.hasOwn(x,'user_id')&&!Object.hasOwn(x,'supplier')));
});
test('Campaign-specific copy uses customer-provided claims only',()=>{
 const n=createCampaignProductionKit(brief);
 assert(n.some(x=>x.body.includes('Support accessible skills training')));
 assert(n.some(x=>x.body.includes('Donate to the community fund')));
 assert(n.some(x=>x.body.includes('verified impact')));
 const m=createCampaignProductionKit({...brief,template_id:'music-release'});
 assert(m.some(x=>x.body.includes('licensed music')));
 const s=createCampaignProductionKit({...brief,template_id:'small-business'});
 assert(s.some(x=>x.body.includes('unverifiable customer testimonials')));
});
test('Invalid templates, channel duplicates, missing content are rejected',()=>{
 assert.throws(()=>createCampaignProductionKit({...brief,template_id:'unsupported'}),/Unknown campaign template/);
 assert.throws(()=>createCampaignProductionKit({...brief,channels:['email','email']}),/Invalid campaign channels/);
 assert.throws(()=>createCampaignProductionKit({...brief,audience:'a'}),/Invalid audience/);
});
test('Production-kit schema enforces ownership, fixed slots, idempotency and no payment paths',()=>{
 const sql=readFileSync(new URL('../db/generation/sprint-04d-production-kits.sql',import.meta.url),'utf8');
 assert.match(sql,/nomad_campaign_assets.*enable row level security/);
 assert.match(sql,/nomad_campaign_assets_read/);
 assert.match(sql,/nomad_campaign_assets_insert/);
 assert.match(sql,/nomad_campaign_assets_update/);
 assert.match(sql,/foreign key\(campaign_id,user_id\)/);
 assert.match(sql,/unique\(campaign_id,asset_key\)/);
 assert.match(sql,/on conflict \(campaign_id,asset_key\) do nothing/);
 assert.match(sql,/v_user uuid := \(select auth.uid\(\)\)/);
 assert.match(sql,/jsonb_array_length\(p_assets\)<>8/);
 assert.doesNotMatch(sql,/SUPPLIER_SPENDING_AUTHORIZED\s*=\s*true|generation_enabled\s*=\s*true/);
});
