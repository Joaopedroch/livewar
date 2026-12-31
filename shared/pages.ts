import type {Conflict,WarEvent} from './types'
import {archive,monitored,simulation} from './catalog'
import {atUTC,dateOf} from './time'
import {daysPath,pageInfo,paths,route,site,formPaths} from './routes'
import {countDays,dayCount,timeOf,wall,warYears,type War} from './days'
import wars from '../data/days/wars.json'
import {campaign} from '../data/historical/campaigns'
import cuba from '../public/history/cuba.json'

const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const anchor=(path:string,label:string)=>'<a href="'+escape(path)+'">'+escape(label)+'</a>'
const source=(url:string,title:string)=>/^https?:\/\//i.test(url)?anchor(url,title):escape(title)
function catalog(cs:Conflict[]){
  return '<ul class="directory">'+cs.map(v=>'<li>'+anchor(route(v),v.name)+'</li>').join('')+'</ul>'
}
const intro:Record<string,string>={
  cuba:'The United States and Cuba both reported a strike in Havana on 28 December 2026. The replay follows the US account from the 06:25 UTC order to the 06:57 UTC impact. Flight paths are illustrative. The rationale for the operation and its effects are separate claims.',
  ukraine:'This timeline covers the full-scale Russian invasion of Ukraine from 24 February 2022. The map shows generalized changes in control from dated VIINA estimates. The date on that layer may be earlier than the newest report.',
  venezuela:'The one-day operation in Venezuela is reconstructed from authorization through the reported departure over water. The replay separates estimated times from documented milestones.',
  strait:'A fictional exercise with animated units and shifting control. The scenarios and news reports for Orion Strait are invented.'
}
const names:Record<string,string>={reported:'Reported',disputed:'Disputed',corroborated:'Corroborated',reconstruction:'Reconstructed',candidate:'Preliminary'}
function timeline(events:WarEvent[]){
  return '<ol>'+events.map(e=>{
    const stamp=dateOf(e.timestamp)+(e.precision==='minute'?' · '+atUTC(e.timestamp)+' UTC':'')
    return '<li><time datetime="'+new Date(e.timestamp).toISOString()+'">'+stamp+(e.end&&e.precision==='range'?' – '+dateOf(e.end):'')+'</time> · '+(e.id.startsWith('milestone-')?'Milestone':names[e.status]??'Event')+'<br>'+source(e.source_urls[0]??'',e.title)+(e.summary?'<p>'+escape(e.summary)+'</p>':'')+'</li>'
  }).join('')+'</ol>'
}
const daysHead=()=>countDays(wall(wars as War[])).empty+' of '+dayCount.toLocaleString('en-US')+' days without a war on record'
// The same facts as the wall of days, for readers without JavaScript and for search engines.
function daysText(){
  const all=wars as War[],bands=wall(all),date=(day:number)=>dateOf(timeOf(day))
  const row=(cells:string[],tag='td')=>'<tr>'+cells.map(c=>'<'+tag+'>'+c+'</'+tag+'>').join('')+'</tr>'
  const name=(w:War,last=dayCount)=>w.page&&w.page[1]<=last?anchor(route(w.page[0]),w.name):escape(w.name)
  return '<p>1 January 1914 to 31 December 2025. A war counts from its first day to its last once it reached 1,000 battle deaths in a year. It does not mean fighting on every one of those days.</p>'+
    '<h2>One war for each day</h2><p>Most days have several wars on record. This table names one for each day, so that together they reach from the first day to the last.</p>'+
    '<table>'+row(['War','From','To'],'th')+bands.map(b=>row([b.war?name(b.war,b.to):'No war on record',date(b.from),date(b.to)])).join('')+'</table>'+
    '<h2>All '+all.length+' wars</h2><p>UCDP gives places and sides, not names. LiveWar named the wars after 1945. The list before 1946 is a selection.</p>'+
    '<ul>'+all.map(w=>'<li>'+name(w)+' · On record '+warYears(w)+'<br>'+escape(w.sides)+(w.coded?'<br>Coded as '+escape(w.coded):'')+'<br>'+w.sources.map(([label,url])=>anchor(url,label)).join(' · ')+'</li>').join('')+'</ul>'+
    '<p>1946 to 2025: '+anchor('https://ucdp.uu.se/downloads/','UCDP/PRIO Armed Conflict Dataset 26.1')+', adapted under '+anchor('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')+'. '+anchor('https://github.com/Tokens4Humanity/livewar/blob/main/docs/DATA.md#wall-of-days','How the days are counted')+'.</p>'
}
export function renderPage(html:string,path:string,updates:WarEvent[]=[]){
  const {c,title,desc,address,image}=pageInfo(path)
  const hide=formPaths.includes(path)
  const historical=path==='/archive'||c?.mode==='archive'
  const list=historical?archive:monitored
  const head=c?.name??(hide?'LiveWar email alerts':path==='/archive'?'Historical war archive':path==='/forces'?'Military forces by country':'Global conflict map')
  const entity=c?'WebPage':path==='/'?'WebSite':'CollectionPage'
  const schema={'@context':'https://schema.org','@type':entity,name:title,url:address,inLanguage:'en',description:desc,image,
    ...(c?{about:{'@type':'Thing',name:c.name},isPartOf:{'@type':'WebSite',name:'LiveWar',url:site+'/'}}:{}),
    publisher:{'@type':'Organization',name:'Tokens4Humanity',url:'https://tokens4humanity.com/'}}
  const tags='<title>'+escape(title)+'</title><link rel="canonical" href="'+address+'">'+
    '<meta name="description" content="'+escape(desc)+'"><meta name="robots" content="'+(hide?'noindex,nofollow':'index,follow,max-image-preview:large')+'">'+
    Object.entries({'og:title':title,'og:type':'website','og:description':desc,'og:url':address,'og:image':image,'og:site_name':'LiveWar','twitter:card':'summary_large_image','twitter:title':title,'twitter:description':desc,'twitter:image':image})
      .map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+escape(v)+'">').join('')+
    (hide?'':'<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>')
  const links=[anchor('/','LiveWar'),anchor('/archive','Archive'),anchor('/forces','Forces')]
  if(!historical)links.push(anchor(route(simulation),'Simulation'))
  let body='<main class="reader"><nav>'+links.join(' &nbsp; ')+'</nav><h1>'+escape(path===daysPath?daysHead():head)+'</h1>'
  if(path===daysPath)body+=daysText()
  else if(c){
    body+='<p>'+escape(intro[c.id]??c.subtitle??desc)+'</p><p>'+escape(c.parties.join(' · '))+'</p>'
    body+='<p>'+source(c.source,c.basis)+' · '+dateOf(c.start)+(c.precision==='minute'?' '+atUTC(Date.parse(c.start))+' UTC':'')+(c.end?' to '+dateOf(c.end):'')+'</p>'
    if(c.mode==='archive')body+='<h2>Campaign timeline</h2>'+timeline(campaign(c))
    else if(c.mode==='monitored'){
      if(c.emerging&&c.id==='cuba')body+='<h2>Opening reports</h2>'+timeline(cuba as WarEvent[])
      if(c.history){
        const {milestones,regional}=c.history
        body+='<h2>Historical milestones</h2>'+timeline(milestones)
        if(regional)body+='<p>'+regional.count.toLocaleString('en-US')+' records from 1964 through 1988 from '+anchor(regional.url,'Colombia’s National Centre for Historical Memory')+'.</p>'
      }
      if(c.count&&!c.emerging)body+='<p>'+(c.history?.ucdpCount??c.count).toLocaleString('en-US')+' records in the '+anchor('https://ucdp.uu.se/downloads/','Uppsala Conflict Data Program')+' history, from '+dateOf(c.history?.ucdpFirst??c.firstRecord)+' through '+dateOf(c.last)+(c.attacks?', including '+c.attacks+' attacks on civilians':'')+'. Locations are approximate. Recent reports can be incomplete or disputed.</p>'
      if(c.id==='ukraine')body+='<p>'+anchor('https://github.com/zhukovyuri/VIINA','VIINA 2.0')+' by Yuri Zhukov and Natalie Ayers. '+anchor('/territory/ukraine.json','Download the derived control series')+' under '+anchor('https://opendatacommons.org/licenses/odbl/1-0/','ODbL 1.0')+'.</p>'
      if(updates.length)body+='<h2>Latest developments by day</h2>'+timeline(updates)
    }
    body+='<h2>Explore other conflicts</h2>'+catalog(list.filter(x=>x.id!==c.id).sort((a,b)=>Number(b.region===c.region)-Number(a.region===c.region)).slice(0,7))
  }else if(!hide){
    body+='<p>'+escape(desc)+'</p>'
    if(path==='/forces')body+='<p>Sources: '+anchor('https://www.sipri.org/databases/milex','SIPRI')+' military spending and '+anchor('https://data.worldbank.org/indicator/MS.MIL.TOTL.P1','IISS')+' active personnel via the World Bank, and '+anchor('https://fas.org/initiative/status-world-nuclear-forces/','Federation of American Scientists')+' warhead estimates via '+anchor('https://ourworldindata.org/grapher/nuclear-warhead-stockpiles','Our World in Data')+'.</p>'
    else{
      if(path==='/')body+='<h2>Active conflicts</h2>'+catalog(monitored)
      body+='<h2>Historical replays</h2>'+catalog(archive)
    }
  }else body+='<p>Enable JavaScript to manage verified email preferences.</p>'
  body+='<footer><a class="creator" href="https://tokens4humanity.com/" target="_blank" rel="noopener noreferrer" aria-label="Created by Tokens4Humanity">Created by <span><img src="/tokens.webp" alt="Tokens4Humanity"></span></a></footer></main>'
  return html.replace(/<link rel="canonical"[^>]*>/,'').replace(/<title>[^<]*<\/title>/,()=>tags)
    .replace(/<meta name="description" content="Explore global conflict reports[^>]*>/,'')
    .replace('<div id="root">',()=>'<div id="root"'+(c?' data-theater':path===daysPath?' data-days':'')+'>'+body)
}
export const sitemap='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(path=>'<url><loc>'+site+path+'</loc></url>').join('')+'</urlset>'
export const robots='User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+site+'/sitemap.xml\n'
