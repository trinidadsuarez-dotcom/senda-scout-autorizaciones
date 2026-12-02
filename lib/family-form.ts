import {imageChoices} from './image-consent';
import type {Channel,RequestRecord} from './domain';

export type FormProblem={field:string;message:string};
const normalName=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const validEmail=(value:string)=>value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export function validateSignatureForm(input:{name:string;expected:string;minor:boolean;relationship:string;authority:boolean;participation:boolean|null;images:Record<Channel,boolean|null>;channels:Record<Channel,string>;imageConsentMode?:'online';channelLabels:Record<Channel,string>;accepted:boolean;expired:boolean}):FormProblem[]{
 const errors:FormProblem[]=[];
 if(input.expired)errors.push({field:'',message:'El plazo de firma ha terminado. Contacta con la asociación para continuar.'});
 if(input.participation===null)errors.push({field:'participation',message:'Selecciona «Sí, autorizo» o «No autorizo» para la participación en la actividad.'});
 for(const choice of imageChoices(input))if(choice.channels.some(channel=>input.images[channel]===null))errors.push({field:`image-${choice.id}`,message:`Elige sí o no para las imágenes: ${choice.label}. Puedes no autorizarlas.`});
 if(!input.name.trim())errors.push({field:'signature-name',message:'Escribe tu nombre y apellidos para firmar.'});
 else if(input.name.trim().length>180)errors.push({field:'signature-name',message:'El nombre del firmante no puede superar 180 caracteres.'});
 else if(normalName(input.name)!==normalName(input.expected))errors.push({field:'signature-name',message:`El nombre debe corresponder al destinatario de este enlace: ${input.expected}. Si los datos no son correctos, contacta con la asociación.`});
 if(input.minor&&!input.relationship.trim())errors.push({field:'signature-relationship',message:'Selecciona tu relación con el menor.'});
 if(input.minor&&!input.authority)errors.push({field:'signature-authority',message:'Confirma que tienes facultad suficiente para autorizar. Si no puedes confirmarlo, contacta con la asociación.'});
 if(!input.accepted)errors.push({field:'signature-accepted',message:'Marca la confirmación de lectura y de firma electrónica antes de enviar tu decisión.'});
 return errors;
}

export function validateJoinForm(input:{section?:string;name:string;birthDate:string;today:string;minor:boolean;guardian1:string;email1:string;email:string}):FormProblem[]{
 const errors:FormProblem[]=[];
 if(!input.name.trim())errors.push({field:'join-name',message:'Escribe el nombre y apellidos de la persona que participa.'});
 if(input.section!==undefined&&!input.section.trim())errors.push({field:'join-section',message:'Selecciona la sección de la persona participante.'});
 const birth=input.birthDate;
 const realBirth=/^\d{4}-\d{2}-\d{2}$/.test(birth)&&Number.isFinite(Date.parse(`${birth}T12:00:00Z`))&&new Date(`${birth}T12:00:00Z`).toISOString().slice(0,10)===birth&&birth>='1900-01-01'&&birth<=input.today;
 if(!realBirth)errors.push({field:'join-birth',message:'Comprueba la fecha de nacimiento. Debe ser una fecha real, entre 1900 y hoy. Por ejemplo: 5/6/2014.'});
 else if(input.minor){
  if(!input.guardian1.trim())errors.push({field:'join-guardian',message:'Escribe el nombre y apellidos del tutor o representante que firmará.'});
  if(!validEmail(input.email1))errors.push({field:'join-email1',message:'Escribe un correo válido del tutor o representante, por ejemplo nombre@dominio.es.'});
 }else if(!validEmail(input.email))errors.push({field:'join-email',message:'Escribe tu correo electrónico completo, por ejemplo nombre@dominio.es.'});
 return errors;
}

export function isConfirmedSignature(value:unknown,requestId:string,slot:number):value is {ok:true;request:RequestRecord;slot:number}{
 if(!value||typeof value!=='object')return false;
 const result=value as {ok?:unknown;request?:Partial<RequestRecord>;slot?:unknown};
 if(result.ok!==true||result.slot!==slot||result.request?.id!==requestId||!Array.isArray(result.request.signatures))return false;
 return result.request.signatures.some(s=>s&&typeof s==='object'&&s.slot===slot&&typeof s.id==='string'&&!!s.id&&s.accepted===true&&typeof s.hash==='string'&&/^[a-f0-9]{64}$/i.test(s.hash)&&typeof s.at==='string'&&Number.isFinite(Date.parse(s.at)));
}

export function formErrorMessage(error:unknown):string{
 if(error instanceof Error&&error.name==='AbortError')return 'La respuesta está tardando más de lo previsto y no hemos podido confirmar el envío. Comprueba tu conexión e inténtalo de nuevo; tus datos siguen en el formulario.';
 if(error instanceof TypeError)return 'No hemos podido confirmar la respuesta del servidor. Comprueba tu conexión e inténtalo de nuevo; tus decisiones siguen en el formulario.';
 return error instanceof Error?error.message:'No hemos podido completar este paso. Inténtalo de nuevo.';
}
