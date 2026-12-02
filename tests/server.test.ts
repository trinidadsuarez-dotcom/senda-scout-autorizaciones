import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {handleApi,canonical,madridIso,validBirthDate,validateParticipant} from '../lib/server';
import {EMPTY_CONFIG,requestStatus,imageStatus,type Config,type Participant,type RequestRecord} from '../lib/domain';

const KEY='test-only-256-bit-key-0123456789-abcdefghijk';
class Statement {
  constructor(private db:DatabaseSync,private sql:string,private values:any[]=[]){}
  bind(...values:any[]){return new Statement(this.db,this.sql,values);}
  async first(){return this.db.prepare(this.sql).get(...this.values)??null;}
  async all(){return {success:true,results:this.db.prepare(this.sql).all(...this.values),meta:{changes:0}};}
  async run(){const result=this.db.prepare(this.sql).run(...this.values);return {success:true,results:[],meta:{changes:Number(result.changes)}};}
  execute(){return this.sql.trimStart().startsWith('SELECT')?this.all():this.run();}
}
function fixture(){const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(`drizzle/${file}`,'utf8'));const db={prepare:(sql:string)=>new Statement(sqlite,sql),batch:async(statements:Statement[])=>{sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};const env={DB:db as unknown as D1Database,ADMIN_KEY:KEY};return {sqlite,env};}
async function api(env:any,action:string,body:any={},auth=true,origin='https://senda.test'){const response=await handleApi(new Request('https://senda.test/api',{method:'POST',headers:{'Content-Type':'application/json','Origin':origin,...(auth?{'Authorization':`Bearer ${KEY}`}:{})},body:JSON.stringify({action,...body})}),env);return {status:response.status,data:await response.json() as any};}
function after(days:number){return new Date(Date.now()+days*86400000).toISOString();}
const config:Config={...EMPTY_CONFIG,name:'Asociación de prueba',nif:'G00000000',address:'Domicilio de prueba',email:'privacidad@example.org',phone:'000000000',retention:'Criterio definido de prueba para la conservación.',providers:'Proveedor y contrato revisados para esta prueba.',transfers:'Información de prueba sobre transferencias.',imagePeriod:'Durante la actividad y el periodo informado.',imageUntil:after(90).slice(0,10),channels:{familias:'Canal privado de prueba',web:'https://example.org',redes:'',impreso:''},reviewed:true};
const child:Participant={id:'menor-1',name:'Menor Ejemplo',birthDate:'2015-03-10',section:'Manada',email:'',guardian1:'Representante Uno',email1:'uno@example.org',guardian2:'Representante Dos',email2:'dos@example.org'};
const adult:Participant={id:'adulto-1',name:'Persona Adulta',birthDate:'1990-02-20',section:'Equipo',email:'adulto@example.org',guardian1:'',email1:'',guardian2:'',email2:''};
const activity=()=>({title:'Salida de prueba',start:after(12),end:after(13),place:'Lugar de prueba',transport:'Transporte informado',overnight:false,description:'Programa de prueba',risks:'Riesgos y medidas de prueba',contact:'Responsable de prueba 000000000',cost:'Sin coste',deadline:after(10),regionalCheck:true});
function sig(name:string,participation=true,images={familias:true,web:true,redes:false,impreso:false}){return {name,relationship:'Representante legal',authority:true,participation,images,accepted:true,drawing:''};}

const sharedChild={name:'Menor Compartido',birthDate:'2015-03-10',section:'Manada',guardian1:'Tutor Declarado',email1:'tutor@example.org'};
async function sharedFixture(){const result=fixture();await api(result.env,'saveConfig',{config});const created=await api(result.env,'createActivity',{activity:activity()});const enabled=await api(result.env,'setActivitySharing',{activityId:created.data.activity.id,enabled:true});assert.equal(enabled.status,200);return {...result,activityId:created.data.activity.id,token:enabled.data.link.split('/').pop()};}
const join=(env:any,token:string,participant:any=sharedChild,submissionId=crypto.randomUUID())=>api(env,'activityJoin',{token,participant,submissionId},false);

