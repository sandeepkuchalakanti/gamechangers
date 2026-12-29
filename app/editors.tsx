'use client';
import {useState,type FormEvent} from 'react';
import {Save,MailPlus,Trash2,Check,ShieldCheck} from 'lucide-react';
import {type Profile,type Candidate,fullRole,safeLink,stages,errorText,canonical} from '@/lib/data';
import {Avatar,Dialog,ErrorBox} from './common';

type Save<T>=(v:T)=>Promise<void>;
function fields(form:HTMLFormElement) {
  return Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,String(v).trim()])) as Record<string,string>;
}
function Field({record,name,label,needed=false,kind='text',wide=false,limit=120,hint=''}:{
  record:Profile|Candidate;name:string;label:string;needed?:boolean;kind?:string;wide?:boolean;limit?:number;hint?:string
}) {
  const value=(record as unknown as Record<string,string>)[name]||'';
  const props={name,defaultValue:value,placeholder:hint,maxLength:limit,required:needed};
  return <label className={'field '+(wide?'wide':'')}><span>{label}{needed&&<b aria-hidden="true"> *</b>}</span>
    {kind==='area'?<textarea {...props} rows={3}/>:<input type={kind} {...props}/>}</label>;
}
export function Confirm({title,text,action,close,proceed,destructive=false}:{
  title:string;text:string;action:string;close:()=>void;proceed:()=>Promise<void>;destructive?:boolean
}){
  const [busy,setBusy]=useState(false),[error,fail]=useState('');
  return <Dialog label={title} close={close} locked={busy} kind="ask">
    <h2>{title}</h2><p>{text}</p><ErrorBox text={error}/>
    <div className="actions"><button disabled={busy} className="btn border" onClick={close}>Cancel</button>
      <button disabled={busy} className={'btn '+(destructive?'danger':'gold')} onClick={async()=>{
        setBusy(true);fail('');
        try{await proceed();close()}catch(e){fail(errorText(e))}finally{setBusy(false)}
      }}>{busy?'Please wait…':action}</button></div>
  </Dialog>
}
export function CandidateEditor({item,people,admin,close,save,remove}:{
 item:Candidate;people:Profile[];admin:boolean;close:()=>void;save:Save<Candidate>;remove:Save<Candidate>
}){
  const [busy,setBusy]=useState(false),[error,fail]=useState(''),[deleting,confirm]=useState(false);
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    const data=fields(e.currentTarget);
    if(!data.name||!data.title){fail('Please add a name and job title.');return}
    setBusy(true);fail('');
    try{await save({...item,...data});close()}catch(e){fail(errorText(e))}finally{setBusy(false)}
  };
  const title=item.id?'Edit candidate':'Add candidate';
  return <Dialog label={title} close={close} locked={busy} kind="editor">
    <div className="caption">Candidate hotlist</div><h2>{title}</h2>
    <form onSubmit={submit}>
      <div className="form-grid">
        <Field record={item} name="name" label="Full name" needed limit={100}/>
        <Field record={item} name="title" label="Job title" needed/>
        <Field record={item} name="email" label="Email" kind="email" limit={250}/>
        <Field record={item} name="phone" label="Phone" kind="tel" limit={40}/>
        <Field record={item} name="location" label="Location" hint="City, state or remote"/>
        <Field record={item} name="availability" label="Availability" limit={70} hint="Start date or notice period"/>
        <label className={'field '+(!admin?'wide':'')}>Stage<select name="stage" defaultValue={item.stage}>{stages.map(s=><option key={s}>{s}</option>)}</select></label>
        {admin&&<label className="field">Assigned recruiter<select name="owner" defaultValue={item.owner}>
          {!people.some(p=>p.user_id===item.owner)&&<option value={item.owner}>Current recruiter</option>}
          {people.filter(p=>p.is_active||p.user_id===item.owner).map(p=><option key={p.user_id} value={p.user_id}>{p.full_name}{p.nickname?' ('+p.nickname+')':''}{p.is_active?'':' · Inactive'}</option>)}
        </select></label>}
        <Field record={item} name="skills" label="Skills" wide limit={500} hint="e.g. Java, Spring Boot, AWS"/>
        <Field record={item} name="notes" label="Recruiter notes" kind="area" wide limit={2400} hint="Interview details, feedback or next steps"/>
      </div>
      <ErrorBox text={error}/>
      <div className="actions">
        {item.id&&<button className="delete" title="Delete candidate" aria-label="Delete candidate" type="button" disabled={busy} onClick={()=>confirm(true)}><Trash2 size={17}/>Delete</button>}
        <button disabled={busy} type="button" className="btn border" onClick={close}>Cancel</button>
        <button disabled={busy} className="btn gold">{busy?'Saving…':item.id?'Save changes':'Add candidate'}</button>
      </div>
    </form>
    {deleting&&<Confirm title="Delete candidate?" text={item.name+' will be removed from the hotlist. This cannot be undone.'}
      action="Delete" close={()=>confirm(false)} destructive proceed={async()=>{await remove(item);close()}}/>}
  </Dialog>
}
export function ProfileEditor({person,save,close,demo}:{person:Profile;save:Save<Profile>;close?:()=>void;demo:boolean}) {
  const invite=!!close;
  const [busy,setBusy]=useState(false),[error,fail]=useState(''),[saved,success]=useState(false);
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    const values=fields(e.currentTarget);
    if(!values.full_name||!values.designation){fail('Please enter a full name and designation.');return}
    if(['avatar_url','linkedin_url','instagram_url'].some(k=>values[k]&&!safeLink(values[k]))){fail('Use a valid HTTPS address for profile and photo links.');return}
    setBusy(true);fail('');success(false);
    try{
      await save({...person,...values,official_email:invite?canonical(values.official_email):person.official_email});
      success(true);close?.();
    }catch(e){fail(errorText(e))}finally{setBusy(false)}
  };
  const form=<form className="profile-form" onSubmit={submit} onChange={()=>success(false)}>
    {!invite&&<div className="profile-header"><Avatar person={person}/><span><strong>{person.full_name}</strong><small>{fullRole(person)} · {person.official_email}</small></span></div>}
    <div className="form-grid">
      <Field record={person} name="full_name" label="Full name" needed limit={90}/>
      <Field record={person} name="nickname" label="Preferred name" limit={60}/>
      <Field record={person} name="designation" label="Designation" needed limit={90}/>
      <Field record={person} name="phone" label="Phone" kind="tel" limit={40}/>
      {invite?<Field record={person} name="official_email" label="Official email" needed wide kind="email" limit={250}/>:
        <Field record={person} name="avatar_url" label="Profile photo URL" wide kind="url" hint="https://…" limit={1200}/>}
      <Field record={person} name="linkedin_url" label="LinkedIn URL" kind="url" hint="https://…" limit={800}/>
      <Field record={person} name="instagram_url" label="Instagram URL" kind="url" hint="https://…" limit={800}/>
      <Field record={person} name="about_me" label={invite?'Introduction':'About me'} kind="area" wide limit={2000}/>
      <Field record={person} name="skills" label="Skills & expertise" wide limit={500}/>
      <Field record={person} name="achievements" label="Achievements" wide kind="area" limit={1500}/>
    </div>
    <ErrorBox text={error}/>
    {saved&&<p className="success" role="status"><Check size={18}/>Profile saved.</p>}
    <div className="actions">
      {invite&&<button className="btn border" type="button" disabled={busy} onClick={close}>Cancel</button>}
      <button className="btn gold" disabled={busy}>{invite?<MailPlus size={17}/>:<Save size={17}/>}{busy?'Please wait…':invite?(demo?'Simulate invitation':'Send invitation'):'Save profile'}</button>
    </div>
  </form>;
  return close?<Dialog close={close} label="Invite recruiter" locked={busy} kind="editor">
    <div className="caption"><ShieldCheck size={16}/>Recruiter access</div><h2>Invite recruiter</h2>
    <p>{demo?'This adds a sample invitation to the demo. No email will be sent.':'An invitation link will go to the approved address so the recruiter can set a password.'}</p>{form}
  </Dialog>:<div className="panel profile-panel"><p className="hint">Your introduction, photo, skills and social links appear on your team profile. Account contact details are managed separately.</p>{form}</div>;
}
