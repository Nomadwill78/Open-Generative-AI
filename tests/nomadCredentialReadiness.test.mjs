import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkMockSupplierCredentials} from '../lib/generation/gateway-server.mjs';

const keys=['NOMAD_MOCK_GENERATION_ENABLED','NOMAD_MOCK_DATABASE_REF',
  'NOMAD_SUPABASE_URL','NOMAD_SUPABASE_PUBLISHABLE_KEY','VERCEL_ENV'];
const fixture={
 NOMAD_MOCK_GENERATION_ENABLED:'true',
 NOMAD_MOCK_DATABASE_REF:'srybidmpvzgddjvcxugz',
 NOMAD_SUPABASE_URL:'https://srybidmpvzgddjvcxugz.supabase.co',
 NOMAD_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',
 VERCEL_ENV:'preview'
};
test('Credential readiness uses only isolated authenticated Supabase and no paid providers',async()=>{
 const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 const fetchBefore=globalThis.fetch;Object.assign(process.env,fixture);
 const requests=[];
 const token='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fixture.fixture';
 globalThis.fetch=async (url,opts)=>{
  requests.push(url);
  assert.equal(url,'https://srybidmpvzgddjvcxugz.supabase.co/functions/v1/nomad-credential-check');
  assert.equal(opts.method,'POST');
  assert.equal(opts.headers.Authorization,'Bearer '+token);
  assert.equal(opts.headers.apikey,fixture.NOMAD_SUPABASE_PUBLISHABLE_KEY);
  assert.equal(opts.body,'{}');
  return {ok:true,json:async()=>({
   gemini_configured:true,fal_configured:false,
   supplier_requests_made:0,paid_generation_enabled:false
  })};
 };
 try{
  const flags=await checkMockSupplierCredentials(token);
  assert.deepEqual(flags,{geminiConfigured:true,falConfigured:false});
  assert.equal(requests.length,1);
  process.env.NOMAD_SUPABASE_URL='https://raqcqstsqphemgldkwbv.supabase.co';
  await assert.rejects(checkMockSupplierCredentials(token),/origin mismatch/);
  assert.equal(requests.length,1);
 }finally{
  globalThis.fetch=fetchBefore;
  for(const [key,value] of Object.entries(old))
   if(value===undefined)delete process.env[key];else process.env[key]=value;
 }
});
test('Readiness function verifies confirmed session, reports booleans, never contacts suppliers',()=>{
 const file=readFileSync(new URL('../supabase/functions/nomad-credential-check/index.ts',import.meta.url),'utf8');
 assert.match(file,/auth\/v1\/user/);
 assert.match(file,/email_confirmed_at/);
 assert.match(file,/GEMINI_API_KEY/);
 assert.match(file,/FAL_KEY/);
 assert.match(file,/nomad_record_supplier_credentials/);
 assert.doesNotMatch(file,/api\.openai\.com|api\.fal\.ai|generativelanguage\.googleapis\.com|api\.runwayml\.com/);
});
