import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 CAMPAIGN_TEMPLATES,CAMPAIGN_CHANNELS,
 validateCampaignBrief,campaignFromForm,validateCampaignId
} from '../lib/generation/campaign-briefs.mjs';

const good=()=>({
 template_id:'nonprofit',
 title:'Spring giving campaign',
 audience:'Local donors and neighborhood partners',
 objective:'Recruit 50 individual donors',
 key_message:'Support accessible after-school learning in our community',
 call_to_action:'Give today',
 channels:['instagram','email'],tone:'warm',status:'draft',project_id:null
});
test('All three launch campaign templates are available',()=>{
 assert.deepEqual(CAMPAIGN_TEMPLATES.map(x=>x.id),['small-business','nonprofit','music-release']);
 assert(CAMPAIGN_CHANNELS.includes('linkedin'));
});
test('A complete brief passes and is normalized without generating content',()=>{
 const d=validateCampaignBrief({...good(),title:'  Spring  giving campaign  '});
 assert.equal(d.title,'Spring giving campaign');
 assert.equal(d.status,'draft');
 assert.deepEqual(d.channels,['instagram','email']);
 assert(Object.isFrozen(d));
});
test('Rejects unapproved template, status, tone, channels and oversized content',()=>{
 assert.throws(()=>validateCampaignBrief({...good(),template_id:'unrestricted'}),/Unknown campaign template/);
 assert.throws(()=>validateCampaignBrief({...good(),tone:'unfiltered'}),/Unknown campaign tone/);
 assert.throws(()=>validateCampaignBrief({...good(),status:'published'}),/Unknown campaign status/);
 assert.throws(()=>validateCampaignBrief({...good(),channels:[]}),/Invalid campaign channels/);
 assert.throws(()=>validateCampaignBrief({...good(),channels:['facebook','facebook']}),/Invalid campaign channels/);
 assert.throws(()=>validateCampaignBrief({...good(),channels:['admin']}),/Invalid campaign channels/);
 assert.throws(()=>validateCampaignBrief({...good(),audience:'a'.repeat(1001)}),/Invalid audience/);
 assert.throws(()=>validateCampaignBrief({...good(),project_id:'bad'}),/Invalid associated project/);
 assert.throws(()=>validateCampaignId('x'),/Invalid campaign ID/);
});
test('FormData collects checked channels and validates all input',()=>{
 const f=new FormData();for(const [k,v] of Object.entries(good())){
  if(k==='channels')v.forEach(x=>f.append(k,x));
  else if(v!==null)f.append(k,v);
 }
 const x=campaignFromForm(f);
 assert.equal(x.template_id,'nonprofit');
 assert.deepEqual(x.channels,['instagram','email']);
});
test('Database uses RLS and does not enable provider billing',()=>{
 const ddl=readFileSync(new URL('../db/generation/sprint-04c-campaign-briefs.sql',import.meta.url),'utf8');
 assert.match(ddl,/enable row level security/);
 assert.match(ddl,/nomad_campaign_select/);
 assert.match(ddl,/nomad_campaign_insert/);
 assert.match(ddl,/nomad_campaign_update/);
 assert.match(ddl,/auth\.uid\(\)/);
 assert.match(ddl,/foreign key\(project_id,user_id\)/);
 assert.match(ddl,/revoke update on public\.nomad_campaign_briefs/);
 assert.doesNotMatch(ddl,/supplier_spending_authorized\s*=\s*true|generation_enabled\s*=\s*true/);
});