test('El uso online se congela con los tres destinos, rechaza decisiones mixtas y permite denegar',async()=>{
 const {env,sqlite,token}=await sharedFixture();
 await api(env,'saveConfig',{config:{...config,channels:{...config.channels,redes:'https://instagram.com/example'}}});
 const started=await join(env,token),privateToken=started.data.link.split('/').pop();
 const record=(await api(env,'requestGet',{token:privateToken},false)).data.request;
 assert.equal(record.config.imageConsentMode,'online');assert.match(record.legalText,/Una única elección/);assert.match(record.legalText,/https:\/\/instagram.com\/example/);
 const mixed=await api(env,'sign',{token:privateToken,signature:sig(sharedChild.guardian1,true,{familias:true,web:false,redes:false,impreso:false})},false);
 assert.equal(mixed.status,400);assert.match(mixed.data.error,/una sola decisión/);
 assert.equal((await api(env,'requestGet',{token:privateToken},false)).data.request.signatures.length,0);
 const denied=await api(env,'sign',{token:privateToken,signature:sig(sharedChild.guardian1,true,{familias:false,web:false,redes:false,impreso:false})},false);
 assert.equal(denied.status,200);assert.equal(requestStatus(denied.data.request),'Autorizada');assert.equal(imageStatus(denied.data.request),'No autorizado');
 const second=await join(env,token,{...sharedChild,name:'Otro Menor Online',section:'Castores'}),secondToken=second.data.link.split('/').pop();
 const signed=await api(env,'sign',{token:secondToken,signature:sig(sharedChild.guardian1,true,{familias:true,web:true,redes:true,impreso:false})},false);
 assert.equal(signed.status,200);assert.equal(signed.data.request.participant.section,'Castores');assert.equal(imageStatus(signed.data.request),'Revisión de menor');
 sqlite.close();
});

test('Un expediente anterior mantiene su texto, consentimiento mixto y huella tras la actualización',async()=>{
 const {env,sqlite,token}=await sharedFixture();const started=await join(env,token),privateToken=started.data.link.split('/').pop();
 const r=(await api(env,'requestGet',{token:privateToken},false)).data.request;
 // Simulate the frozen record produced before online grouping, before signing.
 sqlite.prepare("UPDATE requests SET data=json_remove(json_set(data,'$.legalVersion','AND-2026-12-02.2','$.legalText','Documento anterior: decisiones independientes'), '$.config.imageConsentMode') WHERE id=?").run(r.id);
 const signed=await api(env,'sign',{token:privateToken,signature:sig(sharedChild.guardian1,true,{familias:true,web:false,redes:false,impreso:false})},false);
 assert.equal(signed.status,200);const original=signed.data.request;
 await api(env,'saveConfig',{config:{...config,name:'Nombre modificado'}});
 const current=(await api(env,'requestGet',{token:privateToken},false)).data.request;
 assert.equal(current.config.imageConsentMode,undefined);assert.equal(current.legalText,original.legalText);assert.deepEqual(current.signatures,original.signatures);
 assert.equal(current.signatures[0].images.familias,true);assert.equal(current.signatures[0].images.web,false);
 sqlite.close();
});

test('enlace común solo expone actividad y privacidad, con activación administrativa',async()=>{
 const {env,sqlite}=fixture();const a=(await api(env,'createActivity',{activity:activity()})).data.activity;
 assert.equal((await api(env,'setActivitySharing',{activityId:a.id,enabled:true},false)).status,401);
 assert.equal((await api(env,'setActivitySharing',{activityId:a.id,enabled:true})).status,400);
 await api(env,'saveConfig',{config});const enabled=await api(env,'setActivitySharing',{activityId:a.id,enabled:true}),token=enabled.data.link.split('/').pop();
 const publicForm=await api(env,'activityGet',{token},false);assert.equal(publicForm.status,200);assert.equal(publicForm.data.activity.title,a.title);assert.equal(publicForm.data.config.name,config.name);
 assert.deepEqual(Object.keys(publicForm.data).sort(),['activity','config','ok']);assert.equal(publicForm.data.activity.sharedNonce,undefined);assert.equal(publicForm.data.activity.sharedLink,undefined);
 const data=(await api(env,'adminLoad')).data;assert.equal(data.participants.length,0);assert.equal(data.requests.length,0);assert.equal(data.activities[0].sharedLink,enabled.data.link);assert.equal(data.activities[0].sharedNonce,undefined);
 assert.equal((await api(env,'requestGet',{token},false)).status,404);assert.equal((await api(env,'activityGet',{token:token.slice(0,-1)+(token.endsWith('A')?'B':'A')},false)).status,404);sqlite.close();
});

