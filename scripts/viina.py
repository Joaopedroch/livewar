"""Compile an independent, downloadable ODbL database of generalized Ukraine
control snapshots. Dates without a coded observation never generate a front.
Dependencies: shapely>=2.1, geopandas. See docs/DATA.md for attribution.
"""
import json, os, zipfile, subprocess, datetime, collections
import geopandas, shapely, numpy
from pathlib import Path
src=Path('work/viina')
src.mkdir(parents=True,exist_ok=True)
dst=Path('public/territory')
dst.mkdir(exist_ok=True,parents=True)
def need(name,url):
    f=src/name
    if not f.exists():subprocess.check_call(['curl','-fsSL','--retry','3',url,'-o',str(f)])
    return f
places=geopandas.read_file(need('places.geojson','https://raw.githubusercontent.com/zhukovyuri/VIINA/main/Data/gn_UA_tess.geojson'))
geoms=shapely.make_valid(places.geometry.to_numpy())
pos={int(float(k)):i for i,k in enumerate(places.geonameid)}
def dissolve(seq):
    a=shapely.coverage_union_all(seq)
    if not a.is_valid:a=shapely.union_all(seq,grid_size=.00001)
    return a
def polys(shape,tol=.03):
    keep=[p for p in shapely.get_parts(shape) if p.geom_type=='Polygon' and p.area>.004]
    if not keep:return shapely.Polygon()
    a=shapely.MultiPolygon(keep).simplify(tol,preserve_topology=True)
    return shapely.set_precision(a,.002)
def feature(g,side,label):
    return {'type':'Feature','properties':{'side':side,'label':label},'geometry':json.loads(shapely.to_geojson(g))}
print('Read',len(geoms),'tessellated places',flush=True)
boundary=dissolve(geoms)
border=boundary.boundary.simplify(.009).buffer(.018)
print('Assembled country extent',boundary.area,flush=True)
series=[]
for year in range(2022,2027):
    file=need(str(year)+'.zip',f'https://media.githubusercontent.com/media/zhukovyuri/VIINA/main/Data/control_latest_{year}.zip')
    dates=set()
    dt=datetime.date(year,1,1) if year>2022 else datetime.date(2022,2,24)
    while dt.year==year:
        if dt.day in (1,15) or (year==2022 and dt.month in (2,3,4,9,10,11) and dt.weekday()==3):
            dates.add(dt.strftime('%Y%m%d').encode())
        dt+=datetime.timedelta(days=1)
    dates.update([b'20220224',b'20220912',b'20221112',b'20261227'])
    cache=src/(str(year)+'-status.json')
    if not cache.exists():
        records=collections.defaultdict(lambda:[[],[],0])
        with zipfile.ZipFile(file) as z, z.open(z.namelist()[0]) as x:
            header=next(x).strip().split(b',')
            status=header.index(b'status')
            for line in x:
                k,d,other=line.split(b',',2)
                if d not in dates:continue
                if int(float(k)) not in pos:continue
                v=other.split(b',')[status-2]
                rec=records[d.decode()]
                rec[2]+=1
                if v==b'UA':continue
                if v in [b'RU',b'CONTESTED']:rec[0 if v==b'RU' else 1].append(pos[int(float(k))])
        cache.write_text(json.dumps(records))
    records=json.loads(cache.read_text())
    for k,(occupied,contested,count) in sorted(records.items()):
        if count<len(geoms)*.88 or not occupied:continue
        d=datetime.datetime.strptime(k,'%Y%m%d').date()
        if d<datetime.date(2022,2,24):continue
        shape=dissolve(geoms[occupied])
        parts=[feature(polys(shape,.036),1,'Russian control')]
        if contested:
            disputed=polys(dissolve(geoms[contested]),.022)
            if not disputed.is_empty:parts.append(feature(disputed,2,'Contested'))
        fr=shape.boundary.simplify(.012).difference(border)
        lines=[list(p.simplify(.032).coords) for p in shapely.get_parts(fr) if p.geom_type=='LineString' and p.length>.097]
        if lines:parts.append(feature(shapely.set_precision(shapely.MultiLineString(lines),.002),-1,'Approximate front'))
        series.append({'date':str(d),'features':parts})
    print(year,len(series),str(d),flush=True)
obj={'license':'ODbL-1.0','source':'https://github.com/zhukovyuri/VIINA','attribution':'Zhukov, Yuri and Natalie Ayers (2023). VIINA 2.0. Georgetown University. Retrieved 28 December 2026. Tessellations dissolved by status and generalized for regional display by LiveWar.','base':feature(polys(boundary,.033),0,'Ukraine, reference area'),'snapshots':series}
(dst/'ukraine.json').write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False))

