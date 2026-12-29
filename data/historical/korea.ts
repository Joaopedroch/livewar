import type {Entry} from './pack'
const dva='https://anzacportal.dva.gov.au/wars-and-missions/korean-war/'
const map=dva+'strategic-map', timeline=dva+'timeline'
const army='https://www.govinfo.gov/content/pkg/GOVPUB-D103-PURL-gpo64057/pdf/GOVPUB-D103-PURL-gpo64057.pdf#page='
const armistice='https://www.archives.gov/milestone-documents/armistice-agreement-restoration-south-korean-state'
const us='https://www.army.mil/8tharmy'
const campaign='https://history.army.mil/Research/Reference-Topics/Army-Campaigns/Brief-Summaries/Korean-War/'
const chronology='https://www.army.mil/koreanwar/'
const north='North Korea',un='UN forces',china='China',both='Armistice delegations'
export const korea:Entry[]=[
  ['1950-06-25','central','North Korean forces cross the 38th parallel','38th parallel',[127.1,38],north,1,'troop_movement','medium',map,armistice,'The invasion followed earlier clashes along the dividing line.'],
  ['1950-06-27','all','Security Council recommends military assistance to South Korea','United Nations',null,'UN Security Council',2,'diplomatic_shift',null,'https://digitallibrary.un.org/record/112026/files/S_RES_83%281950%29-EN.pdf'],
  ['1950-06-28','central','North Korean forces capture Seoul','Seoul',[126.98,37.57],north,1,'territorial_capture','medium',chronology,map],
  ['1950-07-20','south','Taejon falls to North Korean forces','Taejon',[127.42,36.34],north,1,'territorial_capture','infantry',map,army+'35'],
  ['1950-08-20','south','South Korean and UN forces hold the Pusan perimeter','Pusan perimeter',[128.62,35.86],un,0,'clash','infantry',map,chronology],
  ['1950-09-15','south','The Pusan perimeter runs just north of Taegu','Taegu',[128.6,35.87],un,0,'map_observation',null,army+'104'],
  ['1950-09-15','central','UN troops land at Inchon','Inchon',[126.61,37.47],un,0,'troop_movement','naval',chronology,army+'144'],
  ['1950-09-16','south','The Eighth Army begins its breakout from Pusan','Taegu',[128.6,35.87],'US Eighth Army',0,'troop_movement','medium',army+'104',map],
  ['1950-09-22','south','UN forces push the front north of Taegu','Taegu front',[128.79,36.29],un,0,'map_observation',null,army+'104'],
  ['1950-09-28','central','UN forces retake Seoul','Seoul',[126.98,37.57],un,0,'territorial_capture','infantry',chronology,map],
  ['1950-10-19','north','UN forces capture Pyongyang','Pyongyang',[125.75,39.02],un,0,'territorial_capture','medium',army+'145',map],
  ['1950-11-24','north','UN troops approach the Chinese border','Northern Korea',[126.14,40.31],un,0,'troop_movement','infantry',map,army+'232'],
  ['1950-11-25','north','Chinese forces launch a major counteroffensive','Chongchon River',[125.89,39.66],china,1,'troop_movement','infantry',army+'232',map],
  ['1950-11-27','north','Chinese forces attack at the Chosin Reservoir','Chosin Reservoir',[127.23,40.48],china,1,'clash','infantry','https://www.history.navy.mil/browse-by-topic/wars-conflicts-and-operations/korean-war/korea-operations/chosin-reservoir.html',campaign],
  ['1950-12-05','north','UN forces withdraw from Pyongyang','Pyongyang',[125.75,39.02],un,0,'troop_movement','infantry',campaign,map],
  ['1950-12-24','north','Evacuation by sea ends at Hungnam','Hungnam',[127.62,39.83],un,0,'humanitarian','naval',map,'https://www.history.navy.mil/content/history/nhhc/about-us/leadership/director/directors-corner/h-grams/h-gram-056.html'],
  ['1951-01-04','central','Chinese and North Korean troops take Seoul','Seoul',[126.98,37.57],'China and North Korea',1,'territorial_capture','infantry',us,map],
  ['1951-01-25','central','UN forces begin Operation Thunderbolt','South of Seoul',[127.07,37.1],un,0,'troop_movement','medium',army+'276',map],
  ['1951-03-15','central','South Korean and UN troops regain Seoul','Seoul',[126.98,37.57],un,0,'territorial_capture','infantry',us,campaign,'Patrols entered Seoul overnight on 14–15 March.'],
  ['1951-04-22','central','China launches its spring offensive','North of Seoul',[127.17,38.04],china,1,'clash','infantry','https://www.awm.gov.au/visit/exhibitions/korea/operations/map',map],
  ['1951-07-10','central','Armistice negotiations open at Kaesong','Kaesong',[126.56,37.97],both,2,'diplomatic_shift',null,armistice,army+'348'],
  ['1951-10-05','central','Australian troops take Maryang San','Maryang San',[126.93,38.06],'Australian troops',0,'clash','infantry',timeline,'https://www.awm.gov.au/articles/encyclopedia/korea/maryang_san'],
  ['1951-10-31','central','The front shifts north in the eastern hills','North of Yanggu',[128.02,38.29],un,0,'map_observation',null,army+'348'],
  ['1951-11-04','central','Chinese troops retake Maryang San','Maryang San',[126.93,38.06],china,1,'territorial_capture','infantry',timeline],
  ['1952-05-07','central','Prisoner repatriation stalls talks at Panmunjom','Panmunjom',[126.67,37.96],both,2,'diplomatic_shift',null,timeline],
  ['1952-08-29','north','UN air forces bomb Pyongyang','Pyongyang',[125.75,39.02],un,0,'airstrike','propeller',timeline],
  ['1953-04-20','central','Exchange of sick and wounded prisoners begins','Panmunjom',[126.67,37.96],both,2,'humanitarian',null,timeline],
  ['1953-07-24','central','Chinese forces attack the Hook','Samichon River',[126.84,37.99],china,1,'clash','artillery',timeline],
  ['1953-07-27','central','The Korean armistice takes effect','Panmunjom',[126.67,37.96],both,2,'ceasefire',null,armistice,timeline,'The agreement suspended hostilities and established a demilitarized zone.']
]