test('familia sin CSV inicia expediente privado de una firma y firma con facultades',async()=>{
 const {env,sqlite,token}=await sharedFixture();const submitted=await join(env,token);assert.equal(submitted.status,200);assert.deepEqual(Object.keys(submitted.data).sort(),['link','ok']);
 const privateToken=submitted.data.link.split('/').pop(),form=(await api(env,'requestGet',{token:privateToken},false)).data.request as RequestRecord;
 assert.equal(form.slots,1);assert.equal(form.minor,true);assert.equal(form.participant.guardian1,sharedChild.guardian1);assert.equal(form.participant.guardian2,'');assert.equal(form.activity.sharedNonce,undefined);
 assert.equal((await api(env,'activityGet',{token:privateToken},false)).status,404);
 assert.equal((await api(env,'sign',{token:privateToken,signature:{...sig(sharedChild.guardian1),authority:false}},false)).status,400);
 const signed=await api(env,'sign',{token:privateToken,signature:sig(sharedChild.guardian1)},false);assert.equal(signed.status,200);assert.equal(requestStatus(signed.data.request),'Autorizada');assert.equal(imageStatus(signed.data.request,'familias'),'Revisión de menor');
 const admin=(await api(env,'adminLoad')).data;assert.equal(admin.participants.length,1);assert.equal(admin.requests.length,1);assert.equal(admin.requests[0].source,'shared');assert.equal(admin.requests[0].signatures.length,1);sqlite.close();
});

test('el enlace compartido admite adultos con firma propia, sin representación ajena',async()=>{
 const {env,sqlite,token}=await sharedFixture();assert.equal((await join(env,token,{name:'Adulto Compartido',birthDate:'1990-04-10',guardian1:'Tutor',email1:'tutor@example.org'})).status,400);
 const started=await join(env,token,{name:'Adulto Compartido',birthDate:'1990-04-10',email:'adulto@example.org',guardian1:'No conservar',email1:'no@example.org',guardian2:'No conservar tampoco',email2:'otro@example.org'});assert.equal(started.status,200);
 const privateToken=started.data.link.split('/').pop(),form=(await api(env,'requestGet',{token:privateToken},false)).data.request;assert.equal(form.minor,false);assert.equal(form.slots,1);assert.equal(form.participant.guardian1,'');assert.equal(form.participant.email1,'');
 assert.equal((await api(env,'sign',{token:privateToken,signature:{...sig('Adulto Compartido'),relationship:'Interesado',authority:false}},false)).status,200);sqlite.close();
});

test('reintentos propios son idempotentes y no recuperan enlaces por nombre o correo',async()=>{
 const {env,sqlite,token}=await sharedFixture(),submissionId=crypto.randomUUID();const first=await join(env,token,sharedChild,submissionId),retry=await join(env,token,sharedChild,submissionId);assert.equal(first.status,200);assert.equal(retry.status,200);assert.equal(retry.data.link,first.data.link);
 const changed=await join(env,token,{...sharedChild,guardian1:'Otra Persona'},submissionId);assert.equal(changed.status,409);assert.equal(changed.data.link,undefined);
 const otherAttempt=await join(env,token,{...sharedChild,guardian1:'Otra Persona',email1:'otra@example.org'});assert.equal(otherAttempt.status,409);assert.deepEqual(Object.keys(otherAttempt.data).sort(),['error','ok']);assert.ok(!JSON.stringify(otherAttempt.data).includes('tutor@example.org'));
 const admin=(await api(env,'adminLoad')).data;assert.equal(admin.participants.length,1);assert.equal(admin.requests.length,1);sqlite.close();
});

