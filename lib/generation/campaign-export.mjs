// Sprint 4F: private, deterministic campaign exports. Node built-ins only.
// No external publishing, AI supplier, billing or dependency download.
import {deflateRawSync} from 'node:zlib';
import {validateCampaignId} from './campaign-briefs.mjs';
const REQUIRED=[
 'social-primary','social-followup','ad-copy','image-hero',
 'image-secondary','video-short','email-outreach','posting-calendar'
];
export const CAMPAIGN_EXPORT_MAX_BYTES=18*1024*1024;
export const CAMPAIGN_EXPORT_MAX_REFERENCES=6;

export function requireApprovedCampaign(brief,assets){
 validateCampaignId(brief?.id);
 if(!Array.isArray(assets)||assets.length!==8||new Set(assets.map(a=>a.asset_key)).size!==8)
  throw new Error('Eight unique deliverables required for export');
 if(!REQUIRED.every(k=>assets.some(a=>a.asset_key===k)))
  throw new Error('Campaign deliverables incomplete');
 if(!assets.every(a=>a.status==='approved'&&typeof a.body==='string'
   &&a.body.trim().length>=12&&a.body.length<=3000
   &&Number.isInteger(a.version_no)&&a.version_no>1))
  throw new Error('Every deliverable must be reviewed and approved');
 return true;
}
const escapeCsv=(value)=>{
 let s=String(value??'');
 // Spreadsheet formula injection prevention, including leading whitespace.
 if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
};
export function exportCalendarCsv(assets){
 const header=['day_offset','channel','type','title','status','content'];
 const rows=[header,...assets.slice().sort((a,b)=>a.day_offset-b.day_offset).map(a=>
  [a.day_offset,a.channel,a.kind,a.title,a.status,a.body])];
 return Buffer.from('\uFEFF'+rows.map(r=>r.map(escapeCsv).join(',')).join('\r\n')+'\r\n','utf8');
}
const cleanPdf=(value)=>String(value??'')
 .normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
 .replace(/[^\x20-\x7E\n]/g,'?')
 .replace(/\r/g,'').replace(/\t/g,'  ');
