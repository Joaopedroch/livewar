import type {Conflict,EventType,LonLat,WarEvent} from '../../shared/types'
import colombia from './colombia.json'

// A selected reference event may predate the first event in the UCDP series.
// These records belong to replay only. They never enter live scoring or email.
type Moment={
  date:string; end?:string; title:string; actor:string; place?:string; point?:LonLat; km?:number
  kind:EventType; source:string; url?:string; additional?:string; summary?:string
}
const commission='Colombia Truth Commission'
const formation='https://www.comisiondelaverdad.co/operacion-soberania-en-marquetalia'
const references:Record<string,Moment[]>={
  colombia:[
    {date:colombia.start,title:'Army operation at Marquetalia',actor:'Colombian army',place:'Planadas, Tolima',
      point:[-75.75,3],kind:'troop_movement',source:'National Centre for Historical Memory',
      url:'https://www.centrodememoriahistorica.gov.co/micrositios/un-viaje-por-la-memoria-historica/pdf/el-salado.pdf#page=49',
      additional:'https://www.govinfo.gov/content/pkg/GOVPUB-D101-PURL-gpo72762/pdf/GOVPUB-D101-PURL-gpo72762.pdf#page=29',
      summary:'The clock starts with this operation. Armed violence in Colombia predates it.'},
    {date:'1965-01-07',title:'ELN attacks Simacota',actor:'ELN',place:'Simacota, Santander',point:[-73.25,6.5],
      kind:'clash',source:commission,url:'https://www.comisiondelaverdad.co/sites/default/files/2022-08/CEV_TERRITORIAL_FRONTERA_DIGITAL_2022.pdf#page=63'},
    {date:'1966-04-25',end:'1966-05-05',title:'Guerrilla groups adopt the FARC name',actor:'Southern Bloc',
      kind:'diplomatic_shift',source:commission,url:formation,summary:'The groups united under the FARC name during their second conference.'},
    {date:'1984-03-28',title:'Government and FARC agree to a truce',actor:'Colombia · FARC',place:'La Uribe, Meta',
      point:[-74.25,3],kind:'ceasefire',source:commission,url:'https://comisiondelaverdad.co/la-paz-de-betancur',
      additional:'https://www.comisiondelaverdad.co/sites/default/files/2022-06/CO_840328_Acuerdos%20De%20La%20Uribe.pdf#page=1'},
    {date:'2016-11-24',title:'Government and FARC sign peace accord',actor:'Colombia · FARC-EP',place:'Bogotá',
      point:[-74,4.5],kind:'diplomatic_shift',source:'United Nations',url:'https://dppa.un.org/en/news/eight-years-of-building-peace-in-colombia',
      additional:'https://digitallibrary.un.org/record/4071880/files/FARCdissidentColombia_FINAL.pdf#page=4',
      summary:'The accord covered the FARC-EP. Dissident groups and the ELN continued fighting.'}
  ],
  myanmar:[{date:'2021-02-01',title:'Myanmar military seizes power',actor:'Myanmar military',place:'Naypyidaw',
    point:[96.25,19.75],kind:'diplomatic_shift',source:'United Nations',
    url:'https://digitallibrary.un.org/record/3950241/files/A_HRC_46_56-EN.pdf?ln=en#page=3'}],
  lebanon:[{date:'2023-10-08',title:'UN observes rocket fire from Lebanon and Israeli return fire',
    actor:'Armed groups · Israel',place:'Kafr Chouba area',point:[35.75,33.25],kind:'artillery',source:'UNIFIL'}],
  yemen:[{date:'2014-09-21',title:'Houthi forces take control of Sana’a',actor:'Ansar Allah',place:'Sana’a',
    point:[44.25,15.25],kind:'territorial_capture',source:'United Nations',url:'https://digitallibrary.un.org/record/788246/files/S_2015_125-EN.pdf#page=23'}],
  haiti:[{date:'2024-02-29',title:'Gangs launch coordinated attacks in Port-au-Prince',actor:'Viv Ansanm',place:'Port-au-Prince',
    point:[-72.25,18.5],kind:'clash',source:'UN Panel of Experts',url:'https://digitallibrary.un.org/record/4064700/files/S_2024_704-EN.pdf#page=8'}],
  cameroon:[{date:'2017-12-08',title:'Assailants attack the gendarmerie camp in Mamfe',actor:'Armed group · Cameroon',
    place:'Mamfe',point:[9.25,5.75],kind:'clash',source:'Cameroon Ministry of Justice',
    url:'https://www.ubuea.cm/wp-content/uploads/2023/01/rapport_minjustice_2017_en.pdf#page=262',summary:'The attack took place overnight on 7–8 December.'}],
  'west-papua':[{date:'2018-12-02',title:'Papuan militants kill construction workers in Nduga',actor:'Papuan militants',
    place:'Nduga',point:[138.25,-4.5],km:75,kind:'clash',source:'Human Rights Watch',url:'https://www.hrw.org/news/2018/12/09/indonesia-papuan-militants-kill-17'}],
  benin:[{date:'2022-10-12',title:'Beninese forces kill an armed group leader in Nouari',actor:'Beninese armed forces',
    place:'Nouari, Atacora',point:[1,10.75],km:75,kind:'clash',source:'Clingendael Institute',
    url:'https://www.clingendael.org/sites/default/files/2023-12/PB_Despite_military_progress_its_not_going_well_in_NB.pdf#page=3'}],
  mexico:[{date:'2006-12-11',title:'Mexico announces joint operation in Michoacán',actor:'Mexican government',
    place:'Michoacán',point:[-101.75,19.25],km:150,kind:'statement',source:'Mexican government',
    additional:'https://www.internacionalesddhh.segob.gob.mx/work/models/CAIDH/Documentos/PDF/Alvarado_Espinoza_y_otros.pdf#page=17'}],
  ecuador:[{date:'2024-01-09',title:'Ecuador recognizes an internal armed conflict',actor:'Ecuadorian government',
    place:'Quito',point:[-78.5,-0.25],kind:'statement',source:'Executive Decree 111'}]
}

export function withHistory(c:Conflict):Conflict{
  const moments=references[c.id]
  if(!moments)return c
  const milestones=moments.map((m):WarEvent=>({
    id:'milestone-'+c.id+'-'+m.date,conflictId:c.id,timestamp:Date.parse(m.date),end:m.end?Date.parse(m.end):undefined,
    precision:m.end?'range':'day',event_type:m.kind,actor:m.actor,place:m.place,title:m.title,summary:m.summary,
    coordinates:m.point??null,precisionKm:m.point?m.km??35:null,unit_type:null,confidence:null,status:'reconstruction',
    source:m.source,source_urls:[m.url??c.source,...m.additional?[m.additional]:[]]
  }))
  const first=moments[0],regional=c.id==='colombia'?colombia:undefined
  return {...c,start:first.date+'T00:00:00Z',firstRecord:first.date,precision:'day',
    basis:regional?'Replay reference · Marquetalia operation':'Tracked episode · '+first.title,source:first.url??c.source,
    subtitle:regional?'Colombia’s wider conflict continued after the 2016 FARC peace accord, involving dissident groups and the ELN.':c.subtitle,
    count:c.count+milestones.length+(regional?.count??0),
    history:{epoch:c.start,ucdpFirst:c.firstRecord,ucdpCount:c.count,milestones,regional}}
}
