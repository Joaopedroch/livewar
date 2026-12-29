import type {Entry} from './pack'
const un='https://digitallibrary.un.org/record/'
const court='https://www.icty.org/x/cases/'
const sarajevo=court+'galic/tjug/en/gal-tj031205e.pdf#page=69'
const peacekeeping='https://peacekeeping.un.org/sites/default/files/past/unprof_b.htm'
const relief='https://www.unhcr.org/sites/default/files/legacy-pdf/3eeede024.pdf#page=13'
const trial=court+'mladic/tjug/en/171122-summary-en.pdf'
const west='https://commons.wikimedia.org/wiki/File:Western_Bosnia,_September-October_1995.jpg'
const dayton='https://www.ohr.int/dayton-peace-agreement/'
const state='Bosnian government',vrs='Bosnian Serb forces',hv='Croatian and Bosnian Croat forces'
export const bosnia:Entry[]=[
  ['1992-04-06','sarajevo','Fighting spreads across Sarajevo','Sarajevo',[18.413,43.858],'Forces in Sarajevo',2,'clash','infantry',sarajevo,undefined,'The European Community recognized Bosnia and Herzegovina that day. Earlier violence had already affected several towns.'],
  ['1992-05-22','all','Bosnia and Herzegovina joins the UN','United Nations',null,'UN General Assembly',2,'diplomatic_shift',null,un+'148234/files/A_RES_46_237-EN.pdf'],
  ['1992-06-29','sarajevo','The UN takes responsibility for securing Sarajevo airport','Sarajevo airport',[18.33,43.825],'UN peacekeepers',2,'base','base',peacekeeping,relief],
  ['1992-07-03','sarajevo','An airlift brings relief supplies into besieged Sarajevo','Sarajevo airport',[18.33,43.825],'UNHCR',2,'humanitarian',null,peacekeeping,relief],
  ['1993-04-16','sarajevo','Bosnian Croat forces massacre civilians in Ahmići','Ahmići',[17.84,44.15],'Bosnian Croat forces',2,'clash',null,court+'kupreskic/acjug/en/011023_summary_en.pdf'],
  ['1993-04-16','east','The Security Council declares Srebrenica a safe area','Srebrenica',[19.297,44.107],'UN Security Council',2,'diplomatic_shift',null,un+'164939/files/S_RES_819%281993%29-EN.pdf'],
  ['1994-02-05','sarajevo','Shelling kills 68 people at Markale market','Sarajevo',[18.424,43.86],vrs,1,'artillery','artillery',trial+'#page=4',court+'galic/cis/en/cis_galic_en.pdf#page=4'],
  ['1994-03-18','all','The Washington agreement lays out a Bosniak–Croat federation','Washington, DC',null,'Bosniak and Croat representatives',2,'diplomatic_shift',null,'https://peacemaker.un.org/sites/default/files/document/files/2024/05/declaration20concerning20the20constitution20of20bosnia20and20herzegovina.pdf'],
  ['1995-07-06','east','Bosnian Serb forces attack the Srebrenica enclave','Srebrenica',[19.297,44.107],vrs,1,'clash','armor',trial+'#page=4'],
  ['1995-07-11','east','Bosnian Serb troops enter Srebrenica','Srebrenica',[19.297,44.107],vrs,1,'territorial_capture','infantry',trial+'#page=4',undefined,'Thousands of civilians fled toward the UN base at Potočari.'],
  ['1995-07-12','east','Bosnian Serb forces begin mass killings in the Srebrenica genocide','Srebrenica and surrounding towns',[19.293,44.154],vrs,1,'humanitarian',null,trial+'#page=5',undefined,'Bosnian Serb forces systematically murdered thousands of Bosniak men and boys over the following days.'],
  ['1995-07-13','east','Bosnian Serb forces execute prisoners at Kravica warehouse','Kravica',[19.2,44.23],vrs,1,'humanitarian',null,trial+'#page=5','https://www.icty.org/en/press/seven-senior-bosnian-serb-officials-convicted-srebrenica-crimes'],
  ['1995-08-08','west','Government troops hold Velika Kladuša','Velika Kladuša',[15.81,45.185],state,0,'territorial_capture','infantry','https://www.hrw.org/reports/1996/Croatia.htm',undefined,'By this date, government troops had captured the stronghold of Fikret Abdić’s breakaway administration.'],
  ['1995-08-30','sarajevo','NATO begins air strikes against Bosnian Serb positions','Bosnia and Herzegovina',null,'NATO',2,'airstrike','airforce','https://www.nato.int/en/news-and-events/events/transcripts/1995/08/30/statement-by-the-secretary-general-of-nato'],
  ['1995-09-07','west','The western front runs south of Jajce','Jajce',[17.27,44.34],vrs,1,'map_observation',null,west],
  ['1995-09-13','west','Croatian and Bosnian Croat forces enter Jajce','Jajce',[17.27,44.34],hv,0,'territorial_capture','infantry','https://www.the-independent.com/news/muslim-and-croat-forces-seize-key-serb-towns-1600921.html','https://domovinskirat.hr/2020/09/13/the-liberation-of-jajce-the-pinnacle-of-operation-maestral/'],
  ['1995-10-12','all','A nationwide ceasefire takes effect','Bosnia and Herzegovina',null,'Parties to the ceasefire',2,'ceasefire',null,court+'dragomir_milosevic/tjug/en/071212.pdf#page=28'],
  ['1995-10-20','west','The mapped front now lies north of Mrkonjić Grad','Mrkonjić Grad',[17.083,44.417],hv,0,'map_observation',null,west,undefined,'The map records the position after the October offensive.'],
  ['1995-11-21','all','Negotiators initial the Dayton peace agreement','Dayton, Ohio',null,'Bosnia and Herzegovina, Croatia and Yugoslavia',2,'diplomatic_shift',null,dayton],
  ['1995-12-14','all','Leaders sign the peace agreement in Paris','Paris, France',null,'Bosnia and Herzegovina, Croatia and Yugoslavia',2,'diplomatic_shift',null,dayton]
]
