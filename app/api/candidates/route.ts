import {getDb} from '@/db';
import {candidates} from '@/db/schema';
import {eq,and,desc} from 'drizzle-orm';
import {z} from 'zod';
import {stages} from '@/lib/data';
import {SUPABASE_URL,SUPABASE_KEY} from '@/lib/project';

export const dynamic = 'force-dynamic';
const respond = (body:unknown,status=200) => Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
class RequestError extends Error { constructor(text:string,public status:number){super(text)} }
const schema=z.object({
  name:z.string().trim().min(1).max(100), title:z.string().trim().min(1).max(120),
  email:z.union([z.literal(''),z.string().trim().email().max(250)]),phone:z.string().trim().max(40),
  location:z.string().trim().max(120),skills:z.string().trim().max(500),stage:z.enum(stages),
  availability:z.string().trim().max(70),notes:z.string().trim().max(2400),owner:z.string().uuid()
});
async function handle(req:Request){
  try{
    // Verify the Supabase identity and its active team role on every data request.
    const token=req.headers.get('x-team-session');
    if(!token) throw new RequestError('Please sign in to access the hotlist.',401);
    const read=async(path:string)=>{
      const result=await fetch(SUPABASE_URL+path,{headers:{apikey:SUPABASE_KEY, Authorization:'Bearer '+token},
        signal:AbortSignal.timeout(10000),cache:'no-store'});
      if(result.status===401 || result.status===403)throw new RequestError('Session expired. Please sign in again.',401);
      if(!result.ok)throw new RequestError('Unable to verify team membership. Please try again.',503);
      return result.json() as Promise<any>;
    };
    const user=await read('/auth/v1/user');
    if(!user.id || user.app_metadata?.gamechangers_invite_pending)throw new RequestError('Account activation is required.',403);
    async function member(id:string) {
      const profiles=await read('/rest/v1/profiles?user_id=eq.'+encodeURIComponent(id)+'&select=user_id,is_active,role');
      const p=profiles[0];
      if(!p?.is_active || p.user_id!==id)throw new RequestError('An active recruiter account is required.',403);
      return p;
    }
    const actor=await member(user.id);
    const admin=actor.role==='admin';
    const filter=admin?undefined:eq(candidates.owner,user.id);
    const db=getDb();
    if(req.method==='GET')return respond(await db.select().from(candidates).where(filter).orderBy(desc(candidates.updated)));
    if(!req.headers.get('content-type')?.startsWith('application/json'))throw new RequestError('Expected JSON.',400);
    const data=await req.json().catch(()=>null) as Record<string,unknown>|null;
    if(!data) throw new RequestError('Invalid candidate details.',400);
    const match=()=>{
      const key=z.object({id:z.string().uuid(),updated:z.number().int().positive()}).safeParse(data);
      if(!key.success)throw new RequestError('Refresh the hotlist and try again.',400);
      return and(filter,eq(candidates.id,key.data.id),eq(candidates.updated,key.data.updated));
    };
    const missing='The record changed or is no longer available. Refresh the hotlist.';
    if(req.method==='DELETE'){
      const removed=await db.delete(candidates).where(match()).returning({id:candidates.id});
      return removed.length?respond(removed[0]):respond({error:missing},409);
    }
    const parsed=schema.safeParse(data);
    if(!parsed.success)return respond({error:'Check the name, title, recruiter and contact fields.'},400);
    const fields=parsed.data;
    if(fields.owner!==user.id) {
      if(!admin)return respond({error:'Only the team leader can reassign candidates.'},403);
      await member(fields.owner);
    }
    const values={...fields,updated:Date.now()};
    if(req.method==='POST'){
      const row={...values,id:crypto.randomUUID()};
      await db.insert(candidates).values(row);
      return respond(row,201);
    }
    const rows=await db.update(candidates).set(values).where(match()).returning();
    return rows.length?respond(rows[0]):respond({error:missing},409);
  }catch(err){
    if(err instanceof RequestError)return respond({error:err.message},err.status);
    return respond({error:'Hotlist unavailable. Please try again.'},503);
  }
}
export const GET=handle;
export const POST=handle;
export const PATCH=handle;
export const DELETE=handle;

