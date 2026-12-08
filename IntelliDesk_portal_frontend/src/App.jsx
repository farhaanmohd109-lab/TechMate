import { useEffect, useRef, useState } from 'react';
import { Bot, ArrowUpRight, CalendarDays, Clock, FileText, Users, Bell, LayoutDashboard, Laptop, Search, ChevronRight } from 'lucide-react';
import IntelliDesk from './IntelliDesk';
import './Portal.css';

const links = [ [CalendarDays,'Leave requests','Manage time off'], [Clock,'Attendance','View working hours'], [FileText,'Documents','Policies and forms'], [Laptop,'IT support','Get technical help'] ];
function CompanyPortal({ onOpen }) {
  return <div className="employee-portal">
    <aside className="employee-nav"><div className="employee-brand">N<span> Northstar</span><small>EMPLOYEE WORKSPACE</small></div><div className="employee-nav-active"><LayoutDashboard size={18}/> Overview</div><div><Users size={18}/> People</div><div><CalendarDays size={18}/> Time & leave</div><div><FileText size={18}/> Resources</div><button onClick={onOpen}><Laptop size={18}/> IT help desk</button></aside>
    <main className="employee-main"><header className="employee-header"><span>Workspace / Overview</span><div><Search size={19}/><Bell size={19}/><span className="employee-avatar">JD</span></div></header><div className="employee-content"><p className="employee-kicker">YOUR WORKSPACE</p><h1>Good morning, Jordan.</h1><p>Here's what's happening across your workplace today.</p><section className="employee-banner"><div><small>EMPLOYEE EXPERIENCE</small><h2>Everything you need to do your best work.</h2><p>Find resources, manage requests and get support in one place.</p></div><div className="employee-banner-art" aria-hidden="true">✳</div></section><h2>Quick access</h2><div className="employee-grid">{links.map(([Icon,title,desc])=><div className="employee-card" key={title}><Icon size={23}/><h3>{title}</h3><p>{desc}</p>{title==='IT support' && <button onClick={onOpen}>Open assistant <ArrowUpRight size={14}/></button>}</div>)}</div><section className="employee-news"><h2>Company updates</h2>{['December workplace newsletter','Updated employee benefits guide','Upcoming security awareness session'].map(title=><div key={title}><span>{title}</span><ChevronRight size={17}/></div>)}</section><small>Demonstration portal · Sample employee data</small></div></main>
  </div>;
}
export default function App(){
 const [open,setOpen]=useState(false); const [mounted,setMounted]=useState(false); const [cycle,setCycle]=useState(0); const launcher=useRef(null); const overlay=useRef(null); const timer=useRef(null);
 const show=()=>{clearTimeout(timer.current);setMounted(true);setCycle(v=>v+1);setOpen(true);};
 const hide=()=>{setOpen(false);clearTimeout(timer.current);timer.current=setTimeout(()=>launcher.current?.focus(),850);};
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useEffect(()=>{if(!open)return; const t=setTimeout(()=>overlay.current?.querySelector('.portal-close-chat')?.focus(),850);const listener=e=>{if(e.key==='Escape')hide();};window.addEventListener('keydown',listener);return()=>{clearTimeout(t);window.removeEventListener('keydown',listener);};},[open]);
 return <div className="portal-shell"><div inert={open || undefined}><CompanyPortal onOpen={show}/><button ref={launcher} className="portal-launcher" onClick={show} aria-label="Open IntelliDesk"><Bot size={29}/><span>IT help</span></button></div><div className={`portal-veil ${open?'is-open':''}`} aria-hidden="true"/><section ref={overlay} className={`portal-chat-overlay ${open?'is-open':''}`} inert={!open || undefined} aria-hidden={!open} aria-label="IntelliDesk IT support" >{mounted&&<IntelliDesk onClose={hide} openCycle={cycle}/>}</section></div>;
}
