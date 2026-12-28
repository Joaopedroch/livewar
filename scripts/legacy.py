"""Build the separate historical sector overlays. Run from the repository root.
Reference numbers resolve to individual maps in data/historical/atlas.json.
All lines below are hand generalized, in longitude / latitude. Sector shading
is limited to the vicinity of the documented line, not country-wide control.
Only the supplied observations are replayed. No time interpolation.
"""
from pathlib import Path
import math,json
import shapely as sh
from shapely import affinity as af
from geography import load

out=Path('public/territory')
out.mkdir(exist_ok=True,parents=True)
sheets=json.loads(Path('data/historical/atlas.json').read_text())
atlas='https://dhc.westpoint.edu/atlases/'
army='https://www.govinfo.gov/content/pkg/GOVPUB-D114-PURL-gpo247397/pdf/GOVPUB-D114-PURL-gpo247397.pdf#page='
south='https://www.govinfo.gov/content/pkg/GOVPUB-D114-PURL-gpo82049/pdf/GOVPUB-D114-PURL-gpo82049.pdf#page='
terrain=load('10m_land')
LAND=sh.union_all(terrain.geometry.clip_by_rect(-12,23,57,65)).simplify(.019)
series={'ww1':[],'ww2':[],'vietnam':[]}
def parts(g):
    if g.is_empty:return
    if hasattr(g,'geoms'):
        for p in g.geoms:yield from parts(p)
    else:yield g

def geometry(shape):
    return json.loads(sh.to_geojson(sh.set_precision(shape,.001)))

def feature(geom,index,name):
    multi=sh.MultiLineString if index==-1 else sh.MultiPolygon
    shapes=[s for s in parts(sh.make_valid(geom)) if (s.geom_type=='LineString' and s.length>.003 if index==-1 else s.geom_type=='Polygon' and s.area>.00001)]
    if not shapes:return None
    final=geometry(multi(shapes))
    if not final['coordinates']:return None
    return dict(type='Feature',geometry=final,properties={'side':index,'label':name})

def insert(pack,when,where,ref,caption,features,end=None):
    f=dict(date=when+'T00:00:00Z',label=caption,theater=where,features=[g for g in features if g],
           url=sheets[str(ref)] if isinstance(ref,int) else ref)
    if end:f['until']=end+'T00:00:00Z'
    series[pack].append(f)

def band(pack,region,day,sheet,title,path,width=65,left=1,until=None,labels=None,mask=None,legend='Frontline'):
    """A narrow context area on either side of the observed front.
    Transform to an approximate local km grid to give both sides equal depth.
    The hard side boundary is the observed line. The outer edge only limits shading.
    """
    terrain=LAND if mask is None else mask
    labels=labels or ('Allies','Central Powers' if pack=='ww1' else 'Axis')
    path=sh.LineString(path)
    center=path.centroid
    lat=111.2
    lng=lat*math.cos(math.radians(center.y))
    line=af.scale(path,lng,lat,origin=center)
    band=line.buffer(width,cap_style='flat',join_style='round',quad_segs=5)
    # Split the band at the front. Overlapping buffers at a salient never
    # produce two simultaneous control claims.
    forward=line.buffer(width,single_sided=True,quad_segs=5).intersection(band)
    back=line.buffer(-width,single_sided=True,quad_segs=5).difference(forward).intersection(band)
    to_map=lambda area:af.scale(area,1/lng,1/lat,origin=center).intersection(terrain).simplify(.007)
    # Keep a single polygon per side for the downloadable observation.
    # The map renders an inner tint plus progressively fainter outer bands.
    pieces=[]
    tint=[]
    for area,side in [(forward,left),(back,1-left)]:
        obj=feature(to_map(area),side,labels[side])
        if obj:
            obj['properties']['contextKm']=width
            pieces.append(obj)
            for fraction in (.9,.8,.7,.6,.5,.4,.3,.2,.1):
                ribbon=feature(to_map(area.intersection(line.buffer(width*fraction,quad_segs=5))),side,labels[side])
                if ribbon:
                    ribbon['properties']['contextKm']=round(width*fraction,2)
                    tint.append(ribbon)
    pieces.append(feature(path.intersection(terrain),-1,legend))
    insert(pack,day,region,sheet,title,pieces,until)
    series[pack][-1]['tint']=tint

