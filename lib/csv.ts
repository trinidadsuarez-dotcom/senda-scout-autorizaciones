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
function normalizedDate(s:string){const m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:s;}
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
  const ids=new Set<string>();const today=new Date().toISOString().slice(0,10);
  rows.slice(1).forEach((row,index)=>{
    const start=errors.length, line=index+2;const get=(key:string)=>row[headers.indexOf(key)]||'';
    const p:Participant={id:get('id'),name:[get('nombre'),get('apellidos')].filter(Boolean).join(' '),birthDate:normalizedDate(get('fecha_nacimiento')),section:get('seccion'),email:get('email'),guardian1:get('tutor1'),email1:get('email_tutor1'),guardian2:get('tutor2'),email2:get('email_tutor2')};
    const err=(s:string)=>errors.push(`Fila ${line}: ${s}`);
    if(row.length!==headers.length)err('número de celdas distinto de las cabeceras.');
    if(!/^[a-zA-Z0-9._-]{1,60}$/.test(p.id))err('ID obligatorio, hasta 60 letras, números, punto, guion o guion bajo.');
    if(ids.has(p.id))err(`ID duplicado ${p.id}.`);ids.add(p.id);
    if(p.name.length<2||p.name.length>160)err('nombre completo obligatorio (2–160 caracteres).');
    const dt=new Date(p.birthDate+'T12:00:00Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(p.birthDate)||!Number.isFinite(dt.valueOf())||dt.toISOString().slice(0,10)!==p.birthDate||p.birthDate>today||p.birthDate<'1900-01-01')err('fecha de nacimiento inválida. Usa AAAA-MM-DD o DD/MM/AAAA.');
    const age=Number(today.slice(0,4))-Number(p.birthDate.slice(0,4))-(today.slice(5)<p.birthDate.slice(5)?1:0);
    if(age<18&&(!p.guardian1||!p.email1))err('un menor necesita tutor1 y email_tutor1.');
    if(age>=18&&!p.email)err('un adulto necesita su email.');
    if(!!p.guardian2!==!!p.email2)err('tutor2 y email_tutor2 deben completarse juntos.');
    if(!!p.guardian1!==!!p.email1)err('tutor1 y email_tutor1 deben completarse juntos.');
    for(const key of ['email','email1','email2'] as const)if(p[key]&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p[key]))err(`correo inválido (${key}).`);
    if(Object.values(p).some(v=>v.length>200))err('hay campos excesivamente largos.');
    if(errors.length===start)participants.push(p);
  });return {participants,errors};
}
export function exportCSV(rows:string[][]):string {return '\uFEFF'+rows.map(row=>row.map(raw=>{let v=String(raw??'');if(/^[\s]*[=+@\-\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';}).join(';')).join('\r\n');}
