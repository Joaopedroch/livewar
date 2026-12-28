"""Regional reconstruction polygons for archive replay and one fictional exercise.
These are interpretive phases clipped to land, never surveyed front lines.
"""
from pathlib import Path
import math,json
import shapely as sh
from shapely.geometry import Polygon, LineString, Point, box, shape
from geography import load
from datetime import datetime
destination=Path('public/territory')
destination.mkdir(exist_ok=True,parents=True)
def land(key):
    d=json.loads(Path('public/maps/'+key+'.geojson').read_text())
    return sh.union_all([shape(f['geometry']) for f in d['features']])
def feature(g,side,label):
    return {'type':'Feature','geometry':json.loads(sh.to_geojson(sh.set_precision(g,.001))),'properties':{'side':side,'label':label}}
def phase(key,labels,stages,url):
    frames=[]
    for date,caption,ground,area in stages:
        blue=ground.intersection(area)
        red=ground.difference(area)
        front=area.boundary.intersection(ground)
        features=[]
        for i,k in enumerate([blue,red]):
            if k.is_empty:continue
            pp=[p for p in sh.get_parts(k) if p.geom_type=='Polygon' and p.area>.00001]
            if pp:features.append(feature(sh.MultiPolygon(pp),i,labels[i]))
        if not front.is_empty:
            lines=[p for p in sh.get_parts(front) if p.geom_type=='LineString' and p.length>.004]
            if lines:features.append(feature(sh.MultiLineString(lines),-1,'Approximate front'))
        frames.append({'date':date,'label':caption,'features':features})
    (destination/(key+'.json')).write_text(json.dumps({'snapshots':frames,'source':url},separators=(',',':'),ensure_ascii=False))
    print(key,len(frames))
strait=land('strait').intersection(box(7.5,38.7,10.5,43.2))
stages=[]
for i,(day,lat,label) in enumerate([(0,41.08,'Initial line'),(1.7,41.18,'Coastal advance'),(3.1,41.28,'Port contested'),(5.2,41.45,'Crossing established'),(6.8,41.52,'Northern advance'),(7.7,41.61,'Inland offensive'),(9.4,41.74,'Ridge contested'),(11.25,41.68,'North Union response'),(12.3,41.57,'Coastal withdrawal'),(14.8,41.62,'Hill line changes hands'),(15.6,41.74,'Airfield contested'),(16.1,41.7,'Eastern withdrawal'),(16.95,41.65,'Ceasefire line')]):
    pts=[]
    for j in range(89):
        x=7.35+.04*j
        y=lat+.057*math.sin(11*x+i*.15)+.025*math.cos(27*x+i*.37)+.012*math.sin(88*x+i)
        pts.append([x,y])
    polygon=Polygon(pts+[(11,44),(7.35,44)])
    stages.append((day,label,strait,polygon))
phase('strait',['North Union','Coastal Republic'],stages,'')
# San Carlos, Darwin/Goose Green, Teal Inlet, Fitzroy, the heights and Stanley.
fk=land('falklands')
allfk=box(-63,-54,-56,-49)
empty=box(0,0,1,1)
def corridor(points,r):return LineString(points).buffer(r,quad_segs=7)
landing=Point(-59.06,-51.54).buffer(.092)
darwin=landing.union(corridor([(-59.06,-51.54),(-58.99,-51.73),(-58.96,-51.84)],.101))
teal=darwin.union(corridor([(-59.05,-51.53),(-58.82,-51.49),(-58.45,-51.54),(-58.22,-51.58)],.137))
fitz=teal.union(corridor([(-58.93,-51.79),(-58.42,-51.81),(-58.16,-51.79)],.108))
ridge=fitz.union(Polygon([(-58.49,-51.49),(-58.225,-51.48),(-57.987,-51.598),(-57.978,-51.69),(-58.07,-51.829),(-58.504,-51.79)]))
east=ridge.union(corridor([(-58.13,-51.671),(-57.91,-51.68)],.079))
def fday(s):return '1982-'+s+'T00:00:00Z'
phase('falklands',['United Kingdom','Argentina'],[(fday(a),b,fk,c) for a,b,c in [
 ('04-02','Argentine occupation',empty),('05-21','San Carlos landings',landing),('05-29','Goose Green surrenders',darwin),
 ('05-31','Advance via Teal Inlet',teal),('06-05','Southern bridgehead',fitz),('06-12','Outer heights',ridge),('06-13','Approach to Stanley',east)]]+[('1982-06-14T23:59:00Z','Surrender at Stanley',fk,allfk)],'https://www.nam.ac.uk/explore/british-army-and-falklands-war')
kw=load('countries')
kuwait=kw.loc[kw['ADM0_A3']=='KWT'].iloc[0].geometry.simplify(.005)
phase('gulf',['Kuwait and coalition','Iraq'],[
 ('1990-08-02T00:00:00Z','Invasion from the north',kuwait,Polygon([(45,30),(47,29.52),(47.57,29.36),(47.95,29.24),(48.57,29.16),(49,29.61),(49,27),(45,27)])),
 ('1990-08-04T00:00:00Z','Iraqi occupation',kuwait,empty),
 ('1991-02-24T00:00:00Z','Coalition ground campaign',kuwait,Polygon([(45,30),(46.91,29.6),(47.12,29.04),(47.49,28.96),(48,28.88),(49,28.72),(49,27),(45,27)])),
 ('1991-02-25T00:00:00Z','Advance toward the capital',kuwait,Polygon([(45,31),(47.16,30.11),(47.33,29.38),(47.78,29.25),(48,29.03),(49,28.96),(49,27),(45,27)])),
 ('1991-02-26T00:00:00Z','Iraqi withdrawal',kuwait,Polygon([(45,31),(47.53,30.36),(47.54,29.57),(47.93,29.43),(48.51,29.44),(49,29.7),(49,27),(45,27)])),
 ('1991-02-27T00:00:00Z','Kuwait liberated',kuwait,box(45,27,51,32))],'https://www.nam.ac.uk/explore/gulf-war')