def war_one():
    west=lambda *args,**kwargs:band('ww1','west',*args,**kwargs)
    east=lambda *args,**kwargs:band('ww1','east',*args,left=0,**kwargs)
    italy=lambda *args,**kwargs:band('ww1','south',*args,**kwargs)
    levant=lambda *args,**kwargs:band('ww1','middle',*args,**kwargs)
    # The border between Serbia and Austria-Hungary before the first crossing.
    italy('1914-07-28',520,'Austro-Serbian border',[(19.43,43.58),(19.35,44),(19.15,44.22),(19.33,44.55),(19.34,44.88),(19.76,44.95),(20.28,44.82),(20.45,44.82),(20.78,44.65),(21.37,44.78),(21.67,44.62),(22.25,44.7),(22.59,44.6)],36,until='1914-08-12',labels=['Serbia','Austria-Hungary'],legend='Border')
    west('1914-08-23',494,'Mons and the Sambre',[(3.46,50.51),(3.96,50.45),(4.39,50.39),(4.84,50.41),(4.91,50.21),(5.15,49.93),(5.47,49.7),(5.81,49.56),(6.1,49.43)],47)
    west('1914-08-30',495,'Retreat across Picardy',[(2.46,49.93),(2.72,49.86),(3.14,49.94),(3.53,49.89),(3.7,49.77),(4.22,49.69),(4.72,49.64),(4.9,49.43),(5.26,49.26),(5.48,49.45),(5.94,49.36)],50)
    # The same plate projection is used for the Marne, trench front and 1918.
    vosges=[(6.11,48.91),(6.37,48.86),(6.81,48.54),(7.04,48.32),(7.09,48.01),(7.16,47.79),(7.18,47.5)]
    verdun=[(4.01,49.29),(4.47,49.21),(4.9,49.21),(5.33,49.3),(5.53,49.28),(5.69,49.16),(5.55,48.92),(5.79,48.9),*vosges]
    west('1914-09-05',496,'At the Marne',[(2.81,49.15),(3.05,48.83),(3.12,48.66),(3.45,48.72),(3.84,48.8),(4.18,48.83),(4.41,48.76),(4.86,48.81),(5.12,49.04),(5.3,49.19),(5.5,49.27),(5.74,49.09),*vosges],53)
    west('1914-09-12',498,'Withdrawal to the Aisne',[(2.69,49.67),(2.94,49.51),(3.22,49.41),(3.6,49.48),(3.84,49.36),*verdun],52)
    yser=[(2.72,51.25),(2.77,51.13),(2.84,50.98),(2.98,50.9),(3,50.8),(2.88,50.75),(2.77,50.6),(2.82,50.46),(2.8,50.34)]
    west('1914-11-22',498,'From the Yser to the Vosges',yser+[(2.73,50.12),(2.83,50),(2.77,49.74),(2.93,49.56),(3.22,49.43),(3.58,49.46),(3.87,49.35)]+verdun,60)
    west('1915-01-01',499,'Western trench lines',yser+[(2.75,50.18),(2.66,50),(2.78,49.88),(2.76,49.69),(2.91,49.55),(3.21,49.44),(3.5,49.45),(3.73,49.46)]+verdun,60)
    west('1916-07-01',501,'The Somme sector',[(2.59,50.14),(2.65,50.13),(2.65,50.08),(2.69,50.01),(2.72,49.96),(2.78,49.93),(2.8,49.91),(2.78,49.86),(2.8,49.8)],22)
    hind=yser+[(2.91,50.26),(3.08,50.18),(3.16,50.04),(3.17,49.86),(3.29,49.72),(3.34,49.57),(3.51,49.5),(3.78,49.46)]
    west('1917-04-05',504,'Hindenburg Line',hind+verdun,61)
    west('1918-03-20',506,'Before the spring offensive',hind+verdun,61)
    spring=[(2.74,50.33),(2.8,50.2),(2.69,50.1),(2.58,49.97),(2.48,49.87),(2.5,49.69),(2.63,49.62),(2.98,49.55),(3.24,49.59)]
    west('1918-04-04',506,'Advance toward Amiens',yser[:-1]+spring+[(3.34,49.49),(3.7,49.48)]+verdun,65)
    flanders=[(2.71,51.25),(2.77,51.13),(2.84,50.98),(2.93,50.87),(2.78,50.79),(2.59,50.72),(2.46,50.65),(2.61,50.57),(2.74,50.55),(2.83,50.45)]
    west('1918-04-29',506,'Flanders and the Lys',flanders+spring+[(3.36,49.48),(3.68,49.46)]+verdun,65)
    west('1918-06-11',506,'The Marne salient',flanders+spring[:-2]+[(2.8,49.52),(3.04,49.44),(3.19,49.38),(3.21,49.13),(3.4,49.04),(3.64,49.08),(3.91,49.17)]+verdun,65)
    west('1918-07-18',506,'Maximum German advance',flanders+spring[:-2]+[(2.8,49.52),(3.04,49.44),(3.19,49.38),(3.21,49.13),(3.4,49.03),(3.63,49),(3.88,49.09),(4.02,49.24),(4.17,49.18),(4.43,49.16)]+verdun[2:],65)
    west('1918-08-06',509,'Allies retake the Marne salient',flanders+spring[:-2]+[(2.9,49.51),(3.29,49.44),(3.63,49.36),(3.83,49.32)]+verdun,65)
    west('1918-09-25',511,'Advance to the Hindenburg Line',yser[:-1]+[(2.94,50.32),(3.14,50.23),(3.24,49.88),(3.28,49.71),(3.44,49.52),(3.7,49.47),(4.04,49.28),(4.58,49.18),(4.95,49.17),(5.44,49.28),(5.71,49.24),(5.83,49.02),*vosges],62)
    west('1918-11-11',511,'Line at the armistice',[(3.82,51.37),(3.75,51.11),(3.6,51.04),(3.7,50.93),(3.93,50.62),(3.96,50.45),(4.26,50.33),(4.4,50.03),(4.64,49.96),(4.77,49.81),(4.99,49.79),(5.17,49.61),(5.47,49.53),(5.78,49.45),(5.99,49.07),*vosges],59)
    # Eastern front: Galicia and the retreat from Russian Poland.
    east('1914-09-26',516,'Galician front',[(20.64,49.99),(20.93,49.89),(21.47,49.73),(22.06,49.52),(22.64,49.2),(23.16,48.94)],56,until='1914-11-01')
    east('1915-05-01',519,'Before Gorlice–Tarnów',[(21.13,54.94),(21.98,54.53),(22.96,54.35),(23.07,53.79),(22.79,53.53),(21.16,53.14),(20.01,52.95),(19.75,52.55),(20.22,52.14),(20.38,51.09),(20.66,50.22),(21.09,49.71),(22.21,49.26),(23.49,48.8),(25.7,48.44)],77)
    east('1915-08-15',519,'Withdrawal from Warsaw',[(23.52,55.25),(23.75,54.51),(23.22,53.62),(22.6,53.15),(22.95,52.64),(23.46,51.92),(23.22,51.33),(23.96,50.92),(24.17,50.2),(24.8,49.12),(25.7,48.44)],87)
    north=[(24.34,56.99),(24.54,56.74),(25.54,56.56),(26.53,55.88),(26.52,55.28),(26.08,54.21),(26.07,53.05),(26.28,52.18),(26.05,51.86)]
    east('1915-09-30',519,'Eastern front stabilizes',north+[(26.14,51.34),(25.79,50.69),(25.62,49.55),(25.76,48.66),(25.98,48.26)],84)
    east('1916-06-04',523,'Before the Brusilov offensive',north[-3:]+[(26.1,51.12),(25.85,50.7),(25.65,50.3),(25.57,49.57),(25.63,48.91),(25.92,48.36)],62)
    east('1916-09-20',523,'Russian gains in Galicia',[(26.24,52.27),(25.57,51.98),(25.17,51.62),(24.83,51.27),(24.63,50.86),(24.99,50.49),(25.22,49.99),(25.1,49.42),(24.87,49.02),(24.61,48.34),(24.54,47.98)],64)
    east('1917-12-15',529,'Eastern armistice',north[1:]+[(25.7,51.01),(25.1,50.79),(25.12,49.65),(25.47,48.53),(26.45,47.5),(27.28,46.84),(27.44,45.9),(28.92,45.53)],77,until='1918-02-18')
    # Italian front from the Alps to the Adriatic.
    isonzo=[(12.14,46.55),(12.48,46.62),(12.74,46.58),(13.11,46.55),(13.45,46.41),(13.62,46.27),(13.65,46.08),(13.65,45.94),(13.56,45.79),(13.62,45.67)]
    italy('1917-10-24',503,'Isonzo front at Caporetto',isonzo,34)
    italy('1917-11-04',503,'Retreat to the Tagliamento',[(11.79,46.2),(12.31,46.37),(12.68,46.36),(12.97,46.31),(13.03,46.07),(12.97,45.84),(13.11,45.61)],38)
    piave=[(11.13,45.86),(11.49,45.88),(11.73,45.87),(11.91,45.91),(12.07,45.83),(12.28,45.87),(12.38,45.78),(12.58,45.66),(12.73,45.51)]
    italy('1917-11-12',503,'Piave line',piave,37)
    italy('1918-10-24',508,'Vittorio Veneto opens',piave,37)
    italy('1918-11-04',508,'Italy advances to the armistice',[(11,46.36),(11.43,46.36),(11.73,46.25),(11.87,46.37),(12.24,46.34),(12.56,46.29),(12.94,46.44),(13.43,46.36),(13.55,46.14),(13.45,45.96),(13.38,45.66)],33)
    levant('1917-10-31',537,'Gaza to Beersheba at dawn',[(34.39,31.54),(34.46,31.48),(34.57,31.4),(34.72,31.38),(34.72,31.24),(34.83,31.21),(34.89,31.26)],16)
    levant('1917-12-30',537,'Beyond Jerusalem',[(34.66,32.24),(34.86,32.18),(35.14,32.02),(35.3,31.97),(35.35,31.83),(35.32,31.68)],22,until='1918-02-20')
    levant('1918-09-19',538,'Sharon and the Jordan valley',[(34.75,32.33),(34.97,32.21),(35.23,32.1),(35.39,32.01),(35.56,32.03),(35.59,31.86)],24)
    levant('1918-09-25',538,'After Megiddo',[(35.01,32.94),(35.25,32.9),(35.57,32.83),(35.77,32.74),(35.88,32.44),(35.96,32.08)],24,until='1918-10-01')

