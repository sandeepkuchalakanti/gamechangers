'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Crown,UserRound,LockKeyhole,Check} from 'lucide-react';
import {Dialog,ErrorBox,Password} from './common';
import {Landing} from './landing';
import {Workspace} from './workspace';
import {example,roster,type Profile,type Snapshot,errorText} from '@/lib/data';
import * as api from '@/lib/service';

type Screen='login'|'forgot'|'invite'|'reset';
type Demo='leader'|'recruiter';
const key='game-changers-demo-v1';
function readDemo():Snapshot {
  try{
    const stored=JSON.parse(localStorage.getItem(key)||'null');
    if(stored?.people?.length && Array.isArray(stored.list))return stored;
  }catch{}
  return example();
}
function go(path:string){
  history.replaceState(history.state,'',location.pathname+path);
  window.scrollTo({top:0,behavior:'instant'});
}
function Login({initial,initialError,close,openRole,success}:{
  initial:Screen;initialError:string;close:()=>void;openRole:(role:Demo)=>void;success:(p:Profile)=>void
}){
  const [screen,show]=useState(initial),[error,fail]=useState(initialError),[busy,setBusy]=useState(false);
  const [email,changeEmail]=useState(''),[info,notify]=useState(''),[finish,retry]=useState(false);
  const setup=screen==='invite'||screen==='reset';
  const login=screen==='login';
  const title={login:'Recruiter login',forgot:'Reset password',invite:'Activate account',reset:'New password'}[screen];
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const password=String(f.get('password')||'');
    fail('');notify('');setBusy(true);
    try{
      if(login){
        const p=await api.signIn(email,password);
        if(p)success(p);
        else show('invite');
      }else if(setup){
        if(!finish&&password!==f.get('confirm'))throw new Error('Passwords do not match. Please try again.');
        success(await api.newPassword(password,screen==='invite',finish));
      }else{
        await api.reset(email);
        notify('If this email belongs to an account, a reset link will arrive in your inbox.');
      }
    }catch(e){
      const t=errorText(e);fail(t);if(t.startsWith('Your password was saved'))retry(true);
    }finally{setBusy(false)}
  };
  const quit=()=>{if(setup)void api.logout().catch(()=>{});close()};
  return <Dialog label={title} close={quit} kind="auth" locked={busy}>
    <div className="caption"><LockKeyhole size={16}/>Game Changers</div><h2>{title}</h2>
    {setup&&<p>{screen==='invite'?'Choose a password to finish your invitation.':'Choose a new password for your team account.'}</p>}
    {screen==='forgot'&&<p>Enter your official email to request a password reset link.</p>}
    <form key={screen} onSubmit={submit}>
      {!setup&&<label className="field">Official email<input type="email" autoComplete="username" placeholder="you@company.com" value={email} onChange={e=>changeEmail(e.target.value)} required/></label>}
      {login&&<Password label="Password" name="password"/>}
      {setup&&!finish&&<><Password label="New password" name="password" fresh/><Password label="Confirm password" name="confirm" fresh/></>}
      {login&&<button type="button" className="link forgot" disabled={busy} onClick={()=>{show('forgot');fail('')}}>Forgot password?</button>}
      <ErrorBox text={error}/>
      {info&&<p className="success" role="status"><Check size={18}/>{info}</p>}
      {!info&&<button disabled={busy} className="btn gold">{busy?'Please wait…':login?'Sign in':screen==='forgot'?'Send reset link':finish?'Retry activation':screen==='invite'?'Activate account':'Save password'}</button>}
      {screen==='forgot'&&<button type="button" disabled={busy} className="link" onClick={()=>{show('login');fail('');notify('')}}>Back to sign in</button>}
    </form>
    {login&&<div className="demos">
      <div className="divider">Preview dashboard</div>
      <div><button disabled={busy} className="btn border" onClick={()=>openRole('leader')}><Crown size={16}/>Team Leader</button>
      <button disabled={busy} className="btn border" onClick={()=>openRole('recruiter')}><UserRound size={16}/>Recruiter</button></div>
      <small>Sample data only. No password needed.</small>
    </div>}
  </Dialog>
}

