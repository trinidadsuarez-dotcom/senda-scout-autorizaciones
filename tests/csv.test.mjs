import test from 'node:test';
import assert from 'node:assert/strict';
import {parseParticipantsCSV, exportCSV} from '../lib/csv.ts';
import {imageStatus, requestStatus, ageAt} from '../lib/domain.ts';
const header='id;nombre;fecha_nacimiento;seccion;email;tutor1;email_tutor1;tutor2;email_tutor2';
test('CSV UTF-8 con BOM, delimitador Excel y fechas españolas',()=>{
 const r=parseParticipantsCSV('\uFEFF'+header+'\r\nSC01;Ana Núñez;15/06/2014;Manada;;Marta Núñez;marta@example.org;;');
 assert.deepEqual(r.errors,[]);assert.equal(r.participants[0].birthDate,'2014-06-15');assert.equal(r.participants[0].name,'Ana Núñez');
});
test('CSV con comas, comillas escapadas y salto dentro de una celda',()=>{
 const r=parseParticipantsCSV(header.replaceAll(';',',')+'\nAD01,"Alex, ""A""",1990-04-10,"Equipo\nGuías",alex@example.org,,,,');
 assert.deepEqual(r.errors,[]);assert.equal(r.participants[0].name,'Alex, "A"');
});
test('Rechaza duplicados, fechas imposibles, email inválido y menores sin representante',()=>{
 const r=parseParticipantsCSV(header+'\nSC01;Ana;2014-02-31;;;;;;\nSC01;Luis;1990-01-01;;no-es-email;;;;');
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