def war_two():
    east=lambda *args,**kwargs:band('ww2','east',*args,left=0,**kwargs)
    west=lambda *args,**kwargs:band('ww2','west',*args,**kwargs)
    med=lambda *args,**kwargs:band('ww2','med',*args,**kwargs)
    east('1939-09-01',556,'Polish western frontier',[(17.9,54.86),(17.71,54.44),(17.38,54.12),(17.37,53.79),(17.13,53.46),(16.67,53.17),(15.92,52.74),(15.86,52.41),(16.1,52.14),(16.28,51.83),(16.85,51.59),(17.54,51.39),(17.87,51.19),(18.18,51.1),(18.47,50.67),(18.78,50.46),(18.75,50.18),(18.31,50)],43,labels=['Poland','Germany'],legend='Border')
    east('1939-09-14',558,'German advance to the Bzura',[(19.46,52.76),(19.65,52.52),(19.28,52.31),(19.51,52.1),(20.07,52.12),(20.36,52.24),(20.78,52.17),(21,52.04)],28,labels=['Poland','Germany'],until='1939-09-17')
    west('1940-05-10',563,'From the Rhine to Luxembourg',[(6.83,52.42),(6.75,52.18),(6.14,51.84),(6.08,51.55),(6.12,51.16),(5.99,51),(6.07,50.73),(6.31,50.57),(6.24,50.22),(6.14,49.94),(6.44,49.8),(6.35,49.5)],66,legend='Border')
    west('1940-05-16',563,'The Meuse crossings',[(4.39,51.23),(4.54,51.02),(4.63,50.78),(4.72,50.47),(4.43,50.29),(4.03,50.06),(3.97,49.91),(4.24,49.75),(4.86,49.57),(5.21,49.54),(5.75,49.44)],63)
    west('1940-05-21',564,'Breakthrough to the Channel',[(1.36,50.19),(1.83,50.1),(2.28,49.92),(2.69,49.94),(3.06,49.87),(3.37,49.66),(3.55,49.44),(4.13,49.43),(4.67,49.48),(5.14,49.53)],34)
    west('1940-06-04',565,'Somme and Aisne line',[(1.36,50.13),(1.77,50.05),(2.21,49.84),(2.65,49.91),(2.99,49.82),(3.16,49.67),(3.34,49.62),(3.59,49.44),(4.21,49.45),(4.74,49.5),(5.18,49.54),(5.78,49.46),(6.28,49.49)],87)
    west('1940-06-12',566,'German advance toward Paris',[(.13,49.48),(.82,49.34),(1.45,49.13),(1.97,49.08),(2.49,49.08),(2.88,49.12),(3.43,49.03),(3.91,48.95),(4.27,48.96),(4.68,49),(5.21,49.14),(5.9,49.3)],70,until='1940-06-14')
    # The armistice line was an administrative partition, not a combat front.
    demarc=[(-1.282,43.109),(-1.05,43.47),(-.49,43.89),(-.38,44.1),(.2,44.59),(-.24,44.91),(.23,45.71),(.67,46.02),(.77,46.6),(1,47.13),(1.2,47.33),(1.72,47.35),(2.06,47.22),(2.5,46.72),(3.32,46.56),(4.28,46.43),(4.85,46.78),(5.49,47.09),(5.74,46.77),(6.06,46.34)]
    insert('ww2','1940-06-25','west','https://www.cheminsdememoire.gouv.fr/sites/default/files/editeur/MC07.pdf#page=2','French demarcation line',[feature(sh.LineString(demarc),-1,'Demarcation')],'1942-11-11')
    # Axis advance east, then Soviet counteroffensives west.
    east('1941-06-22',574,'Opening of Barbarossa',[(21.05,56.09),(21.2,55.25),(22.91,54.35),(22.73,53.93),(21.85,53.49),(21.68,53.07),(22.22,52.71),(23.16,52.33),(23.7,52.05),(23.65,51.04),(24.17,50.46),(23.07,50.22),(22.74,49.81),(22.51,49.33),(23.31,48.75),(24.93,47.94),(25.6,48),(26.42,48.24),(27.41,47.37),(28.18,46.67),(28.19,45.5),(29.62,45.28)],98)
    baltic=[(29.5,59.86),(30.19,59.76),(31.1,59.84),(31.86,59.21),(31.35,58.43),(31.52,57.82),(32.5,57.58)]
    east('1941-08-25',574,'Baltic to the Dnipro',[(26.59,59.63),(27.23,59.24),(29.3,59.36),(30.7,59.05),(31.21,58.45),(31.27,57.51),(30.49,56.43),(31.9,55.83),(32.82,55.04),(33.01,54.36),(32.01,53.61),(31.6,52.62),(30.26,51.49),(30.05,50.51),(30.4,49.72),(32.38,49.34),(34.63,48.48),(35.12,48.14),(34.25,47.52),(33.26,46.82),(32.34,46.55)],134)
    east('1941-12-05',575,'Approaches to Moscow',baltic+[(33.46,57.46),(34.92,57.1),(36.61,56.61),(37.38,56.18),(36.93,55.62),(36.5,54.9),(37.74,54.03),(38.2,54.24),(38.99,54.1),(38.48,53.14),(37,52.32),(36.54,51.23),(36.94,50.01),(37.7,49.04),(37.98,48.55),(38.91,48.07),(38.74,47.14)],108)
    east('1942-05-07',576,'After the Soviet winter offensive',baltic+[(31.81,56.49),(33.3,55.78),(34.34,56.26),(34.98,56.34),(35.06,55.68),(35.67,54.99),(34.7,53.94),(34.85,53.21),(36.47,53.08),(36.96,51.79),(36.56,50.39),(36.85,49.63),(37.21,48.87),(38.24,48.83),(38.87,48.17),(38.75,47.1)],101)
    east('1942-07-23',578,'Axis forces reach the Don',[(39.21,51.79),(39.38,51),(40.1,50.16),(41.52,49.67),(42.51,49.59),(42.71,48.34),(42.24,47.68),(40.92,47.5),(39.74,47.21),(39.26,47.11)],106)
    east('1942-11-18',579,'Stalingrad and the Caucasus',[(39.18,51.6),(39.63,50.81),(40.54,50),(41.86,49.66),(42.96,49.58),(43.58,49.05),(44.48,48.91),(44.52,48.68),(44.37,48.28),(44.79,47.75),(45.4,46.49),(46.1,45.13),(45.53,43.99),(44.93,43.65),(44.62,43.13),(43.88,43.44),(42.8,43.35),(41.66,43.61),(40.48,44.14),(39.71,44.24),(38.04,44.61)],88)
    east('1943-03-18',583,'Donbas and Kharkiv',[(35.17,52.17),(34.46,51.74),(34.64,50.81),(35.33,50.49),(36.52,50.67),(37.36,49.98),(37.48,49.16),(38.27,48.94),(38.87,48.49),(38.47,47.82),(38.75,47.09)],80)
    east('1943-07-04',584,'Kursk salient',[(34.48,53.28),(35.91,53.47),(36.71,53.26),(37.16,52.89),(36.52,52.32),(35.19,52.18),(34.51,51.8),(34.7,50.95),(35.59,50.53),(36.41,50.66),(37.22,50.29)],77)
    east('1943-12-01',585,'Soviet advances on the Dnipro',[(30.66,55.61),(30.41,54.9),(30.69,54.1),(30.25,53.25),(29.82,52.44),(28.54,51.47),(29.32,50.55),(29.49,50.04),(30.76,49.61),(32.16,49.29),(33.34,48.68),(33.29,47.96),(34.46,47.47),(33.49,46.9),(32.45,46.51)],95)
    spring=[(28.02,59.47),(27.58,58.41),(27.93,57.79),(28.82,56.6),(28.78,55.89),(30.38,55.18),(30.73,54.46),(30.39,53.62),(29.7,52.81),(27.62,51.97),(25.15,51.58),(24.59,51.1),(24.84,50.45),(25.17,49.55),(24.92,48.9),(26.51,47.83),(27.55,47.27),(29.47,46.82),(30.18,46.18)]
    east('1944-04-30',586,'From Narva to the Dniester',spring,104)
    east('1944-08-19',587,'After Operation Bagration',[(26.64,59.39),(26.63,58.07),(25.49,56.78),(23.8,56.64),(22.35,56.12),(22.19,55.48),(22.58,54.39),(22.13,53.34),(21.48,52.76),(21.13,52.21),(21.18,51.5),(21.46,50.63),(21.53,49.78),(22.39,49.24),(24.64,48.57),*spring[-4:]],106)
    east('1944-12-31',588,'Soviet line on the Vistula',[(21.33,55.77),(21.43,55.19),(22.22,54.76),(22.63,54.12),(21.62,53.07),(21.11,52.48),(21.09,52.07),(21.25,51.45),(21.38,50.75),(21.47,49.87),(20.34,49),(19.8,48.31),(18.89,47.79),(18.48,47.09),(17.8,46.86),(17.55,46.19)],102)
    east('1945-03-30',589,'Oder and Neisse front',[(14.41,54.05),(14.51,53.46),(14.31,53.13),(14.15,52.83),(14.62,52.34),(14.71,52.03),(14.73,51.59),(14.98,51.15),(15.65,50.98),(16.14,50.85),(17.47,50.63)],70)
    east('1945-04-18',635,'Berlin offensive',[(14.39,53.4),(14.2,52.95),(14.18,52.57),(14.53,52.36),(14.48,52.08),(14.28,51.72),(14.65,51.37)],48,until='1945-04-25')
    # North Africa and the Italian peninsula.
    med('1940-09-16',591,'Sidi Barrani sector',[(26.02,31.72),(25.91,31.41),(26.16,31.18),(25.9,30.96)],77,left=0,until='1940-12-09')
    med('1942-10-23',595,'El Alamein front',[(28.86,30.93),(28.79,30.76),(28.9,30.55),(28.95,30.36),(28.9,30.13)],55,left=0,until='1942-11-05')
    med('1943-04-22',599,'Last Axis pocket in Tunisia',[(9.17,37.28),(9.39,36.98),(9.69,36.67),(9.73,36.18),(10.37,36.11),(10.56,36.1)],44,until='1943-05-13')
    med('1943-09-25',604,'Southern Italy',[(14.49,40.5),(14.93,40.83),(15.49,40.83),(15.83,41.01),(15.89,41.47),(15.9,41.77)],44)
    med('1944-01-17',605,'Gustav Line',[(13.74,41.21),(13.82,41.4),(13.85,41.48),(14.03,41.7),(14.23,41.97),(14.34,42.22),(14.53,42.36)],34)
    med('1944-05-30',607,'Approaches to Rome',[(12.35,41.59),(12.71,41.69),(12.88,41.72),(13.24,41.62),(13.65,41.71)],34,until='1944-06-04')
    med('1944-12-31',608,'Northern Apennines',[(10.08,43.99),(10.43,44.12),(10.78,44.14),(11.09,44.28),(11.4,44.22),(11.78,44.37),(12.27,44.48)],44,until='1945-04-09')
    # Normandy, advance through France, German counterattack and Rhine crossings.
    # Separate beachheads. June 6 positions were still divided by gaps.
    land_tint=[]
    landing_zones=[]
    normandy=sh.union_all(terrain.geometry.clip_by_rect(-1.6,48.95,0,49.8))
    for path in [
        [(-1.26,49.437),(-1.265,49.406),(-1.216,49.375),(-1.164,49.359)],
        [(-.956,49.383),(-.89,49.348),(-.829,49.342),(-.787,49.351)],
        [(-.672,49.328),(-.647,49.291),(-.59,49.273),(-.53,49.268),(-.481,49.244),(-.43,49.253),(-.375,49.306)],
        [(-.309,49.305),(-.335,49.265),(-.319,49.246),(-.27,49.242),(-.22,49.265),(-.201,49.304)]]:
        west('1944-06-06',612,'Normandy landings',path,4.7,left=0,mask=normandy)
        sub=series['ww2'].pop()
        landing_zones.extend(sub['features'])
        land_tint.extend(sub['tint'])
    insert('ww2','1944-06-06','west',612,'Normandy landings',landing_zones,'1944-06-07')
    series['ww2'][-1]['tint']=land_tint
    west('1944-06-12',612,'Normandy beachhead',[(-1.29,49.51),(-1.38,49.4),(-1.29,49.29),(-1.04,49.23),(-.89,49.22),(-.65,49.19),(-.46,49.25),(-.21,49.23),(-.08,49.31)],21,left=0)
    west('1944-06-30',615,'Cotentin secured',[(-1.78,49.32),(-1.56,49.27),(-1.32,49.24),(-1.05,49.22),(-.76,49.17),(-.62,49.12),(-.42,49.21),(-.18,49.19),(-.08,49.29)],43,left=0)
    west('1944-07-24',616,'Before Operation Cobra',[(-1.69,49.04),(-1.45,49.04),(-1.08,49.09),(-.76,49.1),(-.62,49.07),(-.37,49.09),(-.2,49.12),(-.07,49.29)],48,left=0)
    west('1944-08-13',621,'Allies break out of Normandy',[(-.01,49.32),(-.27,48.94),(-.08,48.67),(.5,48.69),(1.22,48.31),(1.36,47.82),(.92,47.38),(.26,47.27),(-.55,47.35)],59)
    west('1944-08-25',622,'Paris liberated',[(.09,49.46),(.91,49.32),(1.55,49.05),(2.28,48.99),(2.54,48.87),(2.46,48.62),(3.16,48.41),(3.75,48.34),(4.07,48.12),(3.88,47.68),(3.18,47.29)],87)
    west('1944-09-14',623,'Allies reach the German border',[(3.1,51.37),(3.65,51.19),(4.42,51.3),(5.25,51.1),(5.92,50.78),(6.22,50.32),(6.32,49.88),(6.24,49.56),(6.14,49.07),(6.5,48.78),(6.62,48.45),(6.52,47.85),(6.55,47.56)],76)
    low=[(4.09,51.81),(4.97,51.87),(5.83,51.86),(6.11,51.44),(6.12,50.95),(6.41,50.72),(6.33,50.43)]
    alsace=[(6.39,49.62),(6.62,49.29),(7.13,49.09),(7.58,49),(8.2,48.97),(7.82,48.46),(7.42,48.28),(7.32,47.86),(7.59,47.65)]
    west('1944-12-15',628,'Before the Ardennes attack',low+[(6.33,50.1),(6.39,49.88)]+alsace,67)
    west('1944-12-25',629,'German salient in the Ardennes',low+[(5.92,50.42),(5.47,50.31),(5.21,50.24),(4.96,50.25),(5.13,50.1),(5.55,49.97),(5.87,49.92),(6.11,49.8),(6.3,49.8)]+alsace,56)
    rhine=[(4.05,51.81),(5.23,51.87),(6.18,51.84),(6.59,51.68),(6.75,51.33),(6.96,50.95),(7.2,50.72),(7.41,50.52),(7.63,50.4),(7.76,50.17),(8.19,50.03),(8.42,49.51),(8.31,49.04)]
    west('1945-03-21',634,'Allied line on the Rhine',rhine,58)
    west('1945-03-28',636,'Rhine bridgeheads',rhine[:2]+[(6.47,51.92),(6.97,51.7),(6.75,51.32),(6.96,50.97),(7.76,50.76),(8.41,50.62),(8.83,50.28),(9.5,50.01),(8.76,49.71),(8.42,49.5),(8.3,49.04)],63)
    west('1945-04-18',638,'Western Allies reach the Elbe',[(8.33,53.5),(9.6,53.16),(10.57,53.12),(11.27,52.86),(11.85,52.52),(11.64,52.15),(12.19,51.83),(12.43,51.32),(12.34,50.74),(12.02,50.31),(11.73,49.91),(10.92,49.26),(10.27,48.7)],59,until='1945-04-25')
    # Only limited slices of the Asian and Pacific theaters are mapped.
    asia=sh.union_all(terrain.geometry.clip_by_rect(84,-12,149,47)).simplify(.005)
    far=lambda *args,**kwargs:band('ww2','asia',*args,**kwargs,mask=asia)
    sea=lambda *args,**kwargs:band('ww2','pacific',*args,**kwargs,mask=asia)
    far('1944-04-18',685,'Kohima and Imphal',[(94.09,25.79),(94.13,25.63),(94.29,25.47),(94.22,25.11),(94.33,24.77),(94.14,24.52),(93.94,24.28)],28,until='1944-06-22')
    # Broad sectors plotted from the late-1944 and spring-1945 campaign sheets.
    far('1944-12-31',687,'Ichi-Go in southern China',[(112.01,29.3),(111.84,28.59),(111.82,27.7),(111.11,26.79),(110.23,25.7),(109.73,25.31),(109.11,24.64),(108.29,24.04),(108.11,23.36),(107.74,22.94)],71,until='1945-05-01')
    sea('1945-04-09',693,'Southern Okinawa',[(127.65,26.28),(127.71,26.26),(127.76,26.26),(127.81,26.29)],6,left=0)
    sea('1945-05-10',693,'Approaches to Shuri',[(127.63,26.24),(127.69,26.24),(127.72,26.23),(127.77,26.22)],6,left=0)
    sea('1945-06-18',693,'Okinawa’s southern tip',[(127.65,26.11),(127.69,26.09),(127.72,26.11),(127.75,26.11)],4,left=0,until='1945-06-23')

