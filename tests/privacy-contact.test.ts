import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY_CONFIG,privacyContact,type Config} from '../lib/domain';
import {validateConfig} from '../lib/server';
import {buildLegalText} from '../lib/legal';

const postal='Secretaría General de Scouts de Andalucía, C/ Alfonso de Castro n.º 39, bajo local derecho, 11003 Cádiz';
const config:Config={...EMPTY_CONFIG,name:'Grupo local',nif:'G00000000',address:'Domicilio legal del grupo local',email:'contacto@example.org',phone:'000000000',privacyContact:postal};
const activity={id:'a',title:'Actividad de prueba',start:'2027-01-02T10:00:00Z',end:'2027-01-02T18:00:00Z',deadline:'2027-01-01T18:00:00Z',place:'Lugar',transport:'Transporte',overnight:false,description:'Programa',risks:'Medidas',contact:'Equipo organizador',cost:'Gratuita',regionalCheck:true,createdAt:'2026-12-02T10:00:00Z'};
const participant={id:'p',name:'Persona Adulta',birthDate:'1990-01-01',section:'Equipo',email:'persona@example.org',guardian1:'',email1:'',guardian2:'',email2:''};

test('El contacto de derechos prefiere el postal y conserva el correo como alternativa compatible',()=>{
 assert.equal(privacyContact(config),postal);
 assert.equal(privacyContact({...config,privacyContact:'  '+postal+'  '}),postal);
 assert.equal(privacyContact({...config,privacyContact:undefined}),config.email);
 assert.equal(privacyContact({...config,privacyContact:'   '}),config.email);
});

test('Configuración acepta contacto postal opcional limitado sin cambiar domicilio ni DPD',()=>{
 const saved=validateConfig(config);assert.equal(saved.privacyContact,postal);assert.equal(saved.address,config.address);assert.equal(saved.dpd,'');
 assert.equal(validateConfig({...config,privacyContact:undefined}).privacyContact,'');
 assert.throws(()=>validateConfig({...config,privacyContact:'x'.repeat(1001)}),/Contacto postal/);
});

test('El texto nuevo identifica el contacto de derechos y retirada sin atribuirlo a DPD',()=>{
 const text=buildLegalText(config,activity,participant,false);
 assert.ok(text.includes('o por escrito a '+postal));
 assert.ok(text.includes('Contacto para ejercer derechos y retirar el consentimiento: '+postal));
 assert.ok(text.includes('domicilio '+config.address));
 assert.ok(text.includes('Contacto: '+config.email));
 assert.equal(text.includes('Delegado de protección de datos: '+postal),false);
 const legacy=buildLegalText({...config,privacyContact:undefined},activity,participant,false);
 assert.ok(legacy.includes('Contacto para ejercer derechos y retirar el consentimiento: '+config.email));
});