test('coincidencia única de censo vincula expediente pero no divulga ni cambia contactos previos',async()=>{
 const {env,sqlite,token}=await sharedFixture();await api(env,'importParticipants',{participants:[child]});const declared={...sharedChild,name:'MENOR EJEMPLO',birthDate:child.birthDate};const started=await join(env,token,declared);assert.equal(started.status,200);
 const publicForm=(await api(env,'requestGet',{token:started.data.link.split('/').pop()},false)).data.request;assert.equal(publicForm.participantId,child.id);assert.equal(publicForm.participant.guardian1,declared.guardian1);assert.equal(publicForm.participant.guardian2,'');assert.ok(!JSON.stringify(publicForm).includes(child.email1));assert.ok(!JSON.stringify(publicForm).includes(child.email2));
 const admin=(await api(env,'adminLoad')).data;assert.equal(admin.participants.length,1);assert.deepEqual(admin.participants[0],child);assert.equal(admin.requests[0].slots,1);sqlite.close();
});

test('coincidencias de censo ambiguas y solicitudes individuales previas requieren revisión sin filtrar',async()=>{
 const {env,sqlite,token,activityId}=await sharedFixture();await api(env,'importParticipants',{participants:[child,{...child,id:'duplicado'}]});const ambiguous=await join(env,token,{...sharedChild,name:child.name,birthDate:child.birthDate});assert.equal(ambiguous.status,409);assert.equal((await api(env,'adminLoad')).data.requests.length,0);
 await api(env,'deleteParticipant',{id:'duplicado'});await api(env,'issueRequests',{activityId,participantIds:[child.id]});const duplicate=await join(env,token,{...sharedChild,name:child.name,birthDate:child.birthDate});assert.equal(duplicate.status,409);assert.equal(duplicate.data.link,undefined);assert.ok(!JSON.stringify(duplicate.data).includes(child.guardian1));sqlite.close();
});

test('desactivar impide nuevos registros y reactivar rota el enlace sin invalidar justificantes privados',async()=>{
 const {env,sqlite,token,activityId}=await sharedFixture();const started=await join(env,token),privateToken=started.data.link.split('/').pop();const closed=await api(env,'setActivitySharing',{activityId,enabled:false});assert.equal(closed.status,200);assert.equal(closed.data.activity.sharedLink,undefined);
 assert.equal((await api(env,'activityGet',{token},false)).status,404);assert.equal((await join(env,token)).status,404);assert.equal((await api(env,'requestGet',{token:privateToken},false)).status,200);
 const reopened=await api(env,'setActivitySharing',{activityId,enabled:true}),newToken=reopened.data.link.split('/').pop();assert.notEqual(newToken,token);assert.equal((await api(env,'activityGet',{token},false)).status,404);assert.equal((await api(env,'activityGet',{token:newToken},false)).status,200);sqlite.close();
});

test('plazo, configuración y datos inválidos bloquean registro sin crear personas',async()=>{
 const {env,sqlite,token,activityId}=await sharedFixture();assert.equal((await join(env,token,{...sharedChild,birthDate:'2014-02-31'})).status,400);assert.equal((await join(env,token,{...sharedChild,guardian1:''})).status,400);assert.equal((await api(env,'activityJoin',{token,submissionId:'guess',participant:sharedChild},false)).status,400);assert.equal((await api(env,'adminLoad')).data.participants.length,0);
 await api(env,'saveConfig',{config:{...config,reviewed:false}});assert.equal((await join(env,token)).status,409);await api(env,'saveConfig',{config});
 sqlite.prepare("UPDATE activities SET data=json_set(data,'$.deadline',?) WHERE id=?").run(after(-1),activityId);assert.equal((await api(env,'activityGet',{token},false)).status,410);assert.equal((await join(env,token)).status,410);assert.equal((await api(env,'adminLoad')).data.requests.length,0);sqlite.close();
});

