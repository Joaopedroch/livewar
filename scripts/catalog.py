"""Refresh LiveWar's event index. Standard library only, no API key or private data.
The candidate releases are provisional. Keep attribution and list surveillance gaps.
"""
import csv, io, zipfile, re, json, glob, math, sys, datetime as dt, collections, subprocess
from pathlib import Path
day=dt.date.fromisoformat
base=Path('work/ucdp')
base.mkdir(parents=True,exist_ok=True)
target=Path('public/history')
target.mkdir(parents=True,exist_ok=True)
source='https://ucdp.uu.se/downloads/'
def cached(name,path):
    f=base/name
    if not f.exists():subprocess.check_call(['curl','-fsSL','--retry','3',source+path,'-o',str(f)])
    if name.endswith('.zip'):
        z=zipfile.ZipFile(f)
        infile=io.TextIOWrapper(z.open(next(n for n in z.namelist() if n.lower().endswith('.csv'))),encoding='utf-8-sig')
    else:infile=f.open(encoding='utf-8-sig')
    with infile:yield from csv.DictReader(infile)
def write(path,d):
    Path(path).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def clean(s):
    return s.replace('Government of ','').replace(' (Soviet Union)','').replace(' (North Yemen)','').replace(' (Burma)','').replace(' (Zaire)','').replace('United States of America','United States').strip()
def event_type(s):
    # Rough historical categories only for headlines that explicitly name them.
    s=s.lower()
    for i,words in enumerate((r'\b(air ?strikes?|air raids?|airstrikes?|aerial bombardment|air strike[s]?)\b',r'\b(shelling|artillery|mortar|shelled)\b',r'\b(drone|drones|uavs?)\b',r'\b(naval|warship|navy|destroyer)\b',r'\b(seized|captured|recaptured|retook)\b'),1):
        if re.search(words,s):return i
    return 0
def readrows():
    yield from cached('ged.zip','ged/ged261-csv.zip')
    for v in ['26_01_26_09','26_0_10','26_0_11']:
        yield from cached(v+'.csv','candidateged/GEDEvent_v'+v+'.csv')