const escapePdf=s=>s.replaceAll('\\','\\\\').replaceAll('(','\\(').replaceAll(')','\\)');
function pdfLines(lines){
 const output=[];
 for(const item of lines){
  for(const paragraph of cleanPdf(item).split('\n')){
   if(!paragraph){output.push('');continue;}
   const words=paragraph.split(/\s+/).filter(Boolean);
   let line='';
   for(let word of words){
    while(word.length>90){
     if(line){output.push(line);line='';}
     output.push(word.slice(0,90));word=word.slice(90);
    }
    if(!word)continue;
    if((line.length?line.length+1:0)+word.length>90){
     output.push(line);line=word;
    }else line+=(line?' ':'')+word;
   }
   output.push(line);
  }
 }
 return output;
}
export function exportCampaignPdf({brief,assets,brand,design}){
 requireApprovedCampaign(brief,assets);
 const lines=[
  'NOMAD CREATIVE STUDIO | APPROVED CAMPAIGN DELIVERY',
  'Campaign: '+brief.title,
  'Objective: '+brief.objective,
  'Audience: '+brief.audience,
  'Key message: '+brief.key_message,
  'Call to action: '+brief.call_to_action,
  'Channels: '+brief.channels.join(', '),
  ...(brand?[
   'Brand: '+brand.name,
   'Brand colors: '+[brand.primary_color,brand.secondary_color,brand.accent_color].join(' / '),
   'Brand voice: '+brand.voice,
   'Approved brand message: '+brand.approved_message,
   'Brand guidance: '+brand.visual_rules
  ]:[]),
  ...(design?['Design: '+[design.preset,design.layout,design.background_style,design.button_style].join(' / ')]:[]),
  'No media, posts, ads, or emails were automatically generated or published.',
  ''
 ];
 for(const a of assets.slice().sort((x,y)=>x.day_offset-y.day_offset)){
  lines.push('DAY '+a.day_offset+' | '+a.title+' | '+a.kind+' | APPROVED v'+a.version_no);
  lines.push(a.body,'');
 }
 const formatted=pdfLines(lines),maxLines=46;
 const pages=[];for(let i=0;i<formatted.length;i+=maxLines)pages.push(formatted.slice(i,i+maxLines));
 const objectCount=3+pages.length*2;
 const fontId=objectCount;
 const objects={1:'<< /Type /Catalog /Pages 2 0 R >>'};
 objects[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+
  pages.map((_,i)=>(3+i*2)+' 0 R').join(' ')+'] >>';
 for(let i=0;i<pages.length;i++){
  const pg=3+i*2,stream=pg+1;
  objects[pg]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] '+
   '/Resources << /Font << /F1 '+fontId+' 0 R >> >> /Contents '+stream+' 0 R >>';
  const content='BT /F1 10 Tf 13 TL '+pages[i].map((line,j)=>
    '1 0 0 1 44 '+(750-j*15)+' Tm ('+escapePdf(line)+') Tj').join('\n')+' ET';
  objects[stream]='<< /Length '+Buffer.byteLength(content,'latin1')+
   ' >>\nstream\n'+content+'\nendstream';
 }
 objects[fontId]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
 const chunks=[Buffer.from('%PDF-1.4\n%Nomad\n','latin1')];
 const offsets=[0];
 let size=chunks[0].length;
 for(let id=1;id<=fontId;id++){
  offsets[id]=size;
  const chunk=Buffer.from(id+' 0 obj\n'+objects[id]+'\nendobj\n','latin1');
  chunks.push(chunk);size+=chunk.length;
 }
 const xref=size;
 const trailer='xref\n0 '+(fontId+1)+'\n0000000000 65535 f \n'+
  offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+
  'trailer\n<< /Size '+(fontId+1)+' /Root 1 0 R >>\n'+
  'startxref\n'+xref+'\n%%EOF\n';
 chunks.push(Buffer.from(trailer,'latin1'));
 return Buffer.concat(chunks);
}
export function campaignManifest({brief,assets,brand,design}){
 requireApprovedCampaign(brief,assets);
 return {
  schema:'nomad-campaign-export-v1',
  campaign:{id:brief.id,title:brief.title,template:brief.template_id,
   audience:brief.audience,objective:brief.objective,
   message:brief.key_message,call_to_action:brief.call_to_action,
   channels:brief.channels},
  brand:brand?{name:brand.name,colors:[brand.primary_color,brand.secondary_color,brand.accent_color],
   typography:brand.typography,voice:brand.voice,approved_message:brand.approved_message}:null,
  design:design?{preset:design.preset,layout:design.layout,
   button_style:design.button_style,background_style:design.background_style}:null,
  assets:assets.map(a=>({key:a.asset_key,kind:a.kind,title:a.title,
   body:a.body,status:a.status,version:a.version_no,
   channel:a.channel,day_offset:a.day_offset})),
  disclaimer:'Approved editorial drafts only. No third-party media licensing or publishing is implied.'
 };
}
export function safeExportName(value){
 return String(value??'campaign').normalize('NFKD').replace(/[^a-zA-Z0-9-_ ]/g,'')
  .trim().replace(/\s+/g,'-').slice(0,70).toLowerCase()||'campaign';
}
const crcTable=new Uint32Array(256);
for(let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[i]=c>>>0;}
function crc32(buf){let c=0xffffffff;for(const x of buf)c=crcTable[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
const zipPath=(name)=>{
 if(typeof name!=='string'||name.length>180||name.includes('..')
  ||!/^[a-zA-Z0-9_./-]+$/.test(name)||name.startsWith('/'))throw new Error('Unsafe ZIP entry');
 return name;
};
export function makeCampaignZip(entries){
 if(!Array.isArray(entries)||entries.length<1||entries.length>30)throw new Error('Invalid ZIP entries');
 const seen=new Set(),locals=[],central=[];
 let offset=0,total=0;
 for(const item of entries){
  const name=zipPath(item.name);
  if(seen.has(name))throw new Error('Duplicate ZIP entry');
  seen.add(name);
  const plain=Buffer.isBuffer(item.data)?item.data:Buffer.from(item.data);
  total+=plain.length;
  if(total>CAMPAIGN_EXPORT_MAX_BYTES)throw new Error('Export bundle size exceeded');
  const nameBytes=Buffer.from(name,'utf8');
  const zipped=plain.length<262144?deflateRawSync(plain):plain;
  const method=plain.length<262144?8:0,crc=crc32(plain);
  const local=Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50,0);
  local.writeUInt16LE(20,4);local.writeUInt16LE(0,6);local.writeUInt16LE(method,8);
  local.writeUInt32LE(crc,14);
  local.writeUInt32LE(zipped.length,18);local.writeUInt32LE(plain.length,22);
  local.writeUInt16LE(nameBytes.length,26);
  locals.push(local,nameBytes,zipped);
  const header=Buffer.alloc(46);
  header.writeUInt32LE(0x02014b50,0);
  header.writeUInt16LE(20,4);header.writeUInt16LE(20,6);
  header.writeUInt16LE(method,10);
  header.writeUInt32LE(crc,16);
  header.writeUInt32LE(zipped.length,20);header.writeUInt32LE(plain.length,24);
  header.writeUInt16LE(nameBytes.length,28);header.writeUInt32LE(offset,42);
  central.push(header,nameBytes);
  offset+=30+nameBytes.length+zipped.length;
 }
 const directory=Buffer.concat(central);
 const end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);
 end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
 end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 const payload=Buffer.concat([...locals,directory,end]);
 if(payload.length>CAMPAIGN_EXPORT_MAX_BYTES+1024)throw new Error('Export payload size exceeded');
 return payload;
}
export function campaignTextEntries(manifest){
 const files=manifest.assets.map(a=>({
  name:'deliverables/'+safeExportName(a.key)+'.txt',
  data:Buffer.from(a.title+'\n\n'+a.body+'\n','utf8')
 }));
 return files;
}

/**
 * Brand-reference export paths are stable, non-user-controlled and role-aware.
 * The two assigned marks are named for their intended surface, while other
 * approved references keep opaque IDs to avoid untrusted filenames.
 */
export function brandReferenceExportName(asset,design){
 const ext={ 'image/png':'.png','image/jpeg':'.jpg',
  'image/webp':'.webp','application/pdf':'.pdf' }[asset?.mime_type];
 if(!ext||typeof asset.id!=='string'||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(asset.id))
  throw new Error('Invalid brand reference');
 const role=asset.id===design?.primary_logo_id?'logo-primary-light':
  asset.id===design?.alternate_logo_id?'logo-alternate-dark':asset.id;
 return 'brand-references/'+role+ext;
}
