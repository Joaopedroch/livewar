import type {WarEvent} from '../../shared/types'
const briefing='https://www.govinfo.gov/content/pkg/DCPD-202600003/html/DCPD-202600003.htm'
const review='https://www.rtve.es/noticias/20260103/mapas-imagenes-asi-fue-operacion-captura-maduro-ataque-venezuela/16881734.shtml'
const un='https://venezuela.un.org/es/307995-declaraciones-del-secretario-general-ante-el-consejo-de-seguridad-sobre-venezuela'
const ged='https://ucdp.uu.se/downloads/'
const time=(hhmm:string)=>Date.parse('2026-01-03T'+hhmm+':00Z')
const defaults={conflictId:'venezuela',status:'reconstruction' as const,precision:'minute' as const,confidence:null,side:1,actor:'United States',timestamp:time('03:46'),precisionKm:null,coordinates:null,unit_type:null,source:'US briefing · RTVE',source_urls:[briefing,review]}
export const venezuela:WarEvent[]=[
 {...defaults,id:'ve-decision',event_type:'statement',title:'US authorizes Operation Absolute Resolve',
  summary:'According to the US briefing, authorization came at 22:46 in Washington on 2 January, 23:46 in Caracas. This is the start of the documented operation window in UTC.'},
 {...defaults,id:'ve-approach',event_type:'troop_movement',title:'US aircraft deploy toward Venezuela',unit_type:'airforce',coordinates:[-66.95,10.55],precisionKm:45,
  path:[[-66.73,11.02],[-67.1,10.84],[-66.95,10.55]],end:time('06:01'),precision:'range',
  summary:'US accounts describe aircraft entering Venezuelan airspace before the ground operation. The path and movement timing are illustrative.'},
 {...defaults,id:'ve-strikes',event_type:'airstrike',title:'Explosions reported in and around Caracas',unit_type:'strike',coordinates:[-66.91,10.48],place:'Caracas',precisionKm:25,
  source:'RTVE · United Nations · UCDP',source_urls:[review,un,ged],timestamp:time('06:00'),timeBasis:'estimate',
  summary:'Reports placed explosions around 02:00 in Caracas. The UN also documented strikes in Miranda, Aragua and La Guaira. UCDP candidate 610468 records Caracas at day precision.'},
 {...defaults,id:'ve-ground',event_type:'troop_movement',title:'US forces reach the compound in Caracas',unit_type:'helicopter',coordinates:[-66.94,10.47],place:'Caracas',precisionKm:25,
  timestamp:time('06:01'),summary:'The US briefing places the arrival at 02:01 Caracas time. The map shows only the broader metropolitan area.'},
 {...defaults,id:'ve-custody',event_type:'troop_movement',title:'Maduro and Flores taken into US custody',unit_type:'infantry',coordinates:[-66.91,10.49],precisionKm:25,
  timestamp:time('06:01'),end:time('08:29'),precision:'range',source:'United Nations · US briefing',source_urls:[un,briefing],
  summary:'The UN reported the seizure of Nicolás Maduro and Cilia Flores. The exact moment of capture is not established here. This range spans arrival through departure.'},
 {...defaults,id:'ve-depart',event_type:'troop_movement',title:'US force reports departure over water',unit_type:'naval',coordinates:[-67.12,10.93],place:'Caribbean Sea',precisionKm:80,
  timestamp:time('08:29'),summary:'The US briefing places the aircraft back over water with the detainees at 04:29 Caracas time. This closes the operation replay. The maritime symbol is illustrative.'}
]
