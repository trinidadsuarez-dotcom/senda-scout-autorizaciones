'use client';
import {useEffect,useRef} from 'react';
import type {FormProblem} from '@/lib/family-form';
import './form-feedback.css';

function focusField(id:string){
 const element=document.getElementById(id);
 const control=element?.matches('input,select,textarea')?element:element?.querySelector<HTMLElement>('input,select,textarea');
 element?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
 (control as HTMLElement|undefined)?.focus({preventScroll:true});
}

export default function FormFeedback({id,problems,error}:{id:string;problems:FormProblem[];error:string}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(problems.length||error){ref.current?.scrollIntoView({behavior:'auto',block:'center'});ref.current?.focus({preventScroll:true});}},[problems,error]);
 if(!problems.length&&!error)return null;
 return <div id={id} ref={ref} tabIndex={-1} role="alert" className="form-error form-feedback">
  <strong>{problems.length?'Revisa estos datos para continuar':'No hemos podido completar este paso'}</strong>
  {problems.length>0&&<ul>{problems.map(p=><li key={p.field||p.message}>{p.field?<button type="button" className="feedback-field-link" onClick={()=>focusField(p.field)}>{p.message}</button>:p.message}</li>)}</ul>}
  {error&&<p>{error}</p>}
 </div>;
}