def make():
    prio={a['conflict_id']:a for a in cached('prio.zip','ucdpprio/ucdp-prio-acd-261-csv.zip')}
    theaters=[]
    bycode={}
    data=collections.defaultdict(list)
    above=collections.defaultdict(lambda:[0,'','',0])
    for line in Path('data/conflicts/theaters.tsv').read_text().splitlines():
        if line.startswith('#') or not line:continue
        slug,name,label,flags,region,x,y,z,actors,codes,date,url,terms=line.split('|')
        codes=codes.split(',')
        for cid in codes:
            assert cid not in bycode
            bycode[cid]=slug
        basis='Documented episode' if date else 'UCDP episode threshold'
        if slug=='mexico':basis='Operation Michoacán'
        if slug=='ecuador':basis='Executive Decree 111'
        if slug=='lebanon':basis='Renewed cross-border fire'
        if slug=='iran-war':basis='US and Israeli strikes on Iran'
        if slug=='ukraine':basis='Full-scale invasion'
        if slug=='myanmar':basis='Military takeover'
        if slug=='gaza':basis='First reported attack'
        precision='minute' if 'T' in date else 'day'
        if not date and codes[0] in prio and codes[0].isdigit():
            row=prio[codes[0]]
            date=row['start_date2']
            if int(row['start_prec2'])>1:precision='approximate'
        theaters.append(dict(id=slug,name=name,label=label,flags=flags.split(','),region=region,center=[float(x),float(y)],zoom=float(z),parties=actors.split(';'),ids=codes,start=date,precision=precision,basis=basis,source=url or source,keywords=terms.split(','),mode='monitored'))
    byid={c['id']:c for c in theaters}
    seen=set()
    cutoff=day('2026-11-30')
    for a in readrows():
        if a['id'] in seen:continue
        seen.add(a['id'])
        kind=a['type_of_violence']
        if kind=='3':continue
        code=a['conflict_new_id']
        if a['conflict_name'].startswith('XXX'):code=a['conflict_name'].split(' ')[0]
        if kind=='2':code='#'+a['country']
        date=a['date_start'][:10]
        if date>str(cutoff):continue
        if date>='2026-01-01':
            stat=above[code]
            stat[0]+=int(a['best'])
            stat[1]=max(stat[1],date)
            stat[2]=clean(a['country'] if code[0] in ['X','#'] else a['conflict_name'])
            stat[3]+=1
        slug=bycode.get(code)
        if not slug:continue
        start=byid[slug]['start']
        if start and date<start[:10]:continue
        if not start and date<'2026-01-01':continue
        try:x,y=float(a['longitude']),float(a['latitude'])
        except:continue
        region=clean(a['adm_1'] or a['country'])
        if region in ('','NA'):region=clean(a['country'])
        region=region.split(';')[0]
        actors=' · '.join(clean(v).split(';')[0] for v in [a['side_a'],a['side_b']] if not v.startswith('XXX'))
        if not actors:actors='Attribution pending'
        sources=' · '.join(list(dict.fromkeys(q.strip() for q in a['source_office'].split(';') if q.strip()))[:2])[:95]
        # Never publish precise units from reports. Round even the most accurate event cells.
        p=int(a['where_prec'] or '0')
        step=.25 if p in (1,2) else .5 if p==3 else 1
        km=25 if step==.25 else 55 if step==.5 else 110 if p==4 else 220
        pos=round(x/step)*step,round(y/step)*step
        data[slug].append([date,*pos,region,event_type(a['source_headline']),actors,km,int(a['id']),sources,int(a['date_prec'] or 1),a['date_end'][:10],min(16,int(a['number_of_sources'] or '1'))])
    for c in theaters:
        slug=c['id']
        r=sorted(data[slug])
        assert r,slug
        if not c['start']:
            c.update(start=r[0][0],precision='day',basis='First 2026 candidate record')
        start=day(c['start'][:10])
        c['start']+=(':00Z' if 'T' in c['start'] else 'T00:00:00Z')
        c['last']=r[-1][0]
        c['firstRecord']=r[0][0]
        c['count']=len(r)
        c['asOf']=str(cutoff)
        points=[0]*60
        counts=[0]*60
        units=[0]*6
        strings={}
        rows=[]
        def intern(s):
            if s not in strings:strings[s]=len(strings)
            return strings[s]
        for date,x,y,reg,what,who,km,eid,sources,prec,end,amount in r:
            ago=(cutoff-day(date)).days
            if 0<=ago<60:
                points[59-ago]+=1
                counts[59-ago]+=amount
                if ago<30:units[what]+=1
            rows.append([(day(date)-start).days,x,y,intern(reg),what,intern(who),km,eid,intern(sources),prec,max(0,(day(end)-day(date)).days) if end else 0])
        c.update(trend=points,mentions=counts,types=units)
        write(target/(slug+'.json'),{'names':list(strings),'rows':rows})
        print(slug,len(rows),c['start'][:10],r[-1][0])
    from colombia import extend_colombia
    extend_colombia()
    gaps=[]
    for cid,(total,last,label,count) in sorted(above.items()):
        if cid in bycode or total<25 or cid=='277':continue  # 3 Jan Venezuela operation is archived separately
        # Uncoded candidates and separate non-state categories are retained in the coverage log.
        reason='No Sep–Nov record' if last<'2026-09-01' else 'Non-state series' if cid.startswith('#') else 'Coding pending' if cid.startswith('X') else 'Needs review'
        gaps.append(dict(id=cid,label=label,last=last,count=count,reason=reason))
        if reason=='Needs review':print('REVIEW',cid,label)
    write('data/conflicts/catalog.json',theaters)
    write('public/history/coverage.json',dict(through=str(cutoff),unresolved=gaps,archived={"277":"venezuela"}))
if __name__=='__main__':make()

