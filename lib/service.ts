import {SUPABASE_KEY,SUPABASE_URL} from './project';
import {type Profile,type Candidate,publicDirectory,canonical} from './data';

// The supplied public Supabase project is reused. The browser SDK ships locally.
type SupabaseClient = {auth:any;from:(name:string)=>any};
let clientPromise:Promise<SupabaseClient>|undefined;
export function connect() {
  if(clientPromise) return clientPromise;
  clientPromise=new Promise<SupabaseClient>((resolve,reject)=>{
    const loaded=()=>{
      try{
        const sdk=(window as any).supabase;
        resolve(sdk.createClient(SUPABASE_URL,SUPABASE_KEY,{
          auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:true},
          global:{fetch:(input:RequestInfo|URL,init?:RequestInit)=>fetch(input,{...init,signal:init?.signal||AbortSignal.timeout(14000)})}
        }));
      }catch(err){reject(err)}
    };
    if((window as any).supabase){loaded();return;}
    const script=document.createElement('script');
    script.src='/vendor/supabase-2.121.0.js';
    script.onload=loaded;
    script.onerror=()=>reject(new Error('Sign-in could not load. Please refresh the page.'));
    document.head.appendChild(script);
  });
  clientPromise.catch(()=>{clientPromise=undefined});
  return clientPromise;
}

// Keep the directory lightweight. Phone numbers, account emails and activity
// flags are not fields of the project's public view.
const publicFields='full_name,nickname,designation,role,avatar_url';
const privateFields='user_id,'+publicFields+',official_email,phone,linkedin_url,instagram_url,about_me,skills,achievements,is_active';
async function publicRows(query: URLSearchParams) {
  const response=await fetch(SUPABASE_URL+'/rest/v1/public_profiles?'+query,{
    headers:{apikey:SUPABASE_KEY},signal:AbortSignal.timeout(10000),cache:'no-store'
  });
  if(!response.ok)throw new Error('Public profiles unavailable.');
  return response.json() as Promise<Partial<Profile>[]>;
}
export async function directory(){
  const rows=await publicRows(new URLSearchParams({select:publicFields}));
  return publicDirectory(rows);
}
export async function moreDetails(p:Profile) {
  const query=new URLSearchParams({select:'about_me,skills,achievements,linkedin_url,instagram_url',
    full_name:'eq.'+p.full_name,limit:'2'});
  if(p.nickname)query.set('nickname','eq.'+p.nickname);
  const result=await publicRows(query);
  if(result.length!==1)return p;
  const values=result[0];
  return {...p,about_me:values.about_me||'',achievements:values.achievements||'',skills:values.skills||'',
    linkedin_url:values.linkedin_url||p.linkedin_url,instagram_url:values.instagram_url||p.instagram_url};
}
function check(error?:{message:string}|null) {
  if(error) throw new Error(error.message);
}
async function session(){
  const client=await connect();
  const {data,error}=await client.auth.getSession();
  check(error);
  if(!data.session)throw new Error('Your session has expired. Please sign in again.');
  return data.session;
}
export async function account() {
  const client=await connect();
  const {data,error}=await client.auth.getUser();
  check(error);
  if(!data.user)throw new Error('Please sign in again.');
  if(data.user.app_metadata?.gamechangers_invite_pending===true) return null;
  const result=await client.from('profiles').select(privateFields).eq('user_id',data.user.id).maybeSingle();
  if(result.error)throw new Error('Could not load your team profile. Please try again or contact your team leader.');
  if(!result.data?.is_active)throw new Error('Your recruiter account is inactive. Please contact your team leader.');
  return result.data as Profile;
}
export async function signIn(email:string,password:string) {
  const client=await connect();
  const {error}=await client.auth.signInWithPassword({email:canonical(email),password});
  check(error);
  try{return await account()}catch(error){await logout().catch(()=>{});throw error}
}
export async function logout(){
  const client=await connect();
  const {error}=await client.auth.signOut({scope:'local'});
  check(error);
}
export async function reset(email:string){
  const client=await connect();
  const {error}=await client.auth.resetPasswordForEmail(canonical(email),{redirectTo:location.origin+'/?reset=1'});
  check(error);
}
async function teamAction(action:string,body:object) {
  const auth=await session();
  const res=await fetch(SUPABASE_URL+'/functions/v1/'+action,{
    method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,Authorization:'Bearer '+auth.access_token},
    body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  const info=await res.json().catch(()=>null) as {error?:string}|null;
  if(!res.ok||info?.error)throw new Error(info?.error||'The team service did not complete this request. Please contact your team leader.');
}
export async function newPassword(password:string,invite:boolean,finishOnly=false) {
  const c=await connect();
  const {data,error}=await c.auth.getUser();
  check(error);
  if(invite&&!data.user?.app_metadata?.gamechangers_invite_pending)throw new Error('This invitation is no longer pending. Sign in or request a new link.');
  if(!finishOnly) {
    const response=await c.auth.updateUser({password});
    check(response.error);
  }
  if(invite){
    try{
      await teamAction('complete-recruiter-invite',{});
      const fresh=await c.auth.refreshSession();
      check(fresh.error);
    }catch{
      throw new Error('Your password was saved. Activation could not be confirmed. Retry activation or contact your team leader.');
    }
  }
  const user=await account();
  if(!user)throw new Error('Your account is still awaiting activation.');
  return user;
}
export async function team(){
  const client=await connect();
  const {data,error}=await client.from('profiles')
    .select('user_id,full_name,nickname,designation,role,official_email,phone,avatar_url,is_active')
    .order('full_name');
  check(error);
  return data as Profile[];
}
function editable(p:Profile) {
  const {full_name,nickname,designation,phone,linkedin_url,instagram_url,about_me,skills,achievements}=p;
  return {full_name,nickname,designation,phone,linkedin_url,instagram_url,about_me,skills,achievements};
}
export async function invitePerson(p:Profile){
  await teamAction('create-recruiter',{...editable(p),official_email:canonical(p.official_email),redirectTo:location.origin+'/?invite=1'});
}
export async function savePerson(p:Profile) {
  const client=await connect();
  const auth=await session();
  if(auth.user.id!==p.user_id)throw new Error('The signed-in account has changed. Refresh and try again.');
  const fields={...editable(p),avatar_url:p.avatar_url||null,updated_at:new Date().toISOString()};
  const {data,error}=await client.from('profiles').update(fields).eq('user_id',auth.user.id).eq('is_active',true).select(privateFields).maybeSingle();
  check(error);
  if(!data)throw new Error('The profile was not saved. Please check your access.');
  return data as Profile;
}
export async function setAccess(p:Profile) {
  const c=await connect();
  const {data,error}=await c.from('profiles').update({is_active:!p.is_active,updated_at:new Date().toISOString()})
    .eq('user_id',p.user_id).eq('is_active',p.is_active).neq('role','admin').select('user_id,is_active').maybeSingle();
  if(error||!data||data.is_active===p.is_active)throw new Error('Access was not changed. Refresh the list or check your permissions.');
}
export async function hotlist<T=Candidate[]>(method='GET',item?:Candidate){
  const auth=await session();
  const result=await fetch('/api/candidates',{method,cache:'no-store',headers:{'Content-Type':'application/json','x-team-session':auth.access_token},
    body:item?JSON.stringify(item):undefined,signal:AbortSignal.timeout(25000)});
  const json=await result.json() as any;
  if(!result.ok)throw new Error(json.error||'Could not update the hotlist.');
  return json as T;
}
