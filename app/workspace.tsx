'use client';
import {useState,useEffect,useRef} from 'react';
import {LayoutDashboard,UsersRound,UserRound,ContactRound,Globe,LogOut,UserRoundPlus,Menu,X,Plus,Download,RotateCcw,RefreshCw,ClipboardList,CircleCheckBig,MessagesSquare,BriefcaseBusiness,Check,PenLine,UserRoundCheck,UserRoundMinus,Mail,Search} from 'lucide-react';
import {Brand,SearchInput,ErrorBox,Avatar} from './common';
import {ProfileEditor,CandidateEditor,Confirm} from './editors';
import {type Profile,type Candidate,type Snapshot,canRead,labelFor,stages,blankCandidate,candidateCSV,errorText,canonical,stem,fullRole} from '@/lib/data';
import * as api from '@/lib/service';

const tabs=[
  {id:'overview',name:'Overview',icon:LayoutDashboard},
  {id:'hotlist',name:'Candidate hotlist',icon:ContactRound},
  {id:'team',name:'Recruiters',icon:UsersRound},
  {id:'profile',name:'My profile',icon:UserRound}
] as const;
type Tab=typeof tabs[number]['id'];
type Props={user:Profile;preview:Snapshot|null;update:(v:Snapshot)=>void;setUser:(v:Profile)=>void;logout:()=>Promise<void>;website:()=>void;reset:()=>void;onDirectoryChange:()=>Promise<void>};
function csv(items:Candidate[],people:Profile[]){
  const url=URL.createObjectURL(new Blob(['\ufeff',candidateCSV(items,people)],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='Game-Changers-Hotlist-'+new Date().toISOString().slice(0,10)+'.csv';
  link.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function CandidateTable({items,people,admin,edit}:{items:Candidate[];people:Profile[];admin:boolean;edit:(row:Candidate)=>void}){
  return <div className={'rows '+(admin?'leader-rows':'')}>
    <div className="row head-row"><span>Candidate</span><span>Location</span>{admin&&<span>Recruiter</span>}<span>Stage</span><span/></div>
    {items.map(item=><button key={item.id} className="row data-row" onClick={()=>edit(item)} aria-label={'Edit '+item.name}>
      <span className="row-name"><b>{item.name}</b><small>{item.title}</small></span>
      <span className="location">{item.location||'Unspecified'}</span>
      {admin&&<span className="assigned">{labelFor(people,item.owner)}</span>}
      <span className={'badge stage'+stages.indexOf(item.stage)}>{item.stage}</span>
      <PenLine size={16}/>
    </button>)}
  </div>
}
export function Workspace({user,preview,setUser,update,website,logout,reset,onDirectoryChange}:Props){
  const admin=user.role==='admin';
  const [tab,change]=useState<Tab>('overview'),[mobile,toggle]=useState(false);
  const [query,search]=useState(''),[stage,filter]=useState('All'),[owner,selectOwner]=useState('All');
  const [candidate,edit]=useState<Candidate|null>(null),[inviting,invite]=useState(false),[target,access]=useState<Profile|null>(null);
  const [resetting,askReset]=useState(false),[loading,wait]=useState(!preview),[error,fail]=useState(''),[message,notify]=useState('');
  const [records,store]=useState<Candidate[]>([]),[members,setMembers]=useState<Profile[]>([user]);
  const [sync,refresh]=useState(0);
  const ref=useRef<HTMLElement>(null);
  const list=(preview?.list||records).filter(c=>canRead(user,c)).sort((a,b)=>b.updated-a.updated);
  const people=preview?.people||(admin?members:[user]);
  const filtered=list.filter(c=>(stage==='All'||stage===c.stage)&&(owner==='All'||owner===c.owner)&&
    [c.name,c.title,c.location,c.email,c.skills,c.phone,c.availability,labelFor(people,c.owner)].join(' ').toLowerCase().includes(canonical(query)));
  const shown=people.filter(p=>[p.full_name,p.nickname,p.official_email,p.designation].join(' ').toLowerCase().includes(canonical(query))&&
    (stage==='All'||(stage==='Active'?p.is_active:stage==='Inactive'?!p.is_active&&!p.pending:p.pending)));
  const totals=stages.map(s=>list.filter(c=>c.stage===s).length);
  const tiles=[
    {label:'Candidates',count:list.length,icon:ClipboardList,stage:'All'},
    {label:'Available',count:totals[0],icon:CircleCheckBig,stage:'Available'},
    {label:'Interviews',count:totals[2],icon:MessagesSquare,stage:'Interview'},
    {label:'Placed',count:totals[3],icon:BriefcaseBusiness,stage:'Placed'}
  ];
  function navigate(next:Tab,stage='All'){
    change(next);toggle(false);search('');filter(stage);selectOwner('All');
    window.scrollTo({top:0,behavior:'instant'});
    ref.current?.focus({preventScroll:true});
  }
  useEffect(()=>{
    if(!message)return;
    const timer=setTimeout(()=>notify(''),4000);
    return ()=>clearTimeout(timer);
  },[message]);
  useEffect(()=>{
    function esc(e:KeyboardEvent){if(e.key==='Escape')toggle(false)}
    window.addEventListener('keydown',esc);return ()=>window.removeEventListener('keydown',esc);
  },[]);
  useEffect(()=>{
    if(preview)return;
    let ignore=false;
    wait(true);fail('');
    void Promise.allSettled([api.hotlist(),admin?api.team():Promise.resolve([user])]).then(([vacancies,staff])=>{
      if(ignore)return;
      const errors:string[]=[];
      if(vacancies.status==='fulfilled')store(vacancies.value);
      else {store([]);errors.push(errorText(vacancies.reason))}
      if(staff.status==='fulfilled')setMembers(staff.value);
      else {setMembers([user]);errors.push('Unable to load the recruiter list.')}
      fail(errors.join(' '));wait(false);
    });
    return ()=>{ignore=true};
  },[sync,admin,preview,user]);
  const reload=()=>refresh(n=>n+1);
  async function saveCandidate(c:Candidate) {
    const next=preview?{...c,id:c.id||crypto.randomUUID(),updated:Date.now()}:
      await api.hotlist<Candidate>(c.id?'PATCH':'POST',c);
    const updateList=(rows:Candidate[])=>[next,...rows.filter(x=>x.id!==next.id)];
    if(preview)update({...preview,list:updateList(preview.list)});
    else store(updateList);
    search('');filter('All');selectOwner('All');notify(c.id?'Candidate updated.':'Candidate added to the hotlist.');
  }
  async function remove(c:Candidate){
    if(preview)update({...preview,list:preview.list.filter(x=>x.id!==c.id)});
    else {await api.hotlist('DELETE',c);store(old=>old.filter(x=>x.id!==c.id))}
    notify('Candidate deleted.');
  }
  async function saveProfile(p:Profile){
    const current=preview?p:await api.savePerson(p);
    if(preview)update({...preview,people:people.map(x=>x.user_id===p.user_id?p:x)});
    setUser(current);
  }
  async function inviteRecruiter(p:Profile){
    if(people.some(x=>canonical(x.official_email)===canonical(p.official_email)))throw new Error('That email is already on the recruiter list.');
    if(preview)update({...preview,people:[...people,{...p,user_id:crypto.randomUUID(),is_active:false,pending:true}]});
    else{await api.invitePerson(p);reload()}
    notify(preview?'Demo invitation added. No email was sent.':'Invitation sent to '+p.official_email+'.');
    filter('All');search('');
  }
  async function setActive(p:Profile){
    if(preview)update({...preview,people:people.map(x=>x.user_id===p.user_id?{...p,is_active:!p.is_active,pending:false}:x)});
    else {await api.setAccess(p);reload();void onDirectoryChange()}
    notify(p.is_active?'Recruiter access paused.':'Recruiter access activated.');
  }
  const title=tab==='overview'?'Welcome, '+user.full_name.split(' ')[0]:tabs.find(t=>t.id===tab)?.name;
  const openNew=()=>edit(blankCandidate(user.user_id));
  const empty=()=> <div className="none"><ContactRound size={34}/><p>No candidates yet.</p><button className="link" onClick={openNew}>Add your first candidate</button></div>;
  const noResults=<div className="none"><Search size={25}/><p>No matching results.</p><button className="link" onClick={()=>navigate(tab)}>Clear filters</button></div>;
  return <div className="workspace">
    <div className="mobile-head"><button onClick={website}><Brand/></button><button aria-label="Open dashboard menu" className="icon" onClick={()=>toggle(true)}><Menu/></button></div>
    {mobile&&<button className="side-veil" onClick={()=>toggle(false)} aria-label="Dismiss menu"/>}
    <aside className={mobile?'expanded':''}>
      <div className="side-logo"><button onClick={website} aria-label="Game Changers website"><Brand/></button><button className="icon" aria-label="Close menu" onClick={()=>toggle(false)}><X/></button></div>
      <div className="role-label">{admin?'Team Leader':'Recruiter'} workspace</div>
      <nav aria-label="Dashboard">{tabs.filter(t=>t.id!=='team'||admin).map(t=>
        <button key={t.id} aria-current={tab===t.id?'page':undefined} onClick={()=>navigate(t.id)}><t.icon size={19}/>{t.name}</button>)}
      </nav>
      <div className="side-bottom">
        <button onClick={website}><Globe size={19}/>View website</button>
        <button onClick={async()=>{try{await logout()}catch(e){fail(errorText(e));toggle(false)}}}><LogOut size={19}/>{preview?'Exit demo':'Sign out'}</button>
        <button className="signed-in" onClick={()=>navigate('profile')}><Avatar person={user}/><span><b>{user.full_name}</b><small>{fullRole(user)}</small></span></button>
      </div>
    </aside>
    <main tabIndex={-1} ref={ref}>
      {preview&&<div className="preview-note"><span><b>Demo workspace</b> · Sample changes stay in this browser. No emails are sent.</span>
        <button onClick={()=>askReset(true)}><RotateCcw size={15}/>Reset demo</button></div>}
      <div className="deskhead">
        <div><div className="caption">{admin?'Team Leader':'Recruiter'} dashboard</div><h1>{title}</h1></div>
        <div className="desk-actions">
          {!preview&&tab!=='profile'&&<button className="icon" aria-label="Refresh data" disabled={loading} onClick={reload}><RefreshCw size={17}/></button>}
          {tab==='hotlist'&&<button disabled={!filtered.length} className="btn border" onClick={()=>csv(filtered,people)}><Download size={17}/>Export CSV</button>}
          {(tab==='overview'||tab==='hotlist')&&<button disabled={loading} className="btn gold" onClick={openNew}><Plus size={18}/>Add candidate</button>}
          {tab==='team'&&<button className="btn gold" onClick={()=>invite(true)}><UserRoundPlus size={18}/>Invite recruiter</button>}
        </div>
      </div>
      <ErrorBox text={error}/>
      {message&&<div className="toast" role="status"><Check size={18}/>{message}</div>}
      {loading&&tab!=='profile'?<p className="hint" role="status">Loading workspace…</p>:<>
        {tab==='overview'&&<>
          <div className="metrics">{tiles.map(t=><button key={t.label} className="panel" onClick={()=>navigate('hotlist',t.stage)}>
            <span><t.icon size={18}/>{t.label}</span><b>{t.count}</b></button>)}</div>
          <div className="overview">
            <div className="panel"><div className="panel-heading"><h2>Recent candidates</h2><button className="link" onClick={()=>navigate('hotlist')}>View all</button></div>
              {list.length?<CandidateTable items={list.slice(0,5)} people={people} admin={false} edit={edit}/>:empty()}</div>
            <div className="panel pipeline"><div className="panel-heading"><h2>Hiring pipeline</h2></div>
              <div>{stages.map((s,i)=><button key={s} onClick={()=>navigate('hotlist',s)}><span>{s}<b>{totals[i]}</b></span>
                <i><i className={'stage'+i} style={{width:(100*totals[i]/(list.length||1))+'%'}}/></i></button>)}</div></div>
          </div>
          {admin&&<div className="panel team-summary"><div className="stack">{people.filter(p=>p.is_active).slice(0,4).map(p=><Avatar person={p} key={p.user_id}/>)}</div>
            <span><b>{people.filter(p=>p.is_active).length} active team members</b><small>Recruiter profiles and account access</small></span>
            <button className="btn border" onClick={()=>navigate('team')}>Manage team</button></div>}
        </>}
        {tab==='hotlist'&&<div className="panel">
          <div className="filters"><SearchInput value={query} change={search} placeholder="Find a name, skill or role"/>
            <select aria-label="Filter by stage" value={stage} onChange={e=>filter(e.target.value)}><option value="All">All stages</option>{stages.map(s=><option key={s}>{s}</option>)}</select>
            {admin&&<select aria-label="Filter by recruiter" value={owner} onChange={e=>selectOwner(e.target.value)}><option value="All">All recruiters</option>
              {people.map(p=><option value={p.user_id} key={p.user_id}>{p.full_name}</option>)}</select>}
          </div>
          <div className="result-count">{filtered.length} of {list.length} candidates</div>
          {filtered.length?<CandidateTable items={filtered} people={people} admin={admin} edit={edit}/>:list.length?noResults:empty()}
        </div>}
        {tab==='team'&&admin&&<div className="panel">
          <div className="filters"><SearchInput value={query} change={search} placeholder="Search recruiters"/>
            <select aria-label="Filter access" value={stage} onChange={e=>filter(e.target.value)}><option value="All">All accounts</option><option>Active</option><option>Inactive</option>{preview&&<option>Invited</option>}</select>
          </div>
          <div className="result-count">{shown.length} of {people.length} team members</div>
          {shown.length?shown.map(p=><div key={p.user_id} className="staff-row">
            <Avatar person={p}/><span><b>{p.full_name}{p.nickname?' ('+p.nickname+')':''}</b><small>{fullRole(p)}</small></span>
            <div className="staff-contact">{p.official_email&&<a href={'mailto:'+p.official_email}><Mail size={15}/>{p.official_email}</a>}
              {p.phone&&<small>{p.phone}</small>}</div>
            <span className={'badge '+(p.is_active?'stage0':p.pending?'stage1':'stage4')}>{p.is_active?'Active':p.pending?'Invited':'Inactive'}</span>
            {p.role!=='admin'&&p.user_id!==user.user_id&&<button className="access" onClick={()=>access(p)}>{p.is_active?<UserRoundMinus size={16}/>:<UserRoundCheck size={16}/>}{p.is_active?'Pause access':'Activate'}</button>}
          </div>):noResults}
        </div>}
        {tab==='profile'&&<ProfileEditor person={user} demo={!!preview} save={saveProfile}/>}
      </>}
    </main>
    {candidate&&<CandidateEditor item={candidate} admin={admin} people={people} save={saveCandidate} close={()=>edit(null)} remove={remove}/>}
    {inviting&&admin&&<ProfileEditor person={{...stem,role:'recruiter',user_id:'',designation:'Recruiter',full_name:''}} demo={!!preview} save={inviteRecruiter} close={()=>invite(false)}/>}
    {target&&admin&&<Confirm title={target.is_active?'Pause access?':'Activate access?'} text={target.full_name+(target.is_active?' will lose access to the recruiter dashboard. Their records will be preserved.':' will be able to access the recruiter dashboard.')+(preview?' This only changes the demo.':'')}
      action={target.is_active?'Pause access':'Activate'} destructive={target.is_active} close={()=>access(null)} proceed={()=>setActive(target)}/>}
    {resetting&&<Confirm title="Reset this demo?" text="This restores the original sample profiles, invitations and hotlist in this browser for both demo roles." action="Reset demo"
      close={()=>askReset(false)} proceed={async()=>{reset();navigate('overview');notify('Sample data restored.')}}/>}
  </div>
}
