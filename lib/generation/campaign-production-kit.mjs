// Sprint 4D: original, deterministic production-kit drafts.
// All copy is derived from the owner's saved brief. No AI, network or vendor calls.
import {validateCampaignBrief,CAMPAIGN_CHANNELS} from './campaign-briefs.mjs';
import {validateBrandProfile} from './brand-profiles.mjs';
import {validateBrandDesign} from './brand-design.mjs';

const compact=(text,max=520)=>text.length>max?text.slice(0,max-1).trimEnd()+'…':text;
const oneLine=text=>String(text).replace(/\s+/g,' ').trim();
const asset=(key,kind,title,body,channel,day)=>
 Object.freeze({key,kind,title,body,channel,day});
export function createCampaignProductionKit(raw,rawBrand=null,rawDesign=null){
 const brief=validateCampaignBrief(raw);
 const brand=rawBrand===null?null:validateBrandProfile(rawBrand);
 const design=rawDesign===null?null:validateBrandDesign(rawDesign);
 const {title,template_id,tone}=brief;
 const message=compact(oneLine(brief.key_message),750);
 const audience=compact(oneLine(brief.audience),400);
 const objective=compact(oneLine(brief.objective),400);
 const cta=compact(oneLine(brief.call_to_action),300);
 const channels=brief.channels.filter(c=>CAMPAIGN_CHANNELS.includes(c));
 const primary=channels.find(c=>['instagram','facebook','linkedin','tiktok'].includes(c))||channels[0];
 const second=channels.find(c=>c!==primary)||primary;
 const sector=template_id==='nonprofit'?'community-impact campaign':
  template_id==='music-release'?'music-release campaign':'small-business campaign';
 const risk=template_id==='nonprofit'
  ?'Use only verified impact statements, approved donation links and authentic participant imagery.'
  :template_id==='music-release'
  ?'Only use licensed music, authorized artist likenesses, approved artwork and confirmed release details.'
  :'Avoid unverifiable customer testimonials, promises and unsupported product claims.';
 const imageGuide=`Visual identity: ${tone} with clear hierarchy, legible typography, intentional negative space and consistent color palette. Audience: ${audience}. Do not embed unverified claims in graphics.`;
 const drafts=[
  asset('social-primary','social','Launch announcement',
   `Channel: ${primary}. Opening: ${compact(title,120)}.\nCore message: ${message}\nAudience relevance: ${audience}\nCTA: ${cta}\nCreative note: Make the opening specific to the audience. Verify factual claims before publishing.`,primary,0),
  asset('social-followup','social','Follow-up and engagement post',
   `Channel: ${second}. Lead with the audience's primary need: ${audience}\nWhy this matters: ${message}\nInvite discussion with one relevant question. Avoid inventing endorsements or results.\nCTA: ${cta}`,second,3),
  asset('ad-copy','ad','Paid campaign ad draft',
   `Headline: ${compact(title,95)}\nPrimary text: ${message}\nAudience: ${audience}\nDesired result: ${objective}\nButton copy: ${cta}\nBefore promotion: confirm campaign claims, destination URL, platform rules and approval.`,'multi',5),
  asset('image-hero','image-prompt','Hero artwork production prompt',
   `Create an original professional campaign hero image for "${compact(title,150)}", a ${sector}. ${imageGuide} Central concept: ${message}. Compose for adaptable square and portrait crops. Use realistic details and no logos or recognizable people without rights clearance. ${risk}`,'multi',1),
  asset('image-secondary','image-prompt','Supporting image production prompt',
   `Create an original supporting visual for "${compact(title,150)}". Emphasize the audience context: ${audience}. Mood: ${tone}, credible, cohesive with the hero artwork. Reserve a blank area for the CTA: ${cta}. Avoid generated text. ${risk}`,'multi',4),
  asset('video-short','video-script','15-second video storyboard',
   `0–3s | Hook: Introduce the audience problem or need: ${audience}.\n3–8s | Main scene: Communicate the verified central point: ${message}.\n8–12s | Proof: Insert a real authorized visual, credible example or independently verified result. Do not fabricate evidence.\n12–15s | End card: ${cta}.\nProduction: ${tone} tone, captions, high contrast and approved licensed assets. ${risk}`,'multi',7),
  asset('email-outreach','email','Campaign outreach email draft',
   `Subject: ${compact(title,95)}\nPreview: ${compact(message,120)}\nHello,\n\n${message}\n\nThis campaign is intended for ${audience}.\n\n${cta}\n\nPlease verify the supporting facts, sender identity, recipient consent and destination link before sending.\n\nCampaign team`,'email',9),
  asset('posting-calendar','schedule','Two-week content and review schedule',
   `Day 0: Finalize brief, confirm factual claims and approve brand assets.\nDay 1: Prepare hero artwork and publish launch post on ${primary} after approval.\nDay 3: Publish follow-up on ${second}.\nDay 4: Prepare supporting visual.\nDay 5: Review paid-ad draft and landing page before any spend.\nDay 7: Review and produce 15-second video after licensing clearance.\nDay 9: Review email and send only to opted-in subscribers.\nDay 14: Evaluate performance against objective: ${objective}.\nThis is a proposed schedule. No posts, emails or ads are automatically sent.`,'multi',14)
 ];
 if(!brand)return Object.freeze(drafts);
 const direction=[
  'Brand: '+brand.name,
  'Palette: '+brand.primary_color+' / '+brand.secondary_color+' / '+brand.accent_color,
  'Typography: '+compact(brand.typography,70),
  'Voice: '+compact(brand.voice,150),
  brand.approved_message?'Approved messaging: '+compact(brand.approved_message,180):'',
  brand.avoid_phrases?'Avoid: '+compact(brand.avoid_phrases,120):'',
  brand.visual_rules?'Visual direction: '+compact(brand.visual_rules,200):'',
  brand.website_url?'Approved brand URL: '+brand.website_url:'',
  design?'Layout preset: '+design.preset+', '+design.layout+', '+design.background_style+' background, '+design.button_style+' CTA button. Use selected approved logo assets as separate references.':''
 ].filter(Boolean).join('. ');
 // Add reference guidance to drafts without inventing facts or altering previous saved work.
 return Object.freeze(drafts.map(x=>Object.freeze({
  ...x,body:compact(x.body+'\n\nBrand direction: '+direction,3000)
 })));
}
