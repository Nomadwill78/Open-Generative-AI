// Sprint 4C: guided campaign briefs. Planning only, never a provider invocation.
export const CAMPAIGN_TEMPLATES=Object.freeze([
 Object.freeze({id:'small-business',name:'Small business promotion',description:'Launch an offer, product, service or local event.',
  audienceHint:'Describe the customer, location and purchasing motivation.',
  objectiveHint:'Specify a measurable business result, such as inquiries or appointments.',
  messageHint:'Explain the main benefit, evidence and differentiator.',
  ctaHint:'Book a consultation, shop now or request a quote.'}),
 Object.freeze({id:'nonprofit',name:'Nonprofit campaign',description:'Fundraising, event participation, awareness or volunteer recruitment.',
  audienceHint:'Donors, volunteers, community partners or program participants.',
  objectiveHint:'Name the fundraising, registration or outreach goal.',
  messageHint:'Describe impact and provide evidence without inventing statistics.',
  ctaHint:'Donate, volunteer, register or learn more.'}),
 Object.freeze({id:'music-release',name:'Music release campaign',description:'Promote an artist, single, video or album across channels.',
  audienceHint:'Fans by musical taste, listener context and preferred platforms.',
  objectiveHint:'Measure presaves, streams, video views or event signups.',
  messageHint:'Describe the sound, story, release date and distinctive promise.',
  ctaHint:'Presave, stream, watch or follow.'})
]);
export const CAMPAIGN_CHANNELS=Object.freeze(['instagram','facebook','linkedin','tiktok','email','website']);
export const CAMPAIGN_TONES=Object.freeze(['professional','warm','bold','inspiring']);
export const CAMPAIGN_STATUSES=Object.freeze(['draft','review','ready','archived']);
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const clean=(value,min,max,label)=>{
 if(typeof value!=='string')throw new Error('Invalid '+label);
 const text=value.trim().replace(/\s+/g,' ');
 if(text.length<min||text.length>max)throw new Error('Invalid '+label);
 return text;
};
export function validateCampaignBrief(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid campaign brief');
 const template_id=clean(value.template_id,1,40,'campaign template');
 if(!CAMPAIGN_TEMPLATES.some(x=>x.id===template_id))throw new Error('Unknown campaign template');
 const tone=clean(value.tone,1,32,'tone');
 if(!CAMPAIGN_TONES.includes(tone))throw new Error('Unknown campaign tone');
 const status=clean(value.status??'draft',1,32,'status');
 if(!CAMPAIGN_STATUSES.includes(status))throw new Error('Unknown campaign status');
 const channels=value.channels;
 if(!Array.isArray(channels)||channels.length<1||channels.length>CAMPAIGN_CHANNELS.length
    ||new Set(channels).size!==channels.length
    ||!channels.every(x=>typeof x==='string'&&CAMPAIGN_CHANNELS.includes(x)))
  throw new Error('Invalid campaign channels');
 const projectId=value.project_id||null;
 if(projectId!==null&&!UUID.test(projectId))throw new Error('Invalid associated project');
 const brandId=value.brand_id||null;
 if(brandId!==null&&!UUID.test(brandId))throw new Error('Invalid associated brand');
 return Object.freeze({
  template_id,title:clean(value.title,3,140,'campaign title'),
  audience:clean(value.audience,8,1000,'audience'),
  objective:clean(value.objective,8,1000,'objective'),
  key_message:clean(value.key_message,8,1400,'message'),
  call_to_action:clean(value.call_to_action,3,350,'call to action'),
  channels:[...channels],tone,status,project_id:projectId,brand_id:brandId
 });
}
export function campaignFromForm(form){
 if(typeof form?.get!=='function'||typeof form?.getAll!=='function')throw new Error('Invalid campaign form');
 return validateCampaignBrief({
  template_id:form.get('template_id'),title:form.get('title'),audience:form.get('audience'),
  objective:form.get('objective'),key_message:form.get('key_message'),
  call_to_action:form.get('call_to_action'),channels:form.getAll('channels'),
  tone:form.get('tone'),status:form.get('status'),project_id:form.get('project_id'),brand_id:form.get('brand_id')
 });
}
export function validateCampaignId(value){
 if(typeof value!=='string'||!UUID.test(value))throw new Error('Invalid campaign ID');
 return value;
}
