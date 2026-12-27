import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 validateBrandProfile,brandFromForm,assetMetaFromForm,detectBrandFile,
 storageObjectPath,BRAND_ASSET_MAX_BYTES,BRAND_ASSET_MIME
} from '../lib/generation/brand-profiles.mjs';
import {createCampaignProductionKit} from '../lib/generation/campaign-production-kit.mjs';

const user='22d267c2-e713-4c34-8315-3a9a74bbbc96';
const asset='b11a6c12-3b93-48e0-b6c9-7644e952908f';
const brand=()=>({
 name:'Community Growth Brand',tagline:'Build what matters',
 primary_color:'#0a0a0a',secondary_color:'#FFFFFF',accent_color:'#d4af37',
 typography:'Inter and serif headlines',
 voice:'Academic but approachable',audience:'Nonprofit fundraising directors',
 approved_message:'Evidence-based local impact',avoid_phrases:'Guaranteed outcomes',
 visual_rules:'Clean layouts and meaningful photos',website_url:'https://example.org',
 status:'active'
});
const brief={
 template_id:'nonprofit',title:'Giving Day',audience:'Local donors and community leaders',
 objective:'Raise campaign funding for training',
 key_message:'Help community learners access skills',call_to_action:'Donate today',
 tone:'warm',status:'draft',channels:['instagram','email'],project_id:null,
 brand_id:asset
};
test('Brand validation normalizes palette and permits a secure organization URL',()=>{
 const b=validateBrandProfile(brand());
 assert.equal(b.primary_color,'#0A0A0A');
 assert.equal(b.accent_color,'#D4AF37');
 assert(Object.isFrozen(b));
 const f=new FormData();
 for(const [key,value] of Object.entries(brand()))f.set(key,value);
 assert.equal(brandFromForm(f).name,'Community Growth Brand');
});
test('Brand profile rejects untrusted website, colors, status and excessive notes',()=>{
 assert.throws(()=>validateBrandProfile({...brand(),website_url:'http://example.org'}),/Invalid website/);
 assert.throws(()=>validateBrandProfile({...brand(),primary_color:'red'}),/Invalid primary_color/);
 assert.throws(()=>validateBrandProfile({...brand(),status:'public'}),/Invalid brand status/);
 assert.throws(()=>validateBrandProfile({...brand(),visual_rules:'x'.repeat(701)}),/Invalid visual rules/);
 assert.throws(()=>validateBrandProfile({...brand(),website_url:'https://user:secret@example.org'}),/Invalid website/);
});
test('Creative asset metadata requires acknowledged rights, valid tags and approved types',()=>{
 const f=new FormData();
 for(const [k,v] of Object.entries({title:'Primary brand logo',kind:'logo',notes:'Approved by owner',tags:'logo, primary',rights:'owned',rights_confirmed:'on'}))f.set(k,v);
 const a=assetMetaFromForm(f,{forUpload:true});
 assert.deepEqual(a.tags,['logo','primary']);
 assert.equal(a.rights,'owned');
 f.delete('rights_confirmed');
 assert.throws(()=>assetMetaFromForm(f,{forUpload:true}),/rights must be confirmed/);
 f.set('rights_confirmed','on');f.set('tags','repeat, repeat');
 assert.throws(()=>assetMetaFromForm(f,{forUpload:true}),/Invalid asset tags/);
});
test('File signatures determine type, not untrusted file name or MIME metadata',()=>{
 assert.equal(detectBrandFile(Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0])).mime,'image/png');
 assert.equal(detectBrandFile(Uint8Array.from([255,216,255,224,0,1,2,3,4,5,6,7])).ext,'.jpg');
 assert.equal(detectBrandFile(Uint8Array.from([82,73,70,70,0,0,0,0,87,69,66,80])).mime,'image/webp');
 assert.equal(detectBrandFile(new TextEncoder().encode('%PDF-1.7 new')).mime,'application/pdf');
 assert.throws(()=>detectBrandFile(new TextEncoder().encode('<svg onload=x>')),/Unsupported/);
 assert.throws(()=>detectBrandFile(new Uint8Array(BRAND_ASSET_MAX_BYTES+1)),/Invalid asset size/);
 assert.equal(storageObjectPath(user,asset,'image/png'),user+'/'+asset+'.png');
 assert.equal(BRAND_ASSET_MIME['application/pdf'],'.pdf');
 assert.throws(()=>storageObjectPath(user,'../x','image/png'),/Invalid identifier/);
});
test('Brand profile enriches campaign draft instructions without provider access',()=>{
 const original=createCampaignProductionKit(brief);
 const branded=createCampaignProductionKit(brief,brand());
 assert.equal(branded.length,8);
 assert.equal(original.length,8);
 assert(branded.every(x=>x.body.includes('Brand direction:')));
 assert(branded.some(x=>x.body.includes('Community Growth Brand')));
 assert(branded.some(x=>x.body.includes('#D4AF37')));
 assert(branded.some(x=>x.body.includes('Guaranteed outcomes')));
 assert(branded.every(x=>x.body.length<=3000));
 assert(original.every(x=>!x.body.includes('Brand direction:')));
});
test('Storage and table policies are private; never authorized for public uploads',()=>{
 const ddl=readFileSync(new URL('../db/generation/sprint-04e-brands-assets.sql',import.meta.url),'utf8');
 const route=readFileSync(new URL('../app/api/brand-assets/route.js',import.meta.url),'utf8');
 const read=readFileSync(new URL('../app/api/brand-assets/[id]/route.js',import.meta.url),'utf8');
 assert.match(ddl,/nomad_brand_asset_parent/);
 assert.match(ddl,/nomad_brand_asset_limit_trigger/);
 assert.match(ddl,/nomad_brand_storage_read/);
 assert.match(ddl,/nomad_brand_storage_insert/);
 assert.match(ddl,/public=false/);
 assert.match(ddl,/nomad_campaign_brand_owner/);
 assert.match(route,/detectBrandFile/);
 assert.match(route,/rights_confirmed|assetMetaFromForm/);
 assert.match(read,/currentCustomer/);
 assert.match(read,/brandStorageObjectEndpoint/);
 assert.doesNotMatch(route+read,/SUPPLIER_SPENDING_AUTHORIZED\s*=\s*true|REAL_PROVIDER_USAGE_ENABLED\s*=\s*true/);
});
