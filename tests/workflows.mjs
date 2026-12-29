// Offline checks. No external requests, live accounts or production data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';

async function load(entry){
  const {outputFiles}=await build({entryPoints:[entry],write:false,platform:'node',format:'cjs',bundle:true,
    plugins:[{name:'worker-bindings',setup(b){
      b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'bindings',namespace:'test'}));
      b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const env=globalThis.testBindings;'}))
    }}]});
  const module={exports:{}};
  new Function('module','exports',outputFiles[0].text)(module,module.exports);
  return module.exports;
}
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync('drizzle/0000_easy_spectrum.sql','utf8'));
globalThis.testBindings={DB:{prepare(query){
  const stmt=sql.prepare(query);
  stmt.setReturnArrays(true);
  return {bind:(...args)=>({
    run:async()=>stmt.run(...args),
    raw:async()=>stmt.all(...args)
  })};
}}};
const domain=await load('lib/data.ts');
const route=await load('app/api/candidates/route.ts');
const service=await load('lib/service.ts');
const demo=domain.example();
assert.equal(demo.people.length,15);
assert.equal(demo.list.filter(c=>domain.canRead(demo.people[8],c)).length,4);
assert.equal(demo.list.filter(c=>domain.canRead(demo.people[0],c)).length,10);
assert.match(domain.candidateCSV([{...demo.list[0],name:'=sum(1,2)'}],demo.people),/"'=sum/);
assert.equal(domain.safeLink('javascript:alert(1)'),'');
assert.equal(domain.publicDirectory([{full_name:'Sandeep',nickname:'Steve'}])[8].nickname,'Steve');
const leader=crypto.randomUUID(),staff=crypto.randomUUID(),other=crypto.randomUUID();
const team=[{user_id:leader,role:'admin',is_active:true},{user_id:staff,role:'recruiter',is_active:true},
  {user_id:other,role:'recruiter',is_active:true}];
let invite=false;
globalThis.fetch=async(url,options)=>{
  const u=new URL(url);
  if(u.pathname==='/auth/v1/user'){
    const actor=options.headers.Authorization.substring(7);
    return Response.json({id:actor,app_metadata:{gamechangers_invite_pending:invite}});
  }
  if(u.pathname==='/rest/v1/profiles')return Response.json(team.filter(p=>p.user_id===u.searchParams.get('user_id')?.slice(3)));
  if(u.pathname==='/rest/v1/public_profiles'){
    const cols=u.searchParams.get('select').split(',');
    assert(!cols.includes('*')&&!cols.includes('phone')&&!cols.includes('official_email')&&!u.searchParams.has('is_active'));
    return Response.json(cols.includes('about_me')?[{skills:'Python'}]:[{full_name:'Sandeep',nickname:'Steve'}]);
  }
  if(u.pathname==='/functions/v1/complete-recruiter-invite'){invite=false;return Response.json({})}
  throw new Error('unmocked endpoint');
};
const call=async(method,who,payload)=>{
  const headers={'Content-Type':'application/json'};
  if(who)headers['x-team-session']=who;
  return route[method](new Request('https://example.test/api/candidates',{method,headers,body:payload?JSON.stringify(payload):undefined}));
};
assert.equal((await call('GET')).status,401);
assert.equal((await call('GET',crypto.randomUUID())).status,403);
const candidate={...domain.blankCandidate(staff),name:'Test',title:'Software engineer'};
assert.equal((await call('POST',staff,{...candidate,owner:other})).status,403);
assert.equal((await call('POST',staff,{...candidate,name:' '})).status,400);
const created=await call('POST',leader,candidate);
assert.equal(created.status,201);
const row=await created.json();
assert.equal((await (await call('GET',staff)).json()).length,1);
assert.equal((await (await call('GET',other)).json()).length,0);
assert.equal((await call('PATCH',other,{...row,owner:other})).status,409);
assert.equal((await call('PATCH',staff,{...row,owner:leader})).status,403);
assert.equal((await call('DELETE',other,row)).status,409);
const changed=await (await call('PATCH',staff,{...row,stage:'Interview'})).json();
assert.equal(changed.stage,'Interview');
assert.equal((await call('PATCH',staff,{...row,updated:row.updated-1})).status,409);
const reassigned=await (await call('PATCH',leader,{...changed,owner:other})).json();
assert.equal((await (await call('GET',staff)).json()).length,0);
assert.equal((await (await call('GET',other)).json()).length,1);
assert.equal((await call('DELETE',other,reassigned)).status,200);
assert.equal((await (await call('GET',leader)).json()).length,0);
team[1].is_active=false;
assert.equal((await call('GET',staff)).status,403);
console.log('PASS: database migration, sign-in requirement, candidate CRUD, owner isolation, assignment, conflicts and disabled access');
const directory=await service.directory();
assert.equal((await service.moreDetails(directory[8])).skills,'Python');
assert.equal(directory.length,15);
console.log('PASS: directory fallbacks, nickname edits, scoped public fields and CSV formatting');
let signedOut=false,updated=false,resetTarget='';
const auth={
  signInWithPassword:async({email})=>({error:email==='demo@example.test'?null:{message:'Invalid login credentials'}}),
  getUser:async()=>({data:{user:{id:staff,app_metadata:{gamechangers_invite_pending:invite}}}}),
  getSession:async()=>({data:{session:{user:{id:staff},access_token:'test'}}}),
  updateUser:async()=>{updated=true;return {}},
  signOut:async()=>{signedOut=true;return {}},
  refreshSession:async()=>({}),
  resetPasswordForEmail:async(email,options)=>{resetTarget=options.redirectTo;return {}}
};
const query={select(){return this},eq(){return this},async maybeSingle(){return {data:team[1]}}};
globalThis.window={supabase:{createClient:()=>({auth,from:()=>query})}};
globalThis.location={origin:'https://example.test'};
await assert.rejects(service.signIn('wrong@example.test','placeholder'),/Invalid login/);
await assert.rejects(service.signIn('demo@example.test','placeholder'),/inactive/);
assert(signedOut);
team[1].is_active=true;
assert.equal((await service.signIn(' Demo@EXAMPLE.TEST ','placeholder')).user_id,staff);
await service.reset('demo@example.test');
assert.equal(resetTarget,'https://example.test/?reset=1');
invite=true;
assert.equal((await call('GET',staff)).status,403);
assert.equal(await service.account(),null);
assert.equal((await service.newPassword('placeholder',true)).user_id,staff);
assert(updated&&!invite);
assert.equal((await service.newPassword('placeholder',false)).user_id,staff);
console.log('PASS: simulated sign-in, inactive account sign-out, password reset and invitation activation');
sql.close();

