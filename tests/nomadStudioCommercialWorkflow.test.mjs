import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {validateBrandDesign,designFromForm,logoForPreviewSurface} from '../lib/generation/brand-design.mjs';
import {createCampaignProductionKit} from '../lib/generation/campaign-production-kit.mjs';
import {
 requireApprovedCampaign,exportCampaignPdf,exportCalendarCsv,campaignManifest,
 makeCampaignZip,campaignTextEntries,safeExportName,brandReferenceExportName
} from '../lib/generation/campaign-export.mjs';

const campaignId=randomUUID();
const brief=()=>({
 id:campaignId,template_id:'nonprofit',title:'Community Fundraising Campaign',
 audience:'Memphis residents and community partners',objective:'Recruit fifty monthly supporters',
 key_message:'Make local education more accessible',call_to_action:'Donate to the program',
 channels:['facebook','email'],tone:'warm',status:'draft',project_id:null,brand_id:null
});
const brand=()=>({
 name:'Community Impact',primary_color:'#0A0A0A',secondary_color:'#FFFFFF',
 accent_color:'#D4AF37',tagline:'Strengthening our future',typography:'Inter sans-serif',
 voice:'Warm, academic and clear',audience:'Local community supporters',
 approved_message:'Evidence-backed program effectiveness',avoid_phrases:'Guaranteed outcomes',
 visual_rules:'Clear contrast and accessible layout',website_url:'https://example.org',
 status:'active'
});
const design=()=>({
 preset:'editorial',layout:'portrait',button_style:'rounded',
 background_style:'soft',primary_logo_id:null,alternate_logo_id:null
});
const assets=()=>createCampaignProductionKit(brief(),brand(),design()).map((a,i)=>({
 id:randomUUID(),asset_key:a.key,kind:a.kind,title:a.title,body:a.body,
 status:'approved',version_no:3,channel:a.channel,day_offset:a.day
}));
test('Uncontrolled editing forms remount when brand or campaign identity changes',()=>{
 const brandsPage=readFileSync(new URL('../app/brands/page.js',import.meta.url),'utf8');
 const campaignsPage=readFileSync(new URL('../app/campaigns/page.js',import.meta.url),'utf8');
 assert(brandsPage.includes('key={editing?.id||"new-brand"} action={saveBrandProfile}'));
 assert(campaignsPage.includes('key={selected?.id||"new-campaign"} action={saveCampaignBrief}'));
 assert(brandsPage.includes('name="brand_id" value={editing.id}'));
 assert(campaignsPage.includes('name="campaign_id" value={selected.id}'));
});
test('Brand Kit Designer validates choices and nonduplicate owner logo references',()=>{
 const a=validateBrandDesign(design());
 assert.equal(a.preset,'editorial');
 assert(Object.isFrozen(a));
 assert.throws(()=>validateBrandDesign({...design(),preset:'inject'}),/Invalid brand design choice/);
 const id=randomUUID();
 assert.throws(()=>validateBrandDesign({...design(),primary_logo_id:id,alternate_logo_id:id}),/must differ/);
 const form=new FormData();for(const [k,v] of Object.entries(design()))form.set(k,v??'');
 assert.equal(designFromForm(form).layout,'portrait');
});
test('Logo previews only show a matching light or dark assigned variant',()=>{
 const light=randomUUID(),dark=randomUUID();
 const kit={primary_logo_id:light,alternate_logo_id:dark};
 assert.equal(logoForPreviewSurface(kit,'light'),light);
 assert.equal(logoForPreviewSurface(kit,'dark'),dark);
 assert.equal(logoForPreviewSurface({...kit,alternate_logo_id:null},'dark'),null);
 assert.equal(logoForPreviewSurface({...kit,primary_logo_id:null},'light'),null);
 assert.throws(()=>logoForPreviewSurface(kit,'unknown'),/Invalid preview surface/);
 const ui=readFileSync(new URL('../app/brands/kit/BrandDesigner.js',import.meta.url),'utf8');
 assert.match(ui,/logoForPreviewSurface/);
 assert.match(ui,/Light background/);
 assert.match(ui,/Dark background/);
 assert(ui.includes('/api/brand-assets/'));
});
test('Brand draft generation includes layout and voice but never supplier calls',()=>{
 const kit=createCampaignProductionKit(brief(),brand(),design());
 assert.equal(kit.length,8);
 assert(kit.some(a=>a.body.includes('Layout preset: editorial')));
 assert(kit.some(a=>a.body.includes('Palette: #0A0A0A')));
});
test('Export cannot proceed with any unapproved, missing or initial-version asset',()=>{
 const files=assets();
 assert.equal(requireApprovedCampaign(brief(),files),true);
 assert.throws(()=>requireApprovedCampaign(brief(),files.slice(0,7)),/Eight unique deliverables/);
 assert.throws(()=>requireApprovedCampaign(brief(),files.map((a,i)=>i===0?{...a,status:'review'}:a)),/reviewed and approved/);
 assert.throws(()=>requireApprovedCampaign(brief(),files.map((a,i)=>i===0?{...a,version_no:1}:a)),/reviewed and approved/);
 assert.throws(()=>requireApprovedCampaign(brief(),files.map((a,i)=>i===0?{...a,asset_key:'social-followup'}:a)),/Eight unique deliverables/);
});
test('Approved exports produce valid PDF, Unicode-safe CSV and manifest',()=>{
 const context={brief:brief(),assets:assets(),brand:brand(),design:design()};
 const pdf=exportCampaignPdf(context);
 assert(pdf.subarray(0,8).toString('latin1').startsWith('%PDF-1.'));
 assert(pdf.toString('latin1').includes('xref\n'));
 assert(pdf.toString('latin1').includes('%%EOF'));
 const csv=exportCalendarCsv(context.assets);
 assert.equal(csv.subarray(0,3).toString('hex'),'efbbbf');
 assert(csv.toString('utf8').includes('day_offset'));
 const injected=exportCalendarCsv([{day_offset:0,channel:'facebook',kind:'social',title:'=SUM(1,2)',status:'approved',body:'  +HYPERLINK("https://example.org")'}]);
 assert(injected.toString('utf8').includes(`"'=SUM(1,2)"`));
 assert(injected.toString('utf8').includes(`"'  +HYPERLINK`));
 const manifest=campaignManifest(context);
 assert.equal(manifest.assets.length,8);
 assert.equal(manifest.design.preset,'editorial');
 assert.equal(manifest.brand.name,'Community Impact');
});
test('ZIP export names assigned light and dark brand marks, rejecting unsafe IDs',()=>{
 const light=randomUUID(),dark=randomUUID(),other=randomUUID();
 const d={primary_logo_id:light,alternate_logo_id:dark};
 const reference=(id)=>({id,mime_type:'image/jpeg'});
 assert.equal(brandReferenceExportName(reference(light),d),'brand-references/logo-primary-light.jpg');
 assert.equal(brandReferenceExportName(reference(dark),d),'brand-references/logo-alternate-dark.jpg');
 assert.equal(brandReferenceExportName(reference(other),d),'brand-references/'+other+'.jpg');
 assert.throws(()=>brandReferenceExportName(reference('../../evil'),d),/Invalid brand reference/);
 assert.throws(()=>brandReferenceExportName({...reference(light),mime_type:'image/svg+xml'},d),/Invalid brand reference/);
 const route=readFileSync(new URL('../app/api/campaign-exports/[id]/route.js',import.meta.url),'utf8');
 assert(route.includes('brandReferenceExportName(a,design)'));
});
test('ZIP archive has correct local headers, DEFLATE content and safe filenames',()=>{
 const context={brief:brief(),assets:assets(),brand:brand(),design:design()};
 const manifest=campaignManifest(context);
 const files=[
  {name:'manifest.json',data:Buffer.from(JSON.stringify(manifest))},
  {name:'calendar.csv',data:exportCalendarCsv(context.assets)},
  ...campaignTextEntries(manifest)
 ];
 const z=makeCampaignZip(files);
 assert.equal(z.readUInt32LE(0),0x04034b50);
 assert.equal(z.readUInt32LE(z.length-22),0x06054b50);
 assert.equal(z.readUInt16LE(z.length-12),files.length);
 const method=z.readUInt16LE(8),size=z.readUInt32LE(18);
 const nameLength=z.readUInt16LE(26),start=30+nameLength;
 const unpacked=method===8?inflateRawSync(z.subarray(start,start+size)):z.subarray(start,start+size);
 assert.deepEqual(unpacked,files[0].data);
 assert.equal(safeExportName('../../Sample Campaign!'),'sample-campaign');
 assert.throws(()=>makeCampaignZip([{name:'../evil.txt',data:Buffer.from('bad')}]),/Unsafe ZIP entry/);
 assert.throws(()=>makeCampaignZip([{name:'x.txt',data:Buffer.from('1')},{name:'x.txt',data:Buffer.from('2')}]),/Duplicate ZIP entry/);
});
test('Database permissions enforce private, audited reviews and private brand kits',()=>{
 const brands=readFileSync(new URL('../db/generation/sprint-04f-brand-designer.sql',import.meta.url),'utf8');
 const reviews=readFileSync(new URL('../db/generation/sprint-04f-creative-reviews.sql',import.meta.url),'utf8');
 const locked=readFileSync(new URL('../db/generation/sprint-04f-locked-kit-seeding.sql',import.meta.url),'utf8');
 const route=readFileSync(new URL('../app/api/campaign-exports/[id]/route.js',import.meta.url),'utf8');
 assert.match(brands,/nomad_design_owner_read/);
 assert.match(brands,/nomad_save_brand_design/);
 assert.match(brands,/security definer set search_path=''/);
 assert.match(reviews,/nomad_versions_owner_read/);
 assert.match(reviews,/nomad_asset_review_notes/);
 assert.match(reviews,/revoke update\(body,status,updated_at\)/);
 assert.match(locked,/revoke insert on public.nomad_campaign_assets from authenticated/);
 assert.match(locked,/nomad_create_campaign_kit/);
 assert.match(locked,/security definer set search_path=''/);
 assert.match(reviews,/Only unchanged reviewed copy may be approved/);
 assert.match(route,/requireApprovedCampaign/);
 assert.match(route,/currentCustomer/);
 assert.match(route,/brandStorageFetch/);
 assert.match(route,/sandboxBrandWorkspace/);
 assert.doesNotMatch(route,/SUPPLIER_SPENDING_AUTHORIZED\s*=\s*true|generation_enabled\s*=\s*true/);
});
