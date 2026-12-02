export const LEGAL_VERSION = 'AND-2026-12-02.3';
export const CHANNELS = ['familias','web','redes','impreso'] as const;
export type Channel = typeof CHANNELS[number];
export const CHANNEL_LABELS: Record<Channel,string> = {familias:'Comunicación privada a familias',web:'Web pública de la asociación',redes:'Redes sociales de la asociación',impreso:'Material impreso de la asociación'};
export type Config = {imageConsentMode?:'online';name:string;nif:string;address:string;email:string;phone:string;privacyContact?:string;dpd?:string;retention:string;providers:string;transfers:string;activityBasis:string;imagePurpose:string;imagePeriod:string;imageUntil:string;channels:Record<Channel,string>;reviewed:boolean};
export const EMPTY_CONFIG:Config = {name:'',nif:'',address:'',email:'',phone:'',privacyContact:'',retention:'',providers:'',transfers:'',activityBasis:'Gestión de la inscripción y organización de la actividad (art. 6.1.b RGPD, cuando corresponda a la relación asociativa).',imagePurpose:'Informar sobre las actividades y la vida de la asociación.',imagePeriod:'',imageUntil:'',channels:{familias:'',web:'',redes:'',impreso:''},reviewed:false};
export function privacyContact(c:Pick<Config,'privacyContact'|'email'>):string {return c.privacyContact?.trim()||c.email;}
export type Participant = {id:string;name:string;birthDate:string;section:string;email:string;guardian1:string;email1:string;guardian2:string;email2:string};
export type Activity = {id:string;title:string;start:string;end:string;place:string;transport:string;overnight:boolean;description:string;risks:string;contact:string;cost:string;deadline:string;regionalCheck:boolean;createdAt:string;sharedEnabled?:boolean;sharedNonce?:string;sharedLink?:string};
export type Signature = {id:string;slot:number;name:string;relationship:string;authority:boolean;participation:boolean;images:Record<Channel,boolean>;accepted:boolean;drawing:string;at:string;hash:string;revokedAt?:string};
export type ImageReview = {basis:'maturity'|'representation';reviewer:string;reference:string;at:string;channels:Record<Channel,boolean>;validUntil:string};
export type Restriction = {scope:'activity'|'images';reason:'opposition'|'uncertainty';reference:string;reviewer:string;at:string};
export type RequestRecord = {id:string;activityId:string;participantId:string;participant:Participant;activity:Activity;config:Config;minor:boolean;slots:number;legalVersion:string;legalText:string;createdAt:string;signatures:Signature[];imageReview?:ImageReview;links?:string[];restrictions?:Restriction[];source?:'shared'};
export type AdminData = {config:Config;participants:Participant[];activities:Activity[];requests:RequestRecord[]};
export function ageAt(birth:string, at:string) { const b=birth.slice(0,10),d=at.slice(0,10); return Number(d.slice(0,4))-Number(b.slice(0,4))-(d.slice(5)<b.slice(5)?1:0); }
export function requestStatus(r:RequestRecord) { if(r.signatures.some(s=>!s.participation)||r.restrictions?.some(b=>b.scope==='activity'&&b.reason==='opposition'))return 'No autorizada';if(r.restrictions?.some(b=>b.scope==='activity'))return 'Requiere revisión';if(r.signatures.length===r.slots)return 'Autorizada';return r.signatures.length?'Firma parcial':'Pendiente'; }
export function imageStatus(r:RequestRecord,ch?:Channel) {
 const enabled=CHANNELS.filter(c=>r.config.channels[c]);
 if(ch?!enabled.includes(ch):!enabled.length)return 'No solicitado';
 if(r.signatures.some(s=>s.revokedAt)||r.restrictions?.some(b=>b.scope==='images'&&b.reason==='opposition'))return 'Retirado';
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 if(!r.config.imageUntil||r.config.imageUntil<today)return 'Caducado';
 if(r.restrictions?.some(b=>b.scope==='images'))return 'Requiere revisión';
 if(r.signatures.length<r.slots)return 'Pendiente';
 const elected=enabled.filter(c=>r.signatures.every(s=>s.images[c]));
 if(ch?!elected.includes(ch):!elected.length)return 'No autorizado';
 if(r.minor){
  if(!r.imageReview)return 'Revisión de menor';
  if(r.imageReview.validUntil<today)return 'Revisión caducada';
  if(ch?!r.imageReview.channels[ch]:!elected.some(c=>r.imageReview!.channels[c]))return 'No autorizado';
 }
 return 'Autorizado';
}
export function configReady(c:Config) { const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return !!(c.name&&c.nif&&c.address&&c.email&&c.phone&&c.retention&&c.providers&&c.transfers&&c.activityBasis&&c.imagePurpose&&c.imagePeriod&&c.imageUntil>today&&c.reviewed); }
