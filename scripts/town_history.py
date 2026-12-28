"""Download selected PUBLIC map revisions for the town-control estimates.

Only text is read from the MediaWiki API. No Lua is evaluated. Raw revisions
stay in work/. The published, generalized database is CC BY-SA 4.0.
"""
import json, time, urllib.parse, subprocess, sys
from pathlib import Path
from datetime import datetime
folder=Path('work/map-revisions')
folder.mkdir(exist_ok=True,parents=True)
modules={
 'gaza':('Israeli-Palestinian conflict',2023),
 'lebanon':('Lebanese insurgency',2023),
 'ethiopia':('Ethiopian wars and insurgencies',2020),
 'myanmar':('Myanmar Civil War',2021),
 'mozambique':('Insurgency in Mozambique',2019),
 'nigeria':('Nigerian insurgency',2015),
 'mali':('Mali War',2015),
 'somalia':('Somali Civil War',2015),
 'car':('Central African Republic Civil War',2017),
 'yemen':('Yemeni Civil War',2014),
 'iraq':('Iraqi insurgency',2014),
 'syria':('Syrian Civil War',2013)
}
end='2026-12-27T23:59:59Z'
last=0
def read(action):
    global last
    url='https://en.wikipedia.org/w/api.php?'+urllib.parse.urlencode(dict(format='json',formatversion=2,action='query',maxlag=5,**action))
    for tries in range(4):
        time.sleep(max(0,last+1.6-time.monotonic()))
        last=time.monotonic()
        r=subprocess.run(['curl','-fsSL','--compressed','--max-time','35','-A','LiveWar-geography/0.1 (https://github.com/Tokens4Humanity; public map history research)',url],capture_output=True,encoding='utf-8')
        if r.returncode:
            if '429' in r.stderr:time.sleep(65)
            time.sleep(3*(2**tries));continue
        parsed=json.loads(r.stdout)
        if 'error' not in parsed:return parsed['query']['pages'][0]
        if parsed['error']['code']!='maxlag':raise ValueError(parsed['error']['code'])
        time.sleep(5*(2**tries))
    raise RuntimeError('No response for '+action['titles'])
def get(slug,name,cutoff):
    target=folder/(slug+'-'+cutoff[:10]+'.json')
    if target.exists():return
    title='Module:'+name+' detailed map'
    page=read(dict(titles=title,prop='revisions',rvprop='timestamp|ids|content',rvslots='main',rvlimit=1,rvstart=cutoff))
    rev=page.get('revisions',[None])[0]
    if rev:
        row={'timestamp':rev['timestamp'],'title':title,'id':rev['revid'],'body':rev['slots']['main']['content']}
        print(slug,cutoff[:10],row['timestamp'],len(row['body']),flush=True)
    else:
        row=None;print('No data',slug,cutoff[:10],flush=True)
    target.write_text(json.dumps(row,ensure_ascii=False))
if __name__=='__main__':
    chosen=set(sys.argv[1:]) or set(modules)
    errors=[]
    for year in range(2026,2012,-1):
        for month in [12,9,6,3]:
            for slug,(name,first) in modules.items():
                if slug not in chosen or year<first:continue
                if year==2023 and month<12 and slug in ('lebanon','gaza'):continue
                if month not in ([12,9,6,3] if year>=2022 or slug in ('iraq','syria','yemen') else [6,12]):continue
                when=min(f'{year}-{month:02}-28T23:59:59Z',end)
                try:get(slug,name,when)
                except Exception as exc:
                    errors.append((slug,when,str(exc)));print('ERROR',errors[-1],flush=True)
                    if len(errors)>=5:raise
    print('Unresolved',errors,flush=True)

