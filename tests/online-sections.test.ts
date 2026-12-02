import test from 'node:test';
import assert from 'node:assert/strict';
import {imageChoices,chooseImageGroup,hasConsistentOnlineChoice} from '../lib/image-consent';
import {SCOUT_SECTIONS,sectionGroup,groupBySection} from '../lib/scout-sections';
import {validateSignatureForm,validateJoinForm} from '../lib/family-form';
import {CHANNEL_LABELS,type Channel} from '../lib/domain';

const channels={familias:'WhatsApp privado',web:'https://example.org',redes:'https://instagram.com/example',impreso:''};
const config={channels,imageConsentMode:'online' as const};
const unanswered:Record<Channel,boolean|null>={familias:null,web:null,redes:null,impreso:null};

test('Una elección online aplica sí o no a los tres destinos, sin activar otros usos',()=>{
 const choices=imageChoices(config);assert.equal(choices.length,1);
 assert.deepEqual(choices[0].channels,['familias','web','redes']);
 assert.deepEqual(chooseImageGroup(unanswered,choices[0],true),{familias:true,web:true,redes:true,impreso:null});
 assert.deepEqual(chooseImageGroup(unanswered,choices[0],false),{familias:false,web:false,redes:false,impreso:null});
 assert.deepEqual(unanswered,{familias:null,web:null,redes:null,impreso:null});
});

test('El impreso sigue independiente y no se añaden destinos no habilitados',()=>{
 const c={...config,channels:{...channels,familias:'',redes:'',impreso:'Boletín'}};
 assert.deepEqual(imageChoices(c).map(g=>g.channels),[['web'],['impreso']]);
 assert.equal(hasConsistentOnlineChoice(c,{familias:false,web:true,redes:false,impreso:false}),true);
 assert.deepEqual(imageChoices({...config,channels:{familias:'',web:'',redes:'',impreso:''}}),[]);
});

test('Los expedientes anteriores conservan elecciones separadas y negativas parciales',()=>{
 const legacy={channels},mixed={familias:true,web:false,redes:false,impreso:false};
 assert.deepEqual(imageChoices(legacy).map(g=>g.id),['familias','web','redes']);
 assert.equal(hasConsistentOnlineChoice(legacy,mixed),true);
 assert.equal(hasConsistentOnlineChoice(config,mixed),false);
});

test('La validación pide una sola decisión online y permite denegar sin impedir la actividad',()=>{
 const form={name:'Ana Pérez',expected:'Ana Pérez',minor:false,relationship:'',authority:false,participation:true,images:unanswered,...config,channelLabels:CHANNEL_LABELS,accepted:true,expired:false};
 assert.deepEqual(validateSignatureForm(form).map(e=>e.field),['image-online']);
 assert.deepEqual(validateSignatureForm({...form,images:chooseImageGroup(unanswered,imageChoices(config)[0],false)}),[]);
});

test('Clasifica variantes del CSV y mantiene visibles secciones desconocidas y vacías',()=>{
 for(const [input,expected] of [['  CASTORES ','Castores'],['Manada Seeonee','Manada'],['Tropa scout','Tropa'],['Escultas','Esculta'],['Clan Rover','Clan'],['Rovers','Clan'],['Equipo','Otras secciones'],['Scouting externo','Otras secciones'],['  ','Sin sección']])assert.equal(sectionGroup(input),expected);
 const items=['Clan','MANADA','Sin identificar','','Castores','Esculta','Tropa'];
 const groups=groupBySection(items,s=>s);
 assert.deepEqual(groups.slice(0,5).map(g=>g.section),SCOUT_SECTIONS);
 assert.equal(groups.flatMap(g=>g.items).length,items.length);
 assert.deepEqual(groupBySection(items,s=>s,'Manada'),[{section:'Manada',items:['MANADA']}]);
 assert.deepEqual(items,['Clan','MANADA','Sin identificar','','Castores','Esculta','Tropa']);
});

test('Los datos del nuevo formulario requieren seleccionar sección',()=>{
 const form={name:'Persona Adulta',birthDate:'1990-01-01',today:'2026-12-02',minor:false,guardian1:'',email1:'',email:'persona@example.org',section:''};
 assert.equal(validateJoinForm(form)[0].field,'join-section');
 assert.deepEqual(validateJoinForm({...form,section:'Clan'}),[]);
});
