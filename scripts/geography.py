"""Compile Natural Earth vectors for the offline viewer. See docs/DATA.md."""
import geopandas as gp, json, os, subprocess, shapely
from pathlib import Path
src=Path('work/geo')
out=Path('public/maps')
def load(key):
    path=src/(key+'.zip')
    if not path.exists():
        typ='cultural' if any(k in key for k in ['admin','populated','countries']) else 'physical'
        name='10m_admin_0_countries' if key=='countries' else key
        path.parent.mkdir(parents=True,exist_ok=True)
        subprocess.check_call(['curl','-fsSL','--retry','3',f'https://naturalearth.s3.amazonaws.com/10m_{typ}/ne_{name}.zip','-o',str(path)])
    return gp.read_file(path)

def feature(shape,**attrs):
    return {'type':'Feature','properties':attrs,'geometry':json.loads(shapely.to_geojson(shapely.set_precision(shape,.0001,mode='pointwise')))}
def save(name,features):
    (out/(name+'.geojson')).write_text(json.dumps({'type':'FeatureCollection','features':features},separators=(',',':'),ensure_ascii=False))
    print(name,len(features),flush=True)

if __name__=='__main__':
    out.mkdir(parents=True,exist_ok=True)
    countries=load('countries')
    c=[feature(shapely.Point(a.LABEL_X,a.LABEL_Y),name=a.NAME_EN,rank=int(a.LABELRANK),code=a.ISO_A2_EH) for a in countries.itertuples() if a.LABEL_X and a.LABEL_Y]
    save('names',c)
    places=load('10m_populated_places').sort_values(by='POP_MAX',ascending=False)
    cities=[feature(a.geometry,name={'Kiev':'Kyiv','Odessa':'Odesa'}.get(a.NAMEASCII,a.NAMEASCII or a.NAME),capital=bool(a.ADM0CAP),pop=int(a.POP_MAX),rank=float(a.MIN_ZOOM),country=a.ISO_A2) for a in places.itertuples()]
    save('places',cities)
    for name,file,tol in [('borders','10m_admin_0_boundary_lines_land',.027),('coast','10m_coastline',.042),('rivers','10m_rivers_lake_centerlines',.031),('regions','10m_admin_1_states_provinces_lines',.053),('lakes','10m_lakes',.031)]:
        data=load(file)
        if name in ['coast','rivers','lakes']:data=data[data.scalerank<=6]
        lines=[]
        for a in data.itertuples():
            g=a.geometry
            if g is None or g.is_empty:continue
            if name=='coast' and g.length<.23:continue
            if name=='lakes' and g.area<.01:continue
            if name=='rivers' and g.length<.3:continue
            trimmed=g.simplify(tol,preserve_topology=name=='lakes')
            if not trimmed.is_empty:lines.append(feature(trimmed))
        save(name,lines)
    # Exact coastline of the archive and training regions.
    land=load('10m_land')
    for key,bounds in [('strait',(7.1,38.2,11.44,43.53)),('falklands',(-62.25,-53.12,-57.2,-50.6))]:
        clip=shapely.box(*bounds)
        polys=[feature(p.simplify(.0015)) for g in land.geometry if g.intersects(clip) for p in shapely.get_parts(g.intersection(clip)) if p.area>.00001]
        save(key,polys)