test('envíos concurrentes del mismo intento o persona no duplican censo ni expedientes',async()=>{
 const {env,sqlite,token}=await sharedFixture(),submissionId=crypto.randomUUID();const same=await Promise.all([join(env,token,sharedChild,submissionId),join(env,token,sharedChild,submissionId)]);assert.deepEqual(same.map(x=>x.status),[200,200]);assert.equal(same[0].data.link,same[1].data.link);
 const sibling={...sharedChild,name:'Otra Persona Menor'};const different=await Promise.all([join(env,token,sibling),join(env,token,sibling)]);assert.deepEqual(different.map(x=>x.status).sort(),[200,409]);const admin=(await api(env,'adminLoad')).data;assert.equal(admin.participants.length,2);assert.equal(admin.requests.length,2);sqlite.close();
});

test('fechas válidas y conversión explícita Europe/Madrid',()=>{assert.equal(madridIso('2027-01-10T10:00','Inicio'),'2027-01-10T09:00:00.000Z');assert.equal(madridIso('2027-07-10T10:00','Inicio'),'2027-07-10T08:00:00.000Z');assert.throws(()=>madridIso('2027-03-28T02:30','Inicio'));assert.throws(()=>validBirthDate('2025-02-30'));});

test('contrato CSV: ID con puntos, máximo 60 y parejas representante/correo',()=>{assert.equal(validateParticipant({...adult,id:'scout.001'}).id,'scout.001');assert.throws(()=>validateParticipant({...adult,id:'a'.repeat(61)}));assert.throws(()=>validateParticipant({...adult,guardian1:'Representante Uno'}));assert.throws(()=>validateParticipant({...adult,email1:'uno@example.org'}));});

test('autorización servidor, configuración obligatoria y validación atómica del censo',async()=>{const {env,sqlite}=fixture();assert.equal((await api(env,'adminLoad',{},false)).status,401);assert.equal((await api(env,'adminLoad',{},true,'https://evil.test')).status,403);assert.equal((await api(env,'importParticipants',{participants:[child]})).status,400);assert.equal((await api(env,'saveConfig',{config})).status,200);assert.equal((await api(env,'importParticipants',{participants:[child,{...adult,birthDate:'2025-02-30'}]})).status,400);assert.equal((await api(env,'adminLoad')).data.participants.length,0);assert.equal((await api(env,'importParticipants',{participants:[child,adult]})).data.imported,2);assert.equal((await api(env,'importParticipants',{participants:[child,adult]})).data.skipped,2);assert.equal((await api(env,'importParticipants',{participants:[child,child]})).status,400);sqlite.close();});

