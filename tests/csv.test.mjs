import test from 'node:test';
import assert from 'node:assert/strict';
import {parseParticipantsCSV, exportCSV} from '../lib/csv.ts';
import {imageStatus, requestStatus, ageAt} from '../lib/domain.ts';
const header='id;nombre;fecha_nacimiento;seccion;email;tutor1;email_tutor1;tutor2;email_tutor2';
const dateRow=(date,id='FECHA01')=>[id,'Persona Ejemplo',date,'Equipo','persona@example.org','Tutor Ejemplo','tutor@example.org','',''];
const parseDate=(date)=>parseParticipantsCSV(exportCSV([header.split(';'),dateRow(date)]));
const freezeToday=(t,now='2026-12-02T12:00:00Z')=>t.mock.timers.enable({apis:['Date'],now:new Date(now)});

test('Reconoce fechas numéricas españolas y año primero sin exigir ceros',t=>{
 freezeToday(t);
 for(const date of ['1/2/2014','01/02/2014','1-2-2014','1.2.2014','2014/2/1','2014-2-1','2014.2.1',' 1 / 2 / 2014 ','1 - 2 - 2014','1 . 2 . 2014']){
  const result=parseDate(date);
  assert.deepEqual(result.errors,[],date);assert.equal(result.participants[0].birthDate,'2014-02-01',date);
 }
});

test('Reconoce meses españoles completos y abreviados',t=>{
 freezeToday(t);
 for(const date of ['15 junio 2014','15 de junio de 2014','15-jun-14','15 JUN. 2014','15/jun/2014']){
  const result=parseDate(date);
  assert.deepEqual(result.errors,[],date);assert.equal(result.participants[0].birthDate,'2014-06-15',date);
 }
 for(const date of ['1 septiembre 2014','1-sep-2014','1-setiembre-2014']){
  const result=parseDate(date);
  assert.deepEqual(result.errors,[],date);assert.equal(result.participants[0].birthDate,'2014-09-01',date);
 }
});

test('Los años abreviados tienen pivote fijo y se muestran con cuatro cifras',t=>{
 freezeToday(t);
 for(const [date,expected] of [['1/2/00','2000-02-01'],['1/2/14','2014-02-01'],['1/2/26','2026-02-01'],['1/2/30','1930-02-01'],['1/2/99','1999-02-01']]){
  const result=parseDate(date);
  assert.deepEqual(result.errors,[],date);assert.equal(result.participants[0].birthDate,expected,date);
 }
 const future=parseDate('1/2/29');
 assert.equal(future.participants.length,0);assert.ok(future.errors.some(error=>error.includes('fecha de nacimiento')));
});

test('Fechas con hora conservan el día escrito aunque incluyan zona horaria',t=>{
 freezeToday(t);
 for(const date of ['2014-02-01T00:00:00+02:00','2014-02-01T23:59:59-05:00','2014-02-01T00:00Z','2014-02-01T00:00:00.123Z','2014-02-01 09:30:45','1/2/2014 9:30','2014-02-01T00:00:00+0200']){
  const result=parseDate(date);
  assert.deepEqual(result.errors,[],date);assert.equal(result.participants[0].birthDate,'2014-02-01',date);
 }
});

test('Importa números de fecha Excel y descarta su fracción horaria',t=>{
 freezeToday(t);
 for(const date of ['25569','25569.75','25569,75','25569.999999','25569,0']){
  const result=parseDate(date);
  assert.deepEqual(result.errors,[],date);assert.equal(result.participants[0].birthDate,'1970-01-01',date);
 }
 const commaCSV=header.replaceAll(';',',')+'\nEXCEL01,Persona Ejemplo,"25569,75",Equipo,persona@example.org,,,,';
 const result=parseParticipantsCSV(commaCSV);
 assert.deepEqual(result.errors,[]);assert.equal(result.participants[0].birthDate,'1970-01-01');
});

test('Rechaza años sueltos, fechas imposibles, futuras y formatos de mes primero',t=>{
 freezeToday(t);
 for(const date of ['2014','14','0','-25569','Infinity','20140615','9999999999999999999999','29/2/2023','31/4/2014','13/14/2014','12/31/2014','3/12/2026','31/12/1899','2014-02-01 basura','1 constructor 2014','']){
  const result=parseDate(date);
  assert.equal(result.participants.length,0,date);assert.ok(result.errors.some(error=>error.includes('fecha de nacimiento')),date);
 }
 const leap=parseDate('29/2/2024');
 assert.deepEqual(leap.errors,[]);assert.equal(leap.participants[0].birthDate,'2024-02-29');
});

