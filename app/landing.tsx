'use client';
import {useEffect,useState,useRef,type ReactNode} from 'react';
import {UsersRound,UserRound,Play,Pause,X,Menu,Mail,Phone,Copy,Check,Globe,AtSign,Plus,Minus,ChevronDown,ChevronRight,ChevronLeft,BriefcaseBusiness,Handshake,ScanSearch,Layers3,RotateCcw,LayoutDashboard,Mouse,Crown} from 'lucide-react';
import {type Profile,roster,safeLink,grade,fullRole} from '@/lib/data';
import {moreDetails} from '@/lib/service';
import {Avatar,Dialog,Brand,SearchInput} from './common';

const sections=[['home','Home'],['about','About'],['team','Our Team'],['expertise','Expertise'],['contact','Contact']];
const work=[
  {label:'IT recruitment',icon:BriefcaseBusiness,description:'We start with the work a new hire will do. We ask about the technical stack, the team and what success will look like before we look for candidates.'},
  {label:'Talent acquisition',icon:ScanSearch,description:'We talk to technology professionals about the projects they have owned, the tools they know and the roles they want next. We use that context to put forward candidates who fit the opening.'},
  {label:'Vendor partnerships',icon:Handshake,description:'We work with US vendor partners to confirm requirements, coordinate submissions and keep interview feedback moving between candidates and clients.'},
  {label:'Team collaboration',icon:Layers3,description:'Our recruiters compare notes on open roles and review potential matches together. When a role changes, the team can share the update with everyone involved.'}
];
function Eyebrow({children}:{children:ReactNode}){return <div className="eyebrow"><i/>{children}</div>}
function Links({person:p}:{person:Profile}){
  const [done,setDone]=useState(false);
  const [error,setError]=useState(false);
  const profiles=[{url:safeLink(p.linkedin_url),label:'LinkedIn',icon:Globe},{url:safeLink(p.instagram_url),label:'Instagram',icon:AtSign}];
  return <div className="links">
    {p.official_email&&<div className="mail"><a href={'mailto:'+p.official_email}><Mail size={18}/>{p.official_email}</a>
    <button className="icon" aria-label={done?'Copied':'Copy email address'} onClick={async()=>{
      try{await navigator.clipboard.writeText(p.official_email);setDone(true);setTimeout(()=>setDone(false),2000)}catch{setError(true)}
    }}>{done?<Check size={16}/>:<Copy size={16}/>}</button></div>}
    {error&&<span>Copy the email address above.</span>}
    {p.phone&&<a href={'tel:'+p.phone.replace(/[^\d+]/g,'')}><Phone size={18}/>{p.phone}</a>}
    {profiles.some(s=>s.url)&&<div className="networks">{profiles.map(s=>s.url&&<a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer"><s.icon size={17}/>{s.label}</a>)}</div>}
  </div>
}
function Biography({person,close,demo}:{person:Profile;close:()=>void;demo:boolean}){
  const [p,set]=useState(person);
  const [loading,wait]=useState(!demo);
  const [retry,repeat]=useState(0);
  const [error,fail]=useState(false);
  useEffect(()=>{
    if(demo)return;
    let ignore=false;
    wait(true);fail(false);
    moreDetails(person).then(result=>{if(!ignore)set(result)}).catch(()=>{if(!ignore)fail(true)}).finally(()=>{if(!ignore)wait(false)});
    return ()=>{ignore=true};
  },[person,demo,retry]);
  return <Dialog label={p.full_name+' profile'} close={close} kind="bio">
    <div className="bio-head"><Avatar person={p}/><h2>{p.full_name}{p.nickname&&<em> ({p.nickname})</em>}</h2>
    <span className="caption">{fullRole(p)}</span></div>
    {loading&&<p role="status">Loading profile…</p>}
    {error&&<button className="link" onClick={()=>repeat(retry+1)}>Retry loading profile details</button>}
    {p.about_me&&<p>{p.about_me}</p>}
    {p.skills&&<div><h3>Skills &amp; expertise</h3><p>{p.skills}</p></div>}
    {p.achievements&&<div><h3>Achievements</h3><p>{p.achievements}</p></div>}
    <Links person={p}/>
    {!p.official_email&&!p.phone&&<a className="btn gold" href="#contact" onClick={close}><Mail size={18}/>Contact the team</a>}
  </Dialog>
}
function Story({close,count,pause}:{close:()=>void;count:number;pause:boolean}) {
  const slides=[
    ['One team.','Varun leads a team of '+count+' people working in US technology recruitment.','knight'],
    ['One vision.','We listen to what hiring teams need and what candidates want from their next role.','move'],
    ['One goal.','Introduce the right person to the right team.','knight']
  ];
  const [pos,seek]=useState(0), [playing,play]=useState(!pause);
  const duration=6500;
  const length=slides.length*duration;
  const index=Math.min(slides.length-1,Math.floor(pos/duration));
  const [title,details,art]=slides[index];
  useEffect(()=>{
    if(!playing)return;
    const start=performance.now()-pos;
    const timer=setInterval(()=>{
      const elapsed=performance.now()-start;
      seek(Math.min(length,elapsed));
      if(elapsed>=length)play(false)
    },70);
    return ()=>clearInterval(timer);
  },[playing,index]);
  function skip(n:number){play(false);seek(Math.max(0,Math.min(length,n*duration)))}
  return <Dialog label="Our story" close={close} kind="story">
    <div className="frame" key={index}>
      <div className={'still '+art} style={{animationPlayState:playing?'running':'paused'}}/>
      <div className="still-text"><Eyebrow>Our story</Eyebrow><h2>{title}</h2><p>{details}</p>
      {index===slides.length-1&&<a href="#team" className="btn gold" onClick={close}><UsersRound size={17}/>Meet the Team</a>}</div>
    </div>
    <div className="controls">
      <button className="icon" title="Previous scene" disabled={!index} onClick={()=>skip(index-1)}><ChevronLeft size={20}/></button>
      <button className="icon" title={playing?'Pause':pos===length?'Play again':'Play'} onClick={()=>{if(pos===length)seek(0);play(!playing)}}>{playing?<Pause/>:pos===length?<RotateCcw/>:<Play/>}</button>
      <button className="icon" title="Next scene" disabled={index===slides.length-1} onClick={()=>skip(index+1)}><ChevronRight size={20}/></button>
      <input aria-label="Story position" type="range" value={pos} min={0} max={length} onChange={e=>{seek(Number(e.target.value));play(false)}}/>
      <span>0:{String(Math.floor(pos/1000)).padStart(2,'0')} / 0:19</span>
    </div>
  </Dialog>
}
function Particles({paused}:{paused:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!,ctx=canvas?.getContext('2d');
    if(!ctx||paused)return;
    let w=0,h=0,id=0,t=0;
    const dots=Array.from({length:75},()=>({x:.18+Math.random()*.82,y:Math.random(),size:.4+Math.random()*.95,v:Math.random()*8+2,seed:Math.random()*6}));
    function resize(){
      w=canvas.clientWidth;h=canvas.clientHeight;
      const ratio=Math.min(devicePixelRatio,1.6);
      canvas.width=w*ratio;canvas.height=h*ratio;ctx!.setTransform(ratio,0,0,ratio,0,0);
    }
    const loop=(now:number)=>{
      id=requestAnimationFrame(loop);
      if(now-t<32||canvas.getBoundingClientRect().bottom<0)return;
      t=now;ctx.clearRect(0,0,w,h);
      ctx.fillStyle='#ffdb87';ctx.shadowColor='#efb858';ctx.shadowBlur=5;
      for(const d of dots){
        const x=d.x*w+Math.sin(now/4600+d.seed)*16;
        const y=(d.y*h-(now/1000)*d.v)%(h+4);
        ctx.globalAlpha=(.46+.37*Math.sin(now/1700+d.seed*10))*Math.min(1,Math.max(.14,d.x*2-.46));
        ctx.beginPath();ctx.arc(x,y<0?y+h+4:y,d.size,0,Math.PI*2);ctx.fill();
      }
    };
    resize();window.addEventListener('resize',resize);id=requestAnimationFrame(loop);
    return ()=>{cancelAnimationFrame(id);ctx.clearRect(0,0,w,h);window.removeEventListener('resize',resize)}
  },[paused]);
  return <canvas className="particles" ref={ref} aria-hidden="true"/>
}
function Team({people,select}:{people:Profile[];select:(p:Profile)=>void}){
  const [filter,choose]=useState('All'), [query,search]=useState('');
  const roles=['All','Team Leader','Senior Recruiter','Recruiter'];
  const filtered=people.filter(p=>(filter==='All'||filter===grade(p)) && [p.full_name,p.nickname,p.designation,p.skills].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <section id="team" className="band team"><div className="wrap reveal">
    <Eyebrow>The cast</Eyebrow><h2>Meet the <em>team.</em></h2>
    <div className="team-tools"><div className="tabs">{roles.map(role=><button key={role} aria-pressed={role===filter}
      onClick={()=>choose(role)}>{role==='All'?'All ('+people.length+')':role==='Team Leader'?role:role+'s'}</button>)}</div>
      <SearchInput placeholder="Search the team" value={query} change={search}/>
    </div>
    {filtered.length?<div className="directory">{filtered.map(p=><button key={p.user_id} className={'person '+(p.role==='admin'?'lead':'')} onClick={()=>select(p)} aria-label={'View '+p.full_name+' profile'}>
      {p.role==='admin'&&<Crown size={17} className="crown"/>}<Avatar person={p}/>
      <b>{p.full_name}</b>{p.nickname&&<em>{p.nickname}</em>}<span className="position">{fullRole(p)}</span><span className="see">View profile</span>
    </button>)}</div>:<div className="none"><p>No team members match that search.</p><button className="link" onClick={()=>{choose('All');search('')}}>Clear filters</button></div>}
  </div></section>
}
export function Landing({people,logged,openAccount,demo}:{people:Profile[];logged:boolean;openAccount:()=>void;demo:boolean}){
  const [section,setSection]=useState('home'),[fixed,scrolled]=useState(false);
  const [expanded,toggle]=useState(false),[movie,showMovie]=useState(false),[paused,setPause]=useState(false);
  const [index,setIndex]=useState<number|null>(0);
  const [person,select]=useState<Profile|null>(null);
  const leader=people.find(p=>p.role==='admin')||roster[0];
  useEffect(()=>{
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const preferred=()=>{try{setPause(reduced.matches||localStorage.getItem('gc-pause')==='yes')}catch{setPause(reduced.matches)}};
    preferred();reduced.addEventListener('change',preferred);
    const onScroll=()=>{
      scrolled(scrollY>20);
      const last=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-4;
      const active=sections.filter(([id])=>(document.getElementById(id)?.getBoundingClientRect().top??Infinity)<innerHeight*.36).pop();
      setSection(last?'contact':active?.[0]||'home');
    };
    const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')toggle(false)};
    onScroll();window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('keydown',esc);
    const reveal=new IntersectionObserver(entries=>entries.forEach(({isIntersecting,target})=>{
      if(isIntersecting){target.classList.add('seen');reveal.unobserve(target)}
    }),{rootMargin:'0px 0px -5% 0px'});
    document.querySelectorAll('.reveal').forEach(el=>reveal.observe(el));
    return ()=>{reduced.removeEventListener('change',preferred);window.removeEventListener('keydown',esc);window.removeEventListener('scroll',onScroll);reveal.disconnect()};
  },[]);
  const stats=[[people.length,'Team members'],[people.filter(p=>grade(p)==='Senior Recruiter').length,'Senior recruiters'],[people.filter(p=>grade(p)==='Recruiter').length,'Recruiters']];
  return <div className={'landing'+(paused?' paused':'')}>
    <header className={'topbar '+(fixed||expanded?'solid':'')}>
      <div className="topline">
        <a href="#home" className="home-link" aria-label="Game Changers home" onClick={()=>toggle(false)}><Brand/></a>
        <nav id="mainnav" className={expanded?'open':''} aria-label="Main navigation">
          {sections.map(([id,name])=><a key={id} href={'#'+id} onClick={()=>toggle(false)} aria-current={section===id?'location':undefined}>{name}</a>)}
        </nav>
        <div className="top-actions">
          <button className="login-action" onClick={()=>{toggle(false);openAccount()}}>{logged?<LayoutDashboard/>:<UserRound/>}{logged?(demo?'Demo dashboard':'Dashboard'):'Recruiter Login'}</button>
          <button aria-label={expanded?'Close menu':'Open menu'} aria-controls="mainnav" aria-expanded={expanded} className="icon mobile-menu" onClick={()=>toggle(!expanded)}>{expanded?<X/>:<Menu/>}</button>
        </div>
      </div>
    </header>
    {expanded&&<button className="nav-veil" aria-label="Dismiss navigation" onClick={()=>toggle(false)}/>}
    <main>
      <section id="home" className="hero">
        <div className="hero-bg"><img src="/knight.webp" alt="" fetchPriority="high"/></div>
        <Particles paused={paused||movie}/>
        <div className="hero-copy wrap">
          <Eyebrow>One team. One vision. One goal.</Eyebrow>
          <h1><span>Game</span> <em>Changers</em></h1>
          <p>Connecting exceptional technology talent with clients and vendor partners across the United States.</p>
          <div className="hero-actions">
            <a className="btn gold" href="#team"><UsersRound size={19}/>Meet the Team</a>
            <button className="play-story" onClick={()=>showMovie(true)}><span className="play-symbol"><Play size={16} fill="currentColor"/></span>Our Story</button>
          </div>
        </div>
        <div className="footline wrap">
          <a className="scroll-prompt" href="#about"><span className="mouse"><Mouse size={22}/></span>Scroll to explore<ChevronDown size={14}/></a>
          <button aria-label={paused?'Play animations':'Pause animations'} title={paused?'Play animations':'Pause animations'} className="motion" onClick={()=>{
            setPause(!paused);try{localStorage.setItem('gc-pause',paused?'no':'yes')}catch{}}}>{paused?<Play size={15} fill="currentColor"/>:<Pause size={15} fill="currentColor"/>}</button>
        </div>
      </section>
      <section id="about" className="band about"><div className="wrap reveal">
        <div className="about-body">
          <div className="about-art"><img src="/move.webp" loading="lazy" alt="A hand lifting a gold pawn on a chessboard"/></div>
          <div className="about-text"><Eyebrow>About us</Eyebrow><h2>The people behind <em>the move.</em></h2>
            <p>What does a hiring team need from its next engineer? What would make a candidate ready to move? Our work starts with both conversations.</p>
            <p>{leader.full_name} leads our recruitment team. We work with US clients and vendor partners to find technology professionals whose skills and goals fit each role.</p>
            <button className="play-story" onClick={()=>showMovie(true)}><span className="play-symbol"><Play size={15} fill="currentColor"/></span>Watch our story</button>
          </div>
        </div>
        <div className="facts">{stats.map(([num,label])=><div key={label}><b>{num}</b><span>{label}</span></div>)}</div>
      </div></section>
      <Team people={people} select={select}/>
      <section className="band expertise" id="expertise"><div className="wrap reveal">
        <div><Eyebrow>Our expertise</Eyebrow><h2>How we <em>work.</em></h2><a href="#contact" className="btn border"><Mail size={17}/>Get in touch</a></div>
        <div className="skills-list">{work.map((s,i)=><div key={s.label}>
          <h3><button onClick={()=>setIndex(i===index?null:i)} aria-expanded={i===index}><s.icon size={24}/>{s.label}{index===i?<Minus size={19}/>:<Plus size={19}/>}</button></h3>
          <div className={'description '+(index===i?'selected':'')} aria-hidden={i!==index}><div><p>{s.description}</p></div></div></div>)}</div>
      </div></section>
      <section id="contact" className="band contact"><div className="wrap reveal">
        <div><Eyebrow>Contact us</Eyebrow><h2>Let’s <em>connect.</em></h2><p>Have a hiring need or a partnership in mind? Talk to our team leader about your next step.</p></div>
        <div className="leader"><button onClick={()=>select(leader)}><Avatar person={leader}/><span>{leader.full_name}{leader.nickname&&<em> ({leader.nickname})</em>}<small>Team Leader</small></span></button>
          <Links person={leader.official_email||leader.phone?leader:roster[0]}/></div>
      </div></section>
    </main>
    <footer><div className="wrap"><a href="#home" aria-label="Back to home"><Brand/></a><span>© 2026 Game Changers</span><button onClick={openAccount}>{logged?'Dashboard':'Recruiter Login'}</button></div></footer>
    {person&&<Biography demo={demo} person={person} close={()=>select(null)}/>}
    {movie&&<Story count={people.length} pause={paused} close={()=>showMovie(false)}/>}
  </div>
}
