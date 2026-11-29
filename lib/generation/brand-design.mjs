// Pure whitelisted brand designer choices. No remote fonts, rendering or providers.
export const BRAND_DESIGN_PRESETS=Object.freeze([
 Object.freeze({id:'minimal',label:'Minimal',description:'Quiet spacing, restrained typography, clean hierarchy.'}),
 Object.freeze({id:'editorial',label:'Editorial',description:'Large headline, considered detail, refined composition.'}),
 Object.freeze({id:'bold',label:'Bold impact',description:'Strong contrast, clear calls to action and attention.'})
]);
export const BRAND_DESIGN_LAYOUTS=Object.freeze([
 Object.freeze({id:'square',label:'Square 1:1'}),
 Object.freeze({id:'portrait',label:'Portrait 4:5'}),
 Object.freeze({id:'landscape',label:'Landscape 16:9'})
]);
export const BRAND_DESIGN_BUTTONS=Object.freeze(['square','rounded','pill']);
export const BRAND_DESIGN_BACKGROUNDS=Object.freeze(['solid','soft','contrast']);
const inList=(value,options)=>options.includes(value);
export function validateBrandDesign(value){
 if(!value||typeof value!=='object')throw new Error('Invalid brand design');
 const preset=value.preset,layout=value.layout;
 const button=value.button_style,background=value.background_style;
 if(!BRAND_DESIGN_PRESETS.some(x=>x.id===preset)
  ||!BRAND_DESIGN_LAYOUTS.some(x=>x.id===layout)
  ||!inList(button,BRAND_DESIGN_BUTTONS)
  ||!inList(background,BRAND_DESIGN_BACKGROUNDS))
  throw new Error('Invalid brand design choice');
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const logo=(id)=>{
  if(id===null||id===undefined||id==='')return null;
  if(typeof id!=='string'||!uuid.test(id))throw new Error('Invalid logo reference');
  return id;
 };
 const primary_logo_id=logo(value.primary_logo_id);
 const alternate_logo_id=logo(value.alternate_logo_id);
 if(primary_logo_id&&primary_logo_id===alternate_logo_id)
  throw new Error('Primary and alternate logo must differ');
 return Object.freeze({preset,layout,button_style:button,
  background_style:background,primary_logo_id,alternate_logo_id});
}
export function designFromForm(form){
 const keys=['preset','layout','button_style','background_style','primary_logo_id','alternate_logo_id'];
 if(!form||typeof form.get!=='function')throw new Error('Invalid form');
 return validateBrandDesign(Object.fromEntries(keys.map(x=>[x,form.get(x)])));
}

/**
 * Select an explicit, approved brand logo for the chosen preview surface.
 * Never silently display the light mark on a dark field (or vice versa).
 * IDs are validated when the design is saved by validateBrandDesign().
 */
export function logoForPreviewSurface({primary_logo_id,alternate_logo_id},surface){
 if(surface==='light')return primary_logo_id||null;
 if(surface==='dark')return alternate_logo_id||null;
 throw new Error('Invalid preview surface');
}
