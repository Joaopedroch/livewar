import type {Entry} from './pack'
const timeline='https://sahistory.org.za/article/angolan-civil-war-1975-2002-timeline-events'
const south='https://sahistory.org.za/article/battle-cuito-cuanavale-1988'
const un='https://digitallibrary.un.org/record/'
const missions='https://peacekeeping.un.org/sites/default/files/past/'
const humanRights='https://www.hrw.org/reports/archives/africa/ANGOLA94N.htm'
const lusaka='https://www.hrw.org/reports/1999/angola/Angl998-04.htm'
const end=un+'470397/files/S_2002_834-EN.pdf#page=2'
const govt='Angolan government',unita='UNITA',both='Government and UNITA',sa='South Africa'
export const angola:Entry[]=[
  ['1975-11-11','north','The MPLA proclaims independence in Luanda','Luanda',[13.23,-8.84],'MPLA',0,'statement',null,timeline,'https://history.state.gov/milestones/1969-1976/angola','Angola’s rival independence movements were already fighting for power.'],
  ['1975-11-23','central','The FNLA and UNITA announce a rival government','Huambo',[15.74,-12.78],'FNLA and UNITA',1,'statement',null,timeline],
  ['1976-02-08','central','Government forces retake Huambo','Huambo',[15.74,-12.78],govt,0,'territorial_capture','infantry',un+'61024/files/S_16198-EN.pdf#page=10',timeline],
  ['1976-12-01','all','Angola joins the United Nations','United Nations',null,'UN General Assembly',2,'diplomatic_shift',null,un+'199650/files/A_RES_31_44-EN.pdf'],
  ['1978-05-04','south','South African forces attack the camp at Cassinga','Cassinga',[16.09,-15.12],sa,1,'airstrike','airforce',un+'17103/files/A_33_23_Rev.1%5EVol.II%5E-EN.pdf#page=70'],
  ['1981-08-23','south','Angola reports South African air raids on Cahama','Cahama',[14.29,-16.29],sa,1,'airstrike','airforce',un+'51584/files/S_SUPP_1981_3--%5EOR_SC_1981_III%5E-EN.pdf#page=59'],
  ['1984-02-16','all','Angola and South Africa reach a disengagement agreement','Lusaka, Zambia',null,'Angola and South Africa',2,'diplomatic_shift',null,'https://scielo.org.za/pdf/kronos/v37n1/07.pdf#page=12'],
  ['1987-10-03','south','The government offensive stalls at the Lomba River','Lomba River',[20.1,-15.95],'UNITA and South Africa',1,'clash','armor',south,'https://scientiamilitaria.journals.ac.za/pub/article/download/1095/1100#page=3'],
  ['1988-03-23','south','Another attack on the Tumpo positions fails','Cuito Cuanavale',[19.2,-15.17],'UNITA and South Africa',1,'clash','armor',south,'https://scientiamilitaria.journals.ac.za/pub/article/download/1266/1297#page=9'],
  ['1988-12-22','all','Angola, Cuba and South Africa sign regional accords','New York',null,'Angola, Cuba and South Africa',2,'diplomatic_shift',null,missions+'unavem1/UnavemIB.htm'],
  ['1991-05-25','all','Cuba completes its troop withdrawal','Angola',null,'Cuba',0,'troop_movement',null,missions+'unavemi.htm'],
  ['1991-05-31','all','The government and UNITA sign the Bicesse Accords','Lisbon, Portugal',null,both,2,'ceasefire',null,timeline,missions+'unavem_p.htm'],
  ['1992-09-29','all','Voting begins in Angola’s multiparty elections','Angola',null,'Angolan electorate',2,'diplomatic_shift',null,timeline,humanRights,'UNITA disputed the result and fighting resumed.'],
  ['1993-03-07','central','Angola confirms its withdrawal from Huambo','Huambo',[15.74,-12.78],unita,1,'territorial_capture','infantry',un+'197215/files/S_25840-EN.pdf#page=3',humanRights,'Government troops withdrew on 6 March. The next day, the government announced the withdrawal and UNITA reported control.'],
  ['1993-09-15','all','The Security Council votes to restrict arms and fuel supplies to UNITA','United Nations',null,'UN Security Council',2,'diplomatic_shift',null,un+'197326/files/S_RES_864%281993%29-EN.pdf'],
  ['1994-11-06','central','Government troops regain Huambo','Huambo',[15.74,-12.78],govt,0,'territorial_capture','infantry',un+'165974/files/S_1994_1376-EN.pdf#page=3'],
  ['1994-11-20','all','The parties sign the Lusaka Protocol','Lusaka, Zambia',null,both,2,'diplomatic_shift',null,missions+'unavem_p.htm',timeline],
  ['1995-02-08','all','The UN authorizes a new peacekeeping mission','Angola',null,'UN Security Council',2,'diplomatic_shift',null,missions+'unavem_p.htm'],
  ['1997-04-11','north','UNITA joins a national unity government','Luanda',[13.23,-8.84],both,2,'diplomatic_shift',null,lusaka],
  ['1998-12-05','north','President dos Santos calls for an end to the UN mission','Luanda',[13.23,-8.84],govt,0,'statement',null,lusaka,undefined,'The government had just launched a central highlands offensive. UNITA counterattacked.'],
  ['1998-12-26','central','A UN aircraft is shot down near Huambo','Huambo area',[15.75,-12.78],'UN observer mission',2,'humanitarian',null,lusaka],
  ['1999-01-26','north','UNITA takes Mbanza Congo','Mbanza Congo',[14.24,-6.27],unita,1,'territorial_capture','infantry',lusaka],
  ['2002-02-22','south','UNITA leader Jonas Savimbi is killed in combat','Moxico Province',null,govt,0,'clash',null,end,'https://www.refworld.org/reference/annualreport/usdos/2003/en/23081'],
  ['2002-03-20','all','Military delegations open talks in Luena','Luena',[19.9,-11.79],both,2,'diplomatic_shift',null,end],
  ['2002-04-04','north','Government and UNITA commanders sign the ceasefire','Luanda',[13.23,-8.84],both,2,'ceasefire',null,'https://peacemaker.un.org/sites/default/files/document/files/2024/05/angola20luenaagreement28en29.pdf#page=13',end,'The Luena agreement set out a ceasefire and the demobilization of UNITA forces.']
]
