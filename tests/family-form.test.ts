import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSignatureForm,validateJoinForm,isConfirmedSignature,formErrorMessage} from '../lib/family-form';

const form={name:'Ana Pérez',expected:'Ana Pérez',minor:true,relationship:'Madre con patria potestad',authority:true,participation:true,images:{familias:false,web:false,redes:false,impreso:false},channels:{familias:'Grupo privado',web:'https://example.org',redes:'',impreso:''},channelLabels:{familias:'Grupo privado',web:'Web pública',redes:'Redes',impreso:'Impreso'},accepted:true,expired:false};
test('La negativa expresa a actividad e imágenes no impide firmar',()=>{
 assert.deepEqual(validateSignatureForm({...form,participation:false}),[]);
});
test('La falta de decisiones devuelve campos concretos sin consentimientos implícitos',()=>{
 const result=validateSignatureForm({...form,participation:null,images:{familias:null,web:null,redes:null,impreso:null}});
 assert.deepEqual(result.map(e=>e.field),['participation','image-familias','image-web']);
});
test('El resumen cubre nombre, relación, representación y confirmación de firma',()=>{
 assert.deepEqual(validateSignatureForm({...form,name:'',relationship:'',authority:false,accepted:false}).map(e=>e.field),['signature-name','signature-relationship','signature-authority','signature-accepted']);
});
test('La persona adulta no necesita declarar tutela y se admiten nombres cortos',()=>{
 assert.deepEqual(validateSignatureForm({...form,name:'Li',expected:'Li',minor:false,relationship:'',authority:false}),[]);
});
test('Comparación del destinatario admite acentos y espacios, pero rechaza otro firmante',()=>{
 assert.deepEqual(validateSignatureForm({...form,name:'  ANA PEREZ  '}),[]);
 assert.equal(validateSignatureForm({...form,name:'Otra Persona'})[0].field,'signature-name');
});
test('Una fecha límite vencida produce una explicación visible',()=>{
 assert.match(validateSignatureForm({...form,expired:true})[0].message,/plazo/);
});
const join={name:'Menor Ejemplo',birthDate:'2014-06-05',today:'2026-12-02',minor:true,guardian1:'Ana Pérez',email1:'ana@example.org',email:''};
test('Paso de datos valida correo del tutor o del adulto y fechas imposibles',()=>{
 assert.deepEqual(validateJoinForm(join),[]);
 assert.equal(validateJoinForm({...join,email1:'correo-incompleto'})[0].field,'join-email1');
 assert.equal(validateJoinForm({...join,minor:false,email:'correo-incompleto'})[0].field,'join-email');
 assert.equal(validateJoinForm({...join,birthDate:'2026-02-31'})[0].field,'join-birth');
 assert.equal(validateJoinForm({...join,birthDate:'2027-01-01'})[0].field,'join-birth');
});
test('No muestra firma confirmada por una respuesta de alta o una firma ajena',()=>{
 const saved={ok:true,request:{id:'r1',signatures:[{id:'s1',slot:0,accepted:true,hash:'a'.repeat(64),at:'2026-12-02T10:00:00Z'}]},slot:0};
 assert.equal(isConfirmedSignature(saved,'r1',0),true);
 assert.equal(isConfirmedSignature({ok:true,link:'#/firmar/abc'},'r1',0),false);
 assert.equal(isConfirmedSignature(saved,'r2',0),false);
 assert.equal(isConfirmedSignature(saved,'r1',1),false);
 assert.equal(isConfirmedSignature({...saved,request:{id:'r1',signatures:[]}},'r1',0),false);
});
test('Los fallos de conexión explican que el resultado no pudo confirmarse',()=>{
 assert.match(formErrorMessage(new TypeError('Failed to fetch')),/No hemos podido confirmar/);
 const aborted=new Error('The operation was aborted.');aborted.name='AbortError';assert.match(formErrorMessage(aborted),/tardando más de lo previsto/);
 assert.equal(formErrorMessage(new Error('El plazo terminó.')),'El plazo terminó.');
});
