export type Profile = {
  user_id: string; full_name: string; nickname: string; role: string; designation: string;
  is_active: boolean; official_email: string; phone: string; linkedin_url: string;
  instagram_url: string; avatar_url: string; about_me: string; skills: string;
  achievements: string; pending?: boolean;
};
export const stem = {nickname:'',official_email:'',phone:'',linkedin_url:'',instagram_url:'',
  avatar_url:'',about_me:'',skills:'',achievements:'',is_active:true};
const original = [
  ['Varun','Peter'], ['Wajid','Tom'],['Sumanth','Jordan'],['Arun','Ryan'],['Shirisha','Nora'],['Pooja','Rosy'],['Narayana','Chris'],
  ['Sainath','Charles'],['Sandeep','Adam'],['Asrar','Mark'],['Ramya','Jessica'],['Sai Ganesh','Leo'],['Hanathi','Laura'],['Harshitha','Anne'],['Chandu','Matt']
];
export const roster:Profile[] = original.map(([full_name,nickname],index)=>({
  ...stem, user_id:'cast-'+index, full_name,nickname,role:index===0?'admin':'recruiter',
  designation:index===0?'Team Leader':index<7?'Senior Recruiter':'Recruiter',
  ...(index===0?{official_email:'peter@originteksolutions.com',phone:'+91 89770 60063',
   linkedin_url:'https://linkedin.com/in/petervarun007',instagram_url:'https://instagram.com/peter.varun007'}:{})
}));
export function grade(p:Profile) {
  return p.role==='admin'?'Team Leader':/senior|\bsr\b/i.test(p.designation)?'Senior Recruiter':'Recruiter';
}
export const canonical=(s?:string)=>s?.trim().toLowerCase() || '';
export function publicDirectory(rows: Partial<Profile>[]):Profile[] {
  // Keep the supplied cast until its corresponding public records become available.
  const merged=roster.map(p=>({...p}));
  const occupied=new Set<number>();
  for(const row of rows) {
    if(!row.full_name?.trim()) continue;
    const first=canonical(row.full_name), nick=canonical(row.nickname);
    const match=(p:Profile)=>canonical(p.full_name)===first;
    let i=merged.findIndex((p,n)=>!occupied.has(n)&&p.user_id===row.user_id);
    if(i<0) i=merged.findIndex((p,n)=>!occupied.has(n)&&match(p)&&nick===canonical(p.nickname));
    if(i<0) i=merged.findIndex((p,n)=>!occupied.has(n)&&match(p));
    if(i<0 && nick) i=merged.findIndex((p,n)=>!occupied.has(n)&&nick===canonical(p.nickname));
    if(i<0 && row.role==='admin' && !occupied.has(0) && (nick==='peter'||first==='varun'))i=0;
    // The public name and alias may be edited independently. A fallback
    // contact belongs only to the named team leader.
    if(i===0 && first!=='varun' && nick!=='peter')i=-1;
    if(i<0) i=merged.length;
    const base=merged[i] || {...stem,user_id:'public-'+i,role:'recruiter',designation:'Recruiter',full_name:row.full_name};
    const p={...base};
    for(const key of Object.keys(base) as (keyof Profile)[]){
      if(key==='is_active'||key==='pending')continue;
      const value=row[key];
      if(typeof value==='string' && value.trim()) p[key]=value.trim();
    }
    p.is_active=row.is_active!==false && !row.pending;
    merged[i]=p;
    occupied.add(i);
  }
  return merged.filter(p=>p.is_active&&!p.pending);
}
export const stages = ['Available','Submitted','Interview','Placed','On hold'] as const;
export type Stage = typeof stages[number];
export type Candidate={id:string; name:string; title:string; email:string; phone:string; location:string;
  skills:string; stage:Stage; availability:string; notes:string; owner:string; updated:number};
export function blankCandidate(owner:string):Candidate {
  return {id:'',name:'',title:'',email:'',phone:'',location:'',skills:'',stage:'Available',availability:'Immediate',notes:'',owner,updated:0}
}
export type Snapshot={people:Profile[]; list:Candidate[]};
export function example():Snapshot {
  const people=roster.map((p,i)=>({...p,official_email:p.nickname.toLowerCase()+'@example.com',
  phone:'',linkedin_url:'',instagram_url:'',about_me:i===0?'I lead the Game Changers recruitment team and work with our US clients and vendor partners.':''}));
  const entries:[string,string,string,string,Stage,number][]=[
    ['Nina Shah','Data Engineer','Dallas, TX','Python, Spark, AWS','Available',8],
    ['James Miller','Full Stack Developer','Austin, TX','React, TypeScript, Node.js','Interview',1],
    ['Leah Chen','ML Engineer','Seattle, WA','PyTorch, Python, GCP','Submitted',4],
    ['Arjun Patel','Cloud Architect','Jersey City, NJ','Azure, Kubernetes','Available',8],
    ['Maria Reyes','Product Analyst','Chicago, IL','SQL, Tableau','Placed',9],
    ['Owen Liu','DevOps Engineer','Boston, MA','Terraform, CI/CD','Submitted',8],
    ['Kiran Rao','Java Developer','Denver, CO','Java, Spring Boot','Available',2],
    ['Sophia James','QA Engineer','Atlanta, GA','Playwright, Postman','On hold',5],
    ['Theo Singh','Solutions Engineer','Raleigh, NC','AWS, Linux','Interview',8],
    ['Elena Ortiz','UX Designer','Miami, FL','Figma, UX research','Available',12]
  ];
  const list=entries.map(([name,title,location,skills,stage,owner],i)=>({
    ...blankCandidate(people[owner].user_id),name,title,location,skills,stage,id:'demo-'+i,
    availability:i%3?'2 weeks':'Immediate', email:name.toLowerCase().replace(' ','.')+'@example.com',
    updated:Date.now()-(i+1)*3600000
  }));
  return {people,list};
}
export function safeLink(s:string) {
  try{const u=new URL(s);return u.protocol==='https:' && !u.username && !u.password?u.href:''}catch{return ''}
}
export const fullRole=(p:Profile)=>p.role==='admin'?'Team Leader':p.designation||'Recruiter';
export function errorText(e:unknown){
  const s=e instanceof Error?e.message:'Something went wrong. Please try again.';
  if(/failed to fetch|load failed|networkerror|timed out|timeout|network request failed/i.test(s))return 'Could not reach the service. Check your connection and try again.';
  if(/invalid login credentials|invalid_credentials/i.test(s))return 'The email or password is incorrect. Please try again.';
  return s;
}
export const labelFor=(people:Profile[],id:string)=>people.find(p=>p.user_id===id)?.full_name || 'Team member';
export const canRead=(person:Profile,c:Candidate)=>person.is_active && (person.role==='admin'||c.owner===person.user_id);
export function candidateCSV(list:Candidate[],people:Profile[]) {
  const safeCell=(v:string)=>'"'+(/^\s*[=+@-]/.test(v)?"'":"")+v.replaceAll('"','""')+'"';
  return [['Name','Job title','Location','Email','Phone','Skills','Stage','Availability','Recruiter','Notes','Last updated'],
    ...list.map(c=>[c.name,c.title,c.location,c.email,c.phone,c.skills,c.stage,c.availability,labelFor(people,c.owner),c.notes,new Date(c.updated).toISOString()])]
    .map(row=>row.map(safeCell).join(',')).join('\r\n');
}
