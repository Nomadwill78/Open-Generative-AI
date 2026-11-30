// No-spend diagnostic. Reads only the presence of configured supplier keys.
// Never calls Gemini/fal, returns secrets, or authorizes live generation.
// Isolated sandbox project only; authenticated verified test user required.
const project='srybidmpvzgddjvcxugz';
const reply=(status,body)=>new Response(JSON.stringify(body),{
 status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}
});
Deno.serve(async(req)=>{
 if(req.method!=='POST')return reply(405,{error:'POST required'});
 const origin=Deno.env.get('SUPABASE_URL');
 if(origin!==`https://${project}.supabase.co`)return reply(503,{error:'Sandbox project mismatch'});
 const apikey=Deno.env.get('SUPABASE_ANON_KEY');
 const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!apikey||!service)return reply(503,{error:'Sandbox unavailable'});
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return reply(401,{error:'User session required'});
 let user;
 try{
  const r=await fetch(origin+'/auth/v1/user',{headers:{apikey,Authorization:auth},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)return reply(401,{error:'Session invalid'});
  user=await r.json();
 }catch{return reply(503,{error:'Auth unavailable'});}
 if(!user?.id||user.is_anonymous||!user.email_confirmed_at)return reply(403,{error:'Verified account required'});
 // Only booleans, never keys. Cannot validate supplier-side validity without a provider request.
 const gemini=Boolean(Deno.env.get('GEMINI_API_KEY')?.trim());
 const fal=Boolean(Deno.env.get('FAL_KEY')?.trim());
 const headers={apikey:service,'Content-Type':'application/json'};
 if(!service.startsWith('sb_secret_'))headers.Authorization='Bearer '+service;
 try{
  const r=await fetch(origin+'/rest/v1/rpc/nomad_record_supplier_credentials',{
   method:'POST',headers,body:JSON.stringify({p_gemini:gemini,p_fal:fal}),
   redirect:'error',signal:AbortSignal.timeout(10000)
  });
  if(!r.ok)return reply(503,{error:'Readiness storage unavailable'});
 }catch{return reply(503,{error:'Readiness storage unavailable'});}
 return reply(200,{gemini_configured:gemini,fal_configured:fal,
  supplier_requests_made:0,paid_generation_enabled:false});
});