export default function Home(){
  const [screen,setScreen]=useState<Screen|null>(null),[loginError,fail]=useState(''),[dash,setDash]=useState(false);
  const [people,setPublic]=useState(roster),[user,setUser]=useState<Profile|null>(null);
  const [preview,storeDemo]=useState<Snapshot|null>(null);
  const mode=useRef<'public'|'demo'|'live'>('public');
  const request=useRef(0);
  const refreshPublic=async()=>{
    const current=++request.current;
    try{
      const data=await api.directory();
      if(current===request.current && data.length)setPublic(data);
    }catch{/* The supplied public roster remains available offline. */}
  };
  function demo(role:Demo,reset=false){
    mode.current='demo';
    const data=reset?example():readDemo();
    const p=role==='leader'?data.people[0]:data.people.find(x=>x.user_id==='cast-8'&&x.is_active)||
      data.people.find(x=>x.role!=='admin'&&x.is_active);
    if(!p){mode.current='public';fail('No active demo recruiters. Restore access from the team leader preview.');setScreen('login');return}
    try{sessionStorage.setItem('gc-as',role);localStorage.setItem(key,JSON.stringify(data))}catch{}
    setUser(p);storeDemo(data);setDash(true);setScreen(null);fail('');go('#dashboard');
  }
  function enter(p:Profile){
    mode.current='live';setUser(p);storeDemo(null);setScreen(null);setDash(true);fail('');go('#dashboard');
  }
  function clear(){
    mode.current='public';setUser(null);storeDemo(null);setDash(false);setScreen(null);fail('');
    try{sessionStorage.removeItem('gc-as')}catch{}
    go('');void refreshPublic();
  }
  useEffect(()=>{
    let mounted=true;
    let unsub:(()=>void)|undefined;
    const url=new URL(location.href);
    const hash=new URLSearchParams(url.hash.slice(1));
    const reset=url.searchParams.get('reset')==='1'||hash.get('type')==='recovery';
    const invite=url.searchParams.has('invite')||hash.get('type')==='invite';
    const callback=invite||reset||hash.has('access_token')||url.searchParams.has('code')||hash.has('error')||url.searchParams.has('error');
    const previous=()=>{try{return sessionStorage.getItem('gc-as')}catch{return null}};
    const role=url.searchParams.get('preview')||(url.hash==='#dashboard'?previous():null);
    if(!callback && (role==='leader'||role==='recruiter')){demo(role);return}
    if(callback){try{sessionStorage.removeItem('gc-as')}catch{}}
    const boot=async()=>{
      if(url.hash==='#login')setScreen('login');
      try{
        const c=await api.connect();
        if(!mounted||mode.current==='demo')return;
        const {data:{subscription}}=c.auth.onAuthStateChange((event:string)=>{
          if(!mounted||mode.current==='demo')return;

          if(event==='PASSWORD_RECOVERY')setScreen('reset');
        });
        unsub=()=>subscription.unsubscribe();
        const {data,error}=await c.auth.getSession();
        if(!mounted||mode.current!=='public')return;
        if(callback)go('');
        if(error||(callback&&(!data.session||hash.has('error')||url.searchParams.has('error'))))
          throw new Error('That link is invalid or expired. Request a fresh link and try again.');
        if(!data.session){if(url.hash==='#dashboard')setScreen('login');return}
        if(reset){setScreen('reset');return}
        const p=await api.account();
        if(!mounted||mode.current!=='public')return;
        if(!p){setScreen('invite');return}
        if(invite){throw new Error('This invitation is no longer pending. Sign in to continue.')}
        mode.current='live';setUser(p);setScreen(null);setDash(url.hash==='#dashboard');
      }catch(e){
        if(!mounted||mode.current!=='public')return;
        if(callback||url.hash==='#dashboard'||url.hash==='#login'){
          fail(errorText(e));setScreen('login');go('');
        }
      }
    };
    void boot();
    void refreshPublic();
    return ()=>{mounted=false;unsub?.()};
  },[]);
  useEffect(()=>{
    if(!user||preview)return;
    let disposed=false;
    let remove:(()=>void)|undefined;
    void api.connect().then(client=>{
      if(disposed)return;
      const {data:{subscription}}=client.auth.onAuthStateChange((event:string,session:{user?:{id:string}}|null)=>{
        if(disposed||mode.current!=='live')return;
        if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&session?.user?.id!==user.user_id)){
          clear();
        }
      });
      remove=()=>subscription.unsubscribe();
    });
    return ()=>{disposed=true;remove?.()};
  },[user,preview]);
  if(user&&dash)return <Workspace key={user.user_id} user={user} preview={preview}
    setUser={p=>{setUser(p);if(!preview)void refreshPublic()}}
    update={data=>{try{localStorage.setItem(key,JSON.stringify(data))}catch{throw new Error('Unable to save preview changes in this browser.')}storeDemo(data)}}
    onDirectoryChange={refreshPublic} reset={()=>demo(user.role==='admin'?'leader':'recruiter',true)}
    website={()=>{setDash(false);go('#home')}}
    logout={async()=>{if(!preview)await api.logout();if(mode.current!=='public')clear()}}/>;
  const directory=preview?preview.people.filter(p=>p.is_active&&!p.pending).map(p=>p.user_id==='cast-0'?{
    ...p,official_email:roster[0].official_email,phone:p.phone||roster[0].phone,linkedin_url:p.linkedin_url||roster[0].linkedin_url,instagram_url:p.instagram_url||roster[0].instagram_url
  }:p):people;
  return <>
    <Landing people={directory} logged={!!user} demo={!!preview}
      openAccount={()=>{fail('');if(user){setDash(true);go('#dashboard')}else setScreen('login')}}/>
    {screen&&<Login key={screen} initial={screen} initialError={loginError}
      close={()=>{setScreen(null);fail('');if(location.hash==='#login')go('')}} openRole={demo} success={enter}/>}
  </>;
}