test('Rechaza horas imposibles en lugar de aceptar el prefijo de fecha',t=>{
 freezeToday(t);
 for(const date of ['2014-02-01T24:00','2014-02-01T99:99','2014-02-01T12:60','2014-02-01T12:30:60','2014-02-01T12:30:00+99:00','2014-02-01T12:30:00+02:99']){
  const result=parseDate(date);
  assert.equal(result.participants.length,0,date);assert.ok(result.errors.some(error=>error.includes('fecha de nacimiento')),date);
 }
});

test('Una fecha inválida no provoca errores derivados de tutor o adulto',t=>{
 freezeToday(t);
 for(const date of ['31/02/2014','31/02/1990','2014','']){
  const result=parseParticipantsCSV(exportCSV([header.split(';'),['INVALIDA','Persona Ejemplo',date,'','','','','','']]));
  assert.equal(result.participants.length,0);assert.equal(result.errors.length,1,date);
  assert.match(result.errors[0],/fecha de nacimiento/);assert.doesNotMatch(result.errors[0],/tutor|adulto|menor/);
 }
});

test('La fecha normalizada mantiene los requisitos de representación según edad',t=>{
 freezeToday(t);
 const minor=parseParticipantsCSV(header+'\nMENOR;Persona Menor;15-jun-14;Manada;persona@example.org;;;;');
 assert.ok(minor.errors.some(error=>error.includes('tutor1')));
 const adult=parseParticipantsCSV(header+'\nADULTO;Persona Adulta;25569;Equipo;;Tutor Ejemplo;tutor@example.org;;');
 assert.ok(adult.errors.some(error=>error.includes('adulto')));
});

test('La mayoría de edad y el límite de fecha futura siguen el día de Madrid',t=>{
 freezeToday(t,'2026-12-01T23:30:00Z');
 const birthday=parseParticipantsCSV(header+'\nCUMPLE;Persona Adulta;2/12/2008;Equipo;persona@example.org;;;;');
 assert.deepEqual(birthday.errors,[]);assert.equal(birthday.participants[0].birthDate,'2008-12-02');
 const newborn=parseDate('2/12/2026');
 assert.deepEqual(newborn.errors,[]);assert.equal(newborn.participants[0].birthDate,'2026-12-02');
 const tomorrow=parseDate('3/12/2026');
 assert.equal(tomorrow.participants.length,0);assert.ok(tomorrow.errors.some(error=>error.includes('fecha de nacimiento')));
});

test('Una importación admite varios formatos de fecha en el mismo CSV',t=>{
 freezeToday(t);
 const result=parseParticipantsCSV(exportCSV([header.split(';'),dateRow('1/2/2014','MIX01'),dateRow('15-jun-14','MIX02'),dateRow('25569.75','MIX03')]));
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.participants.map(person=>person.birthDate),['2014-02-01','2014-06-15','1970-01-01']);
});

