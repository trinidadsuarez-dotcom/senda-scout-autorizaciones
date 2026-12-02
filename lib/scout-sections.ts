export const SCOUT_SECTIONS=['Castores','Manada','Tropa','Esculta','Clan'] as const;
export const OTHER_SECTION='Equipo / otra sección';
export const SECTION_GROUPS=[...SCOUT_SECTIONS,'Otras secciones','Sin sección'] as const;
export type SectionGroup=typeof SECTION_GROUPS[number];

export function sectionGroup(section:string):SectionGroup{
 const value=section.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 if(!value)return 'Sin sección';
 const aliases:[RegExp,SectionGroup][]=[
  [/^(castor(?:es)?|colonia)\b/,'Castores'],[/^(manada|lobatos?)\b/,'Manada'],
  [/^(tropa|scouts?)\b/,'Tropa'],[/^(escultas?|unidad)\b/,'Esculta'],[/^(clan|rovers?)\b/,'Clan']
 ];
 return aliases.find(([pattern])=>pattern.test(value))?.[1]||'Otras secciones';
}

export function groupBySection<T>(items:readonly T[],getSection:(item:T)=>string,filter=''):{section:SectionGroup;items:T[]}[]{
 return SECTION_GROUPS.filter(section=>!filter||section===filter).map(section=>({section,items:items.filter(item=>sectionGroup(getSection(item))===section)}));
}
