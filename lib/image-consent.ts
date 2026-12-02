import {CHANNELS, CHANNEL_LABELS, type Channel, type Config} from './domain';

export const ONLINE_CHANNELS:Channel[]=['familias','web','redes'];
export type ImageChoice={id:string;label:string;channels:Channel[]};
type ConsentConfig=Pick<Config,'channels'|'imageConsentMode'>;

// The mode belongs to the frozen request config. Existing records keep their
// original, separate choices and evidence, including mixed decisions.
export function imageChoices(config:ConsentConfig):ImageChoice[]{
 const enabled=CHANNELS.filter(c=>config.channels[c]);
 if(config.imageConsentMode!=='online')return enabled.map(c=>({id:c,label:CHANNEL_LABELS[c],channels:[c]}));
 const online=ONLINE_CHANNELS.filter(c=>config.channels[c]);
 return [...(online.length?[{id:'online',label:'Uso online de fotografías y vídeos',channels:online}]:[]),
  ...(enabled.includes('impreso')?[{id:'impreso',label:CHANNEL_LABELS.impreso,channels:['impreso' as Channel]}]:[])];
}

export function chooseImageGroup<T extends boolean|null>(images:Record<Channel,T>,choice:ImageChoice,value:T):Record<Channel,T>{
 const next={...images};for(const channel of choice.channels)next[channel]=value;return next;
}

export function hasConsistentOnlineChoice(config:ConsentConfig,images:Record<Channel,boolean>):boolean{
 if(config.imageConsentMode!=='online')return true;
 const online=ONLINE_CHANNELS.filter(c=>config.channels[c]);
 return online.every(c=>images[c]===images[online[0]]);
}