def indochina():
    # Keep only mainland Vietnam. The first map shows regrouping zones,
    # never the reach of either government in rural South Vietnam.
    country=load('countries')
    vietnam=country[country.ADMIN=='Vietnam'].geometry.iloc[0]
    mainland=max(parts(vietnam),key=lambda p:p.area).simplify(.009)
    edge=feature(mainland.boundary,-1,'Coast and border')
    Path('public/maps/historical/vietnam.geojson').write_text(json.dumps(edge,separators=(',',':')))
    dmz=[(106.39,16.98),(106.77,16.98),(106.86,17.01),(106.96,16.99),(107.04,17.02),(107.1,17.005),(107.16,17.01)]
    boundary=sh.LineString(dmz).intersection(mainland)
    cap=sh.Polygon([(100,16.98),*dmz,(111,17.01),(111,25),(100,25)])
    northern=mainland.intersection(cap)
    southern=mainland.difference(cap)
    insert('vietnam','1955-11-01','all','https://library.law.fsu.edu/Digital-Collections/LimitsinSeas/pdf/ibs019.pdf#page=7','Geneva military zones',[
      feature(southern,0,'South zone'),feature(northern,1,'North zone'),feature(boundary,-1,'Demarcation')])
    # Reference in the Quang Tri sector only, near the Thach Han and My Chanh rivers.
    band('vietnam','all','1972-05-01',army+'38','Quảng Trị falls',[(107.07,16.63),(107.19,16.64),(107.29,16.67),(107.36,16.73)],19,labels=('South Vietnam','North Vietnam'),mask=mainland,until='1972-06-28')
    band('vietnam','all','1972-09-16',army+'49','Quảng Trị retaken',[(107.05,16.74),(107.11,16.76),(107.19,16.76),(107.23,16.82),(107.3,16.88)],17,labels=('South Vietnam','North Vietnam'),mask=mainland,until='1972-10-01')
    # Willbanks, Last Battles, map 6, p. 60. The map only classifies the
    # shaded areas. Its unshaded areas intentionally remain transparent.
    def areas(*polys):return sh.union_all([sh.make_valid(sh.Polygon(p)) for p in polys]).intersection(southern)
    cease=areas(
      [(106.49,17.1),(107.18,17.1),(107.04,16.86),(107.05,16.71),(107.49,16.18),(108.21,15.46),(108.42,14.73),(108.57,14.62),(108.46,14.49),(107.93,14.44),(107.82,14.23),(107.9,14.04),(108.21,13.89),(108.66,13.91),(108.77,13.55),(108.98,13.29),(108.89,13.17),(108.75,13.18),(108.62,13.14),(108.72,12.79),(108.61,12.13),(108.71,11.93),(108.45,11.81),(108.27,11.46),(107.62,11.54),(107.4,11.49),(107.21,11.82),(106.75,11.63),(106.66,11.67),(106.62,12.19),(107.18,12.48),(107.4,12.96),(107.25,13.32),(107.16,14),(106.91,15.38),(106.34,16.63)],
      [(108.88,14.77),(109.21,14.85),(109.21,14.19),(108.95,14.27),(108.84,14.53)],
      [(107.78,15.83),(107.98,16.12),(108.43,15.92),(108.34,15.72)],
      [(105.99,11.67),(106.29,11.6),(106.49,11.27),(106.21,11.1),(106.5,10.87),(106.51,10.55),(106.21,10.6),(105.92,10.84)],
      [(104.45,10.49),(104.87,10.57),(105.3,10.25),(105.11,10.06),(104.62,10.31)],
      [(104.88,9.7),(105.13,9.36),(104.99,9.1),(104.79,9.03)],
      [(104.67,8.48),(105.19,9.14),(105.58,9.23),(105.58,8.57)],
      [(106.06,9.9),(106.52,9.65),(106.52,9.5),(106.12,9.68)],
      [(106.31,10.27),(106.82,10.03),(106.82,9.87),(106.5,9.91)])
    insert('vietnam','1973-01-27','all',army+'60','Control at the Paris agreement',[feature(cease,1,'PAVN / NLF')],'1974-12-13')
    # Cao Van Vien, The Final Collapse, map 4. Only the area marked
    # enemy-held territory is used. Phases of proposed withdrawal are excluded.
    highlands=areas([(106.3,17.1),(107.15,17.1),(107.06,16.85),(107.35,16.72),(107.42,16.46),(107.95,16.04),(108.47,15.61),(108.64,15.21),(108.78,14.87),(109.3,14.65),(109.3,14.48),(108.72,14.53),(108.64,14.36),(108.33,14.26),(108.11,14.61),(107.84,14.66),(107.71,14.26),(107.53,14.16),(107.73,13.5),(108.02,13.15),(108.25,12.83),(108.14,12.54),(107.72,12.31),(107.12,12.16),(106.92,12.21),(106.71,11.74),(106.14,11.55),(105.79,11.56),(105.81,12.69),(106.18,14.51)])
    insert('vietnam','1975-03-11','all',south+'91','Central Highlands offensive',[feature(highlands,1,'PAVN / NLF')])
    # Later maps concentrate on the falling northern regions. Unmapped pockets
    # and the Mekong Delta stay unassigned. The series ends with Saigon itself.
    def phase(d,ref,label,poly):
        held=areas(poly)
        insert('vietnam',d,'all',ref,label,[feature(held,1,'PAVN / NLF'),feature(held.boundary.difference(southern.boundary.buffer(.004)),-1,'Sector edge')])
    mid=[(107.3,17.1),(107.45,16.81),(107.39,16.5),(107.88,16.12),(108.28,15.57),(108.45,15.07),(108.59,14.57)]
    ridge=[(108.49,14.03),(108.28,13.89),(108.32,13.18),(108.58,12.69),(108.1,12.43),(107.46,12.12),(106.61,11.62),(105.9,11.86)]
    phase('1975-03-17',south+'97','Pleiku and Kon Tum',[(106.12,17.1),*mid,*ridge,(105.8,16.91)])
    phase('1975-03-26',south+'124','Huế changes hands',[(106,17.1),(108.3,17.1),(108.07,16.31),(107.92,16.16),*mid[-3:],*ridge,(105.8,16.91)])
    phase('1975-03-29',south+'126','Đà Nẵng falls',[(106,17.1),(109.95,17.1),(109.9,14.73),(109,14.77),(108.79,14.38),*ridge,(105.8,16.91)])
    phase('1975-04-02',751,'Coastal advance to Nha Trang',[(106,17.1),(110.8,17.1),(110.8,12.02),(109.02,12.08),(108.59,12.34),(108.23,12.04),(107.29,12.11),(106.82,11.69),(106.18,11.83),(105.8,16.9)])
    phase('1975-04-16',south+'133','Advance to Phan Rang',[(106,17.1),(110.8,17.1),(110.8,11.37),(108.72,11.48),(108.39,11.67),(107.79,11.6),(107.54,11.34),(106.99,11.51),(106.44,11.49),(105.91,11.64)])
    phase('1975-04-21',south+'143','Xuân Lộc falls',[(106,17.1),(110.8,17.1),(110.8,10.72),(107.95,10.8),(107.33,10.81),(107.14,10.94),(107.12,11.13),(106.99,11.43),(106.54,11.42),(105.91,11.64)])
    # Map 18 identifies separate defensive arcs, not a continuous encirclement.
    lines=sh.MultiLineString([[(106.38,11.04),(106.46,11.13)],[(106.54,11.27),(106.68,11.31),(106.84,11.29),(106.93,11.22)],[(106.97,11.09),(107.02,11.02),(107.01,10.94),(106.99,10.89)],[(107.06,10.79),(107.16,10.55)],[(106.39,10.68),(106.43,10.57),(106.54,10.54)]])
    insert('vietnam','1975-04-24','all',752,'Saigon defensive sectors',[feature(lines,-1,'South Vietnamese lines')])
    insert('vietnam','1975-04-30','all',south+'165','Surrender in Saigon',[feature(areas([(106.61,10.7),(106.67,10.85),(106.73,10.86),(106.78,10.8),(106.74,10.71)]),1,'Saigon')])

if __name__=='__main__':
    war_one()
    war_two()
    indochina()
    for conflict,frames in series.items():
        seen=set()
        frames.sort(key=lambda f:f['date'])
        for frame in frames:
            key=(frame['theater'],frame['date'])
            if key in seen:raise ValueError('Two frames on the same front: '+frame['date'])
            seen.add(key)
            if not frame['features']:raise ValueError('Empty frame: '+frame['label'])
            for f in frame['features']+frame.get('tint',[]):
                g=sh.geometry.shape(f['geometry'])
                if not g.is_valid:raise ValueError('Invalid geometry: '+frame['label']+' '+sh.is_valid_reason(g))
        record={'source':atlas,'snapshots':frames,'method':'Generalized sectors near the mapped front. Uncolored areas are unassigned. Dates identify reference maps.'}
        (out/(conflict+'.json')).write_text(json.dumps(record,separators=(',',':'),ensure_ascii=False))
        print(conflict,len(frames),'frames')