test('firma parcial/total, denegación independiente, texto congelado, hash, retirada y revisión',async()=>{const {env,sqlite}=fixture();await api(env,'saveConfig',{config});await api(env,'importParticipants',{participants:[child,adult]});const a=(await api(env,'createActivity',{activity:activity()})).data.activity;const issued=await api(env,'issueRequests',{activityId:a.id,participantIds:[child.id,adult.id]});assert.equal(issued.status,200);assert.equal(issued.data.requests.length,2);const minor=issued.data.requests.find((r:RequestRecord)=>r.minor),grown=issued.data.requests.find((r:RequestRecord)=>!r.minor);assert.equal(minor.slots,2);assert.equal(grown.slots,1);const token0=minor.links[0].split('/').pop(),token1=minor.links[1].split('/').pop(),adultToken=grown.links[0].split('/').pop();
  assert.equal((await api(env,'requestGet',{token:token0.replace('.0.','.1.')},false)).status,404);assert.equal((await api(env,'requestGet',{token:token0},false)).data.request.links,undefined);assert.equal((await api(env,'sign',{token:token0,signature:sig('Intruso Ejemplo')},false)).status,400);assert.equal((await api(env,'sign',{token:token0,signature:{...sig(child.guardian1),accepted:false}},false)).status,400);assert.equal((await api(env,'sign',{token:token0,signature:{...sig(child.guardian1),images:{familias:true,web:false,redes:true,impreso:false}}},false)).status,400);
  const first=await api(env,'sign',{token:token0,signature:sig(child.guardian1)},false);assert.equal(first.status,200);assert.equal(requestStatus(first.data.request),'Firma parcial');assert.equal((await api(env,'sign',{token:token0,signature:sig(child.guardian1)},false)).status,409);const second=await api(env,'sign',{token:token1,signature:sig(child.guardian2)},false);assert.equal(requestStatus(second.data.request),'Autorizada');assert.equal(imageStatus(second.data.request,'familias'),'Revisión de menor');
  const r=(await api(env,'adminRequest',{requestId:minor.id})).data.request as RequestRecord,s=r.signatures[0];const evidence={algorithm:'Senda-SHA256-v1',requestId:r.id,legalVersion:r.legalVersion,legalText:r.legalText,participant:r.participant,activity:r.activity,config:r.config,minor:r.minor,slots:r.slots,signature:{...s,hash:undefined}};assert.equal(createHash('sha256').update(canonical(evidence)).digest('hex'),s.hash);
  await api(env,'saveConfig',{config:{...config,name:'Nombre posterior'}});const same=(await api(env,'issueRequests',{activityId:a.id,participantIds:[child.id]})).data.requests[0];assert.equal(same.id,r.id);assert.equal(same.config.name,config.name);assert.equal(same.legalText,r.legalText);
  const reviewed=await api(env,'reviewImages',{requestId:r.id,basis:'maturity',reviewer:'Revisor de prueba',reference:'Consentimiento propio del menor con madurez comprobado y archivado; referencia PRUEBA-001.',channels:{familias:true,web:false,redes:false,impreso:false},validUntil:after(50).slice(0,10)});assert.equal(reviewed.status,200);assert.equal(imageStatus(reviewed.data.request,'familias'),'Autorizado');assert.equal(imageStatus(reviewed.data.request,'web'),'No autorizado');assert.equal((await api(env,'reviewImages',{requestId:r.id})).status,409);
  const withdrawn=await api(env,'revoke',{token:token0},false);assert.equal(withdrawn.status,200);assert.equal(imageStatus(withdrawn.data.request,'familias'),'Retirado');assert.equal(requestStatus(withdrawn.data.request),'Autorizada');assert.equal(withdrawn.data.request.signatures[0].hash,s.hash);assert.equal((await api(env,'revoke',{token:token0},false)).data.request.signatures[0].revokedAt,withdrawn.data.request.signatures[0].revokedAt);
  const adultResult=await api(env,'sign',{token:adultToken,signature:sig(adult.name,false)},false);assert.equal(requestStatus(adultResult.data.request),'No autorizada');assert.equal(adultResult.data.request.signatures.length,1);
  const restriction=await api(env,'restrictRequest',{requestId:r.id,scope:'activity',reason:'uncertainty',reference:'Discrepancia de representación comunicada en prueba.',reviewer:'Revisor de prueba'});assert.equal(restriction.status,200);assert.equal(restriction.data.request.restrictions.length,1);const secondRestriction=await api(env,'restrictRequest',{requestId:r.id,scope:'images',reason:'opposition',reference:'El menor ha comunicado oposición a la publicación.',reviewer:'Revisor de prueba'});assert.equal(secondRestriction.data.request.restrictions.length,2);assert.equal(secondRestriction.data.request.signatures.length,2);assert.equal((await api(env,'deleteParticipant',{id:child.id})).status,400);assert.equal((await api(env,'deleteRequest',{requestId:r.id})).status,200);assert.equal((await api(env,'requestGet',{token:token0},false)).status,404);assert.equal((await api(env,'deleteParticipant',{id:child.id})).status,200);sqlite.close();});