test('La plantilla descargada vuelve a importarse sin modificar sus fechas',t=>{
 freezeToday(t);
 const template=exportCSV([header.split(';'),['SC001','Ana Ejemplo','15/6/2014','Manada','','Marta Ejemplo','marta@example.org','José Ejemplo','jose@example.org'],['AD001','Alex Ejemplo','10/4/1990','Equipo','alex@example.org','','','','']]);
 const result=parseParticipantsCSV(template);
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.participants.map(person=>[person.id,person.birthDate]),[['SC001','2014-06-15'],['AD001','1990-04-10']]);
});
test('CSV UTF-8 con BOM, delimitador Excel y fechas españolas',()=>{
 const r=parseParticipantsCSV('\uFEFF'+header+'\r\nSC01;Ana Núñez;15/06/2014;Manada;;Marta Núñez;marta@example.org;;');
 assert.deepEqual(r.errors,[]);assert.equal(r.participants[0].birthDate,'2014-06-15');assert.equal(r.participants[0].name,'Ana Núñez');
});
test('CSV con comas, comillas escapadas y salto dentro de una celda',()=>{
 const r=parseParticipantsCSV(header.replaceAll(';',',')+'\nAD01,"Alex, ""A""",1990-04-10,"Equipo\nGuías",alex@example.org,,,,');
 assert.deepEqual(r.errors,[]);assert.equal(r.participants[0].name,'Alex, "A"');
});
test('Rechaza duplicados, fechas imposibles, email inválido y menores sin representante',()=>{
 const r=parseParticipantsCSV(header+'\nSC01;Ana;2014-02-31;;;;;;\nSC01;Luis;1990-01-01;;no-es-email;;;;\nSC02;Elena;2014-06-15;;;;;;');
 assert.ok(r.errors.some(e=>e.includes('fecha de nacimiento')));assert.ok(r.errors.some(e=>e.includes('duplicado')));assert.ok(r.errors.some(e=>e.includes('correo inválido')));assert.ok(r.errors.some(e=>e.includes('tutor1')));
});
test('Rechaza datos extra, cargas grandes y comillas incompletas',()=>{
 assert.ok(parseParticipantsCSV(header+';salud\nAD01;Alex;1990-01-01;;a@b.es;;;;;dato').errors.length);
 assert.ok(parseParticipantsCSV('a'.repeat(1000001)).errors.length);
 assert.ok(parseParticipantsCSV(header+'\n"sin cerrar').errors.length);
});
test('Exportación protege fórmulas sin romper comillas ni acentos',()=>{
 const out=exportCSV([[' =HYPERLINK("x")','+12','@sum','Álex']]);assert.ok(out.startsWith('\uFEFF'));assert.ok(out.includes("' =HYPERLINK"));assert.ok(out.includes("'+12"));assert.ok(out.includes('Álex'));
});
test('Firmas y permisos requieren unanimidad por canal y revisión para menores',()=>{
 const sig=(images)=>({participation:true,images});const r={minor:true,slots:2,signatures:[],config:{imageUntil:'2099-12-31',channels:{web:'https://example.org',redes:'https://example.org/social'}}};
 assert.equal(requestStatus(r),'Pendiente');r.signatures=[sig({web:true})];assert.equal(requestStatus(r),'Firma parcial');
 r.signatures.push(sig({redes:true}));assert.equal(requestStatus(r),'Autorizada');assert.equal(imageStatus(r),'No autorizado');
 r.signatures[1].images.web=true;assert.equal(imageStatus(r,'web'),'Revisión de menor');r.imageReview={channels:{web:true},validUntil:'2099-01-01'};assert.equal(imageStatus(r,'web'),'Autorizado');
 r.signatures[0].revokedAt='2026-12-01';assert.equal(imageStatus(r,'web'),'Retirado');assert.equal(requestStatus(r),'Autorizada');
 r.signatures[0].participation=false;assert.equal(requestStatus(r),'No autorizada');
});
test('La revisión respeta canales, caducidad y oposición comunicada a la entidad',()=>{
 const r={minor:true,slots:1,config:{imageUntil:'2099-12-31',channels:{web:'https://example.org',redes:'social'}},signatures:[{participation:true,images:{web:true,redes:true}}],imageReview:{channels:{web:true,redes:false},validUntil:'2099-01-01'}};
 assert.equal(imageStatus(r,'redes'),'No autorizado');assert.equal(imageStatus(r,'familias'),'No solicitado');r.imageReview.validUntil='2020-01-01';assert.equal(imageStatus(r,'web'),'Revisión caducada');
 r.restrictions=[{scope:'activity',reason:'uncertainty'}];assert.equal(requestStatus(r),'Requiere revisión');r.restrictions[0].reason='opposition';assert.equal(requestStatus(r),'No autorizada');r.restrictions=[{scope:'images',reason:'opposition'}];assert.equal(imageStatus(r,'web'),'Retirado');assert.equal(requestStatus(r),'Autorizada');
});
test('Edad cambia exactamente en el cumpleaños',()=>{assert.equal(ageAt('2008-12-02','2026-12-01'),17);assert.equal(ageAt('2008-12-02','2026-12-02'),18);});
test('La vigencia también limita imágenes de adultos',()=>{const r={minor:false,slots:1,config:{imageUntil:'2020-12-31',channels:{web:'https://example.org'}},signatures:[{participation:true,images:{web:true}}]};assert.equal(imageStatus(r,'web'),'Caducado');r.config.imageUntil='2099-12-31';assert.equal(imageStatus(r,'web'),'Autorizado');});

