'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Search,X,Eye,EyeOff,UserRound} from 'lucide-react';
import {type Profile,safeLink} from '@/lib/data';

export function Brand(){
  return <span className="brand"><svg viewBox="0 0 66 56" fill="currentColor" aria-hidden="true">
    <path d="M40 5v11h-1.2c-2-7.6-7.9-11.4-15.4-11.4C13.4 4.6 8 12.5 8 22s6 17.7 15.7 17.7c4.3 0 7.9-1.3 10.3-3.5V26c0-3.1-1.2-4.1-5.9-4.3v-1.2h17v1.2c-3.8.3-5 1.4-5 4.3v10.6c-4.4 2.9-10.2 5.1-16.8 5.1C10.7 41.7 1 34 1 22.2S10.6 2.6 23.3 2.6C29.7 2.6 35 4.8 37 6l2-1z"/>
    <path d="M63 16v11h-1.3c-1.6-7.3-7.6-12-15.1-12-10.9 0-16.9 8.1-16.9 18.5 0 10.5 6.1 18.7 16.8 18.7 7.9 0 13.1-4.6 16.3-12.1h1.5l-2.2 10.3c-3.6 1.5-8.9 3.9-16 3.9C32 54.3 22.5 46 22.5 33.7S32 13 46.2 13c7.7 0 12 2.6 14.1 4l1.6-1z"/>
    <path d="m51 0 1.6 4.4L57 6l-4.4 1.6L51 12l-1.6-4.4L45 6l4.4-1.6z"/>
  </svg><span>Game<br/>Changers</span></span>
}
export function Dialog({children,close,label,kind='',locked=false}:{children:ReactNode;close:()=>void;label:string;kind?:string;locked?:boolean}){
  const node=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=node.current!;
    d.showModal();
    return ()=>{d.close()};
  },[]);
  return <dialog ref={node} aria-label={label} className={'dialog '+kind}
    onCancel={e=>{e.preventDefault();if(!locked)close()}}
    onClick={e=>{if(e.target===node.current&&!locked)close()}}>
    <div className="dialog-in"><button type="button" disabled={locked} aria-label="Close" className="icon close" onClick={close}><X size={20}/></button>
    {children}</div>
  </dialog>
}
export function Avatar({person}:{person:Profile}) {
  const [broken,setBroken]=useState('');
  const url=safeLink(person.avatar_url);
  return <span className={'avatar '+(person.role==='admin'?'golden':'')} aria-hidden="true">
    {url && broken!==url?<img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setBroken(url)}/>:person.full_name?.trim().slice(0,1).toUpperCase()||<UserRound/>}
  </span>
}
export function SearchInput({value,change,placeholder}:{value:string;change:(v:string)=>void;placeholder:string}) {
  return <div className="search"><Search size={17}/><input type="search" aria-label={placeholder} value={value}
    onChange={e=>change(e.target.value)} placeholder={placeholder}/></div>
}
export function Password({label,name,fresh=false}:{label:string;name:string;fresh?:boolean}){
  const [show,set]=useState(false);
  return <label className="field">{label}<span className="password">
    <input type={show?'text':'password'} name={name} required autoComplete={fresh?'new-password':'current-password'}
      placeholder={fresh?'At least 8 characters':'Your password'} minLength={fresh?8:1} maxLength={256}/>
    <button type="button" aria-label={(show?'Hide ':'Show ')+label.toLowerCase()} className="icon" onClick={()=>set(!show)}>
      {show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
}
export function ErrorBox({text}:{text:string}){return text?<p role="alert" className="error">{text}</p>:null}