test('deadline, disabled channels and input limits fail safely',async()=>{const {env,sqlite}=fixture();await api(env,'saveConfig',{config});await api(env,'importParticipants',{participants:[adult]});const a=(await api(env,'createActivity',{activity:{...activity(),deadline:after(-1)}})).data.activity;assert.equal((await api(env,'issueRequests',{activityId:a.id,participantIds:[adult.id]})).status,400);assert.equal((await api(env,'createActivity',{activity:{...activity(),regionalCheck:false}})).status,400);const response=await handleApi(new Request('https://senda.test/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'info',huge:'x'.repeat(1024*1024)})}),env);assert.equal(response.status,413);sqlite.close();});

test('solicitud vencida, mayoría sobrevenida y doble envío concurrente',async()=>{const {env,sqlite}=fixture();await api(env,'saveConfig',{config});await api(env,'importParticipants',{participants:[child,adult]});const a=(await api(env,'createActivity',{activity:activity()})).data.activity;const issued=(await api(env,'issueRequests',{activityId:a.id,participantIds:[child.id,adult.id]})).data.requests;const r=issued.find((x:RequestRecord)=>x.minor),grown=issued.find((x:RequestRecord)=>!x.minor);const token=r.links[0].split('/').pop(),adultToken=grown.links[0].split('/').pop();
  sqlite.prepare("UPDATE requests SET data=json_set(data,'$.activity.deadline',?) WHERE id=?").run(after(-1),r.id);assert.equal((await api(env,'sign',{token,signature:sig(child.guardian1)},false)).status,410);
  sqlite.prepare("UPDATE requests SET data=json_set(data,'$.activity.deadline',?,'$.participant.birthDate','1990-01-01') WHERE id=?").run(after(10),r.id);const over18=await api(env,'sign',{token,signature:sig(child.guardian1)},false);assert.equal(over18.status,400);assert.match(over18.data.error,/mayor de edad/);
  const parallel=await Promise.all([api(env,'sign',{token:adultToken,signature:sig(adult.name)},false),api(env,'sign',{token:adultToken,signature:sig(adult.name)},false)]);assert.deepEqual(parallel.map(x=>x.status).sort(),[200,409]);assert.equal((await api(env,'requestGet',{token:adultToken},false)).data.request.signatures.length,1);sqlite.close();});

test('enlace individual no revela notas internas ni identidad, contacto o trazo del otro representante',async()=>{const {env,sqlite}=fixture();await api(env,'saveConfig',{config});await api(env,'importParticipants',{participants:[child]});const a=(await api(env,'createActivity',{activity:activity()})).data.activity,r=(await api(env,'issueRequests',{activityId:a.id,participantIds:[child.id]})).data.requests[0],token0=r.links[0].split('/').pop(),token1=r.links[1].split('/').pop();
  const privateReviewer='Revisor Confidencial',privateNote='Anotación interna confidencial sobre representación: prueba 123456.';
  await api(env,'restrictRequest',{requestId:r.id,scope:'activity',reason:'uncertainty',reference:privateNote,reviewer:privateReviewer});
  const drawing='data:image/png;base64,iVBORw0KGgoAAAA=';
  const first=(await api(env,'sign',{token:token0,signature:{...sig(child.guardian1),drawing}},false)).data.request;assert.equal(first.participant.guardian2,'');assert.equal(first.participant.email2,'');assert.equal(first.signatures[0].drawing,drawing);assert.equal(first.restrictions[0].reference,'');assert.equal(first.restrictions[0].reviewer,'');
  const second=(await api(env,'sign',{token:token1,signature:sig(child.guardian2)},false)).data.request;assert.equal(second.participant.guardian1,'');assert.equal(second.participant.email1,'');assert.equal(second.participant.guardian2,child.guardian2);const hidden=second.signatures.find((s:any)=>s.slot===0);assert.equal(hidden.name,'Otro representante');assert.equal(hidden.drawing,'');assert.equal(hidden.hash,'');assert.equal(hidden.relationship,'');assert.equal(hidden.images.familias,true);
  const reviewNote='Referencia privada al documento del menor maduro número ABCDEF-98765.';
  assert.equal((await api(env,'reviewImages',{requestId:r.id,basis:'maturity',reviewer:privateReviewer,reference:reviewNote,channels:{familias:true,web:false,redes:false,impreso:false},validUntil:after(30).slice(0,10)})).status,200);
  for(const action of ['requestGet','revoke']){const result=await api(env,action,{token:token1},false);assert.equal(result.status,200);const wire=JSON.stringify(result.data);for(const forbidden of [privateReviewer,privateNote,reviewNote,child.guardian1,child.email1,drawing])assert.equal(wire.includes(forbidden),false,`${action} leaked ${forbidden}`);assert.equal(result.data.request.imageReview.reference,'');assert.equal(result.data.request.imageReview.reviewer,'');assert.equal(result.data.request.imageReview.channels.familias,true);}
  const administrative=(await api(env,'adminRequest',{requestId:r.id})).data.request;assert.equal(administrative.imageReview.reference,reviewNote);assert.equal(administrative.restrictions[0].reference,privateNote);assert.equal(administrative.signatures[0].drawing,drawing);sqlite.close();});

test('vigencia de imágenes validada al guardar, emitir y revisar',async()=>{const {env,sqlite}=fixture();assert.equal((await api(env,'saveConfig',{config:{...config,imageUntil:'2027-02-30'}})).status,400);assert.equal((await api(env,'saveConfig',{config:{...config,imageUntil:after(-1).slice(0,10)}})).status,400);await api(env,'saveConfig',{config});await api(env,'importParticipants',{participants:[child]});const a=(await api(env,'createActivity',{activity:activity()})).data.activity,r=(await api(env,'issueRequests',{activityId:a.id,participantIds:[child.id]})).data.requests[0];for(let slot=0;slot<2;slot++)await api(env,'sign',{token:r.links[slot].split('/').pop(),signature:sig(slot===0?child.guardian1:child.guardian2)},false);
  const overlong=await api(env,'reviewImages',{requestId:r.id,basis:'maturity',reviewer:'Revisor de prueba',reference:'Referencia de prueba al consentimiento propio del menor con madurez.',channels:{familias:true,web:false,redes:false,impreso:false},validUntil:after(100).slice(0,10)});assert.equal(overlong.status,400);assert.match(overlong.data.error,/no puede superar/);
  sqlite.prepare("UPDATE settings SET data=json_set(data,'$.imageUntil',?) WHERE id='config'").run(after(-1).slice(0,10));assert.equal((await api(env,'issueRequests',{activityId:a.id,participantIds:[child.id]})).status,400);sqlite.close();});

test('el contacto postal nuevo no altera datos ni textos de solicitudes anteriores',async()=>{
 const {env,sqlite}=fixture();
 const postal='Secretaría General de Scouts de Andalucía, C/ Alfonso de Castro n.º 39, bajo local derecho, 11003 Cádiz';
 await api(env,'saveConfig',{config});await api(env,'importParticipants',{participants:[adult]});
 const firstActivity=(await api(env,'createActivity',{activity:activity()})).data.activity;
 const old=(await api(env,'issueRequests',{activityId:firstActivity.id,participantIds:[adult.id]})).data.requests[0];
 const previousText=old.legalText,oldToken=old.links[0].split('/').pop();
 const updated=await api(env,'saveConfig',{config:{...config,privacyContact:postal}});assert.equal(updated.status,200);assert.equal(updated.data.config.privacyContact,postal);
 const retained=(await api(env,'requestGet',{token:oldToken},false)).data.request;
 assert.equal(retained.legalText,previousText);assert.equal(retained.config.privacyContact||'','');assert.equal(retained.config.address,config.address);
 const nextActivity=(await api(env,'createActivity',{activity:activity()})).data.activity;
 const next=(await api(env,'issueRequests',{activityId:nextActivity.id,participantIds:[adult.id]})).data.requests[0];
 assert.equal(next.config.privacyContact,postal);assert.ok(next.legalText.includes('Contacto para ejercer derechos y retirar el consentimiento: '+postal));assert.equal(next.config.address,config.address);
 sqlite.close();
});
