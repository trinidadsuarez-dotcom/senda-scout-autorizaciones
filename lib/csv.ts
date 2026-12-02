import type { Participant } from './domain';
export const CSV_HEADERS = ['id','nombre','fecha_nacimiento','seccion','email','tutor1','email_tutor1','tutor2','email_tutor2'];
function parseRows(input:string):string[][] {
  const text=input.replace(/^\uFEFF/,'');
  const first=text.split(/\r?\n/,1)[0];
  const sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',';
  const rows:string[][]=[];let row:string[]=[],cell='',quoted=false,closed=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=ch;continue;}
    if(ch==='"'){if(cell.length||closed)throw new Error('Comillas inesperadas en el CSV.');quoted=true;}
    else if(ch===sep){row.push(cell.trim());cell='';closed=false;}
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell='';closed=false;}
    else {if(closed&&!/\s/.test(ch))throw new Error('Texto después de una celda entrecomillada.');cell+=ch;}
  }
  if(quoted)throw new Error('Hay comillas sin cerrar en el CSV.');
  row.push(cell.trim());if(row.some(Boolean))rows.push(row);return rows;
}
const MONTHS:Record<string,number>={ene:1,enero:1,feb:2,febrero:2,mar:3,marzo:3,abr:4,abril:4,may:5,mayo:5,jun:6,junio:6,jul:7,julio:7,ago:8,agosto:8,sep:9,sept:9,set:9,septiembre:9,setiembre:9,oct:10,octubre:10,nov:11,noviembre:11,dic:12,diciembre:12};
export function normalizedDate(input:string):string {
  let value=input.trim().replace(/^'/,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  // Birth dates are calendar days: an exported time/offset must not shift the day.
  const timestamp=value.match(/^(.*?)[t\s]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,]\d{1,9})?)?(?:\s*(z|[+-]\d{2}:?\d{2}))?$/);
  if(timestamp){
    if(Number(timestamp[2])>23||Number(timestamp[3])>59||Number(timestamp[4]||0)>59)return '';
    const zone=timestamp[5];
    if(zone&&zone!=='z'){
      const offset=zone.slice(1).replace(':',''),hours=Number(offset.slice(0,2)),minutes=Number(offset.slice(2));
      if(hours>14||minutes>59||(hours===14&&minutes!==0))return '';
    }
    value=timestamp[1].trim();
  }
  // Modern Excel serials (1900 system). Short numbers could be incomplete years.
  if(/^\d{5}(?:[.,]\d+)?$/.test(value)){
    const days=Math.floor(Number(value.replace(',','.')));
    return new Date(Date.UTC(1899,11,30)+days*86400000).toISOString().slice(0,10);
  }
  let year:number,month:number,day:number;
  const iso=value.match(/^(\d{4})\s*([/.-])\s*(\d{1,2})\s*\2\s*(\d{1,2})$/);
  const local=value.match(/^(\d{1,2})\s*([/.-])\s*(\d{1,2})\s*\2\s*(\d{4}|\d{2})$/);
  if(iso){year=Number(iso[1]);month=Number(iso[3]);day=Number(iso[4]);}
  else if(local){day=Number(local[1]);month=Number(local[3]);year=Number(local[4]);if(local[4].length===2)year+=year<30?2000:1900;}
  else {
    const words=value.replace(/[./-]/g,' ').replace(/\bde\b/g,' ').trim().replace(/\s+/g,' ');
    const named=words.match(/^(\d{1,2}) ([a-z]+) (\d{4}|\d{2})$/);
    if(!named||!Object.hasOwn(MONTHS,named[2]))return '';
    day=Number(named[1]);month=MONTHS[named[2]];year=Number(named[3]);if(named[3].length===2)year+=year<30?2000:1900;
  }
  if(year<1900||month<1||month>12||day<1||day>31)return '';
  const date=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  return new Date(`${date}T12:00:00Z`).toISOString().slice(0,10)===date?date:'';
}
export function parseParticipantsCSV(input:string):{participants:Participant[];errors:string[]} {
  const errors:string[]=[];const participants:Participant[]=[];
  if(input.includes('\uFFFD'))return {participants,errors:['El archivo contiene caracteres dañados. Guárdalo como CSV UTF-8.']};
  if(new TextEncoder().encode(input).length>1000000)return {participants,errors:['El archivo supera 1 MB. Divídelo en lotes de hasta 500 personas.']};
  let rows:string[][];try{rows=parseRows(input);}catch(e){return {participants,errors:[(e as Error).message]};}
  if(rows.length<2)return {participants,errors:['El CSV debe tener cabeceras y al menos una persona.']};
  if(rows.length>501)return {participants,errors:['Máximo 500 personas por importación.']};
  const headers=rows[0].map(h=>h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,'_'));
  if(new Set(headers).size!==headers.length)errors.push('Hay cabeceras repetidas.');
  for(const key of ['id','nombre','fecha_nacimiento'])if(!headers.includes(key))errors.push(`Falta la columna ${key}.`);
  const allowed=new Set([...CSV_HEADERS,'apellidos']);
  const unknown=headers.filter(h=>!allowed.has(h));if(unknown.length)errors.push(`Columnas no admitidas: ${unknown.join(', ')}. Usa la plantilla; no incluyas salud ni DNI.`);
  if(errors.length)return {participants,errors};
  const ids=new Set<string>();const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  rows.slice(1).forEach((row,index)=>{
    const start=errors.length, line=index+2;const get=(key:string)=>row[headers.indexOf(key)]||'';
    const p:Participant={id:get('id'),name:[get('nombre'),get('apellidos')].filter(Boolean).join(' '),birthDate:normalizedDate(get('fecha_nacimiento')),section:get('seccion'),email:get('email'),guardian1:get('tutor1'),email1:get('email_tutor1'),guardian2:get('tutor2'),email2:get('email_tutor2')};
    const err=(s:string)=>errors.push(`Fila ${line}: ${s}`);
    if(row.length!==headers.length)err('número de celdas distinto de las cabeceras.');
    if(!/^[a-zA-Z0-9._-]{1,60}$/.test(p.id))err('ID obligatorio, hasta 60 letras, números, punto, guion o guion bajo.');
    if(ids.has(p.id))err(`ID duplicado ${p.id}.`);ids.add(p.id);
    if(p.name.length<2||p.name.length>160)err('nombre completo obligatorio (2–160 caracteres).');
    const dt=new Date(p.birthDate+'T12:00:00Z');
    const validDate=/^\d{4}-\d{2}-\d{2}$/.test(p.birthDate)&&Number.isFinite(dt.valueOf())&&dt.toISOString().slice(0,10)===p.birthDate&&p.birthDate<=today&&p.birthDate>='1900-01-01';
    if(!validDate)err(`fecha de nacimiento no reconocida o imposible: «${get('fecha_nacimiento').slice(0,60)||'vacía'}». Comprueba que sea una fecha real, entre 1900 y hoy. Por ejemplo: 5/6/2014, 5-6-2014 o 2014-06-05.`);
    if(validDate){
      const age=Number(today.slice(0,4))-Number(p.birthDate.slice(0,4))-(today.slice(5)<p.birthDate.slice(5)?1:0);
      if(age<18&&(!p.guardian1||!p.email1))err('un menor necesita tutor1 y email_tutor1.');
      if(age>=18&&!p.email)err('un adulto necesita su email.');
    }
    if(!!p.guardian2!==!!p.email2)err('tutor2 y email_tutor2 deben completarse juntos.');
    if(!!p.guardian1!==!!p.email1)err('tutor1 y email_tutor1 deben completarse juntos.');
    for(const key of ['email','email1','email2'] as const)if(p[key]&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p[key]))err(`correo inválido (${key}).`);
    if(Object.values(p).some(v=>v.length>200))err('hay campos excesivamente largos.');
    if(errors.length===start)participants.push(p);
  });return {participants,errors};
}
export function exportCSV(rows:string[][]):string {return '\uFEFF'+rows.map(row=>row.map(raw=>{let v=String(raw??'');if(/^[\s]*[=+@\-\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';}).join(';')).join('\r\n');}
