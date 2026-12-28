"""Extract shared political edges. Run with Shapely 2 from the repository root.
Both GeoJSON inputs and the derived LineStrings are distributed under GPL-3.0.
See public/maps/historical/NOTICE.md for provenance.
"""
from pathlib import Path
import json
import shapely as sh

root = Path('public/maps/historical')
for year in (1914,1938):
    raw = json.loads((root/f'world_{year}.geojson').read_text())
    # Polygon edges on land have neighbours. Coast edges have none. Removing
    # the latter avoids drawing a duplicate, coarse coastline over the terrain.
    edges = [sh.boundary(sh.geometry.shape(f['geometry'])) for f in raw['features'] if f.get('geometry')]
    tree = sh.STRtree(edges)
    lines = []
    for i,edge in enumerate(edges):
        for j in sorted(tree.query(edge, predicate='intersects')):
            if i>=j:
                continue
            common = sh.intersection(edge,edges[j],grid_size=.00001)
            lines.extend(l for l in sh.get_parts(common) if l.geom_type=='LineString' and l.length>.0001)
    output = sh.line_merge(sh.union_all(lines))
    assert output.is_valid and not output.is_empty
    # The continental reference should keep the Franco-German frontier,
    # while the Normandy coast and Oahu have no international land border.
    assert output.intersects(sh.box(6.7,47.5,8,49.5))
    assert output.disjoint(sh.box(-1.3,49.1,-.2,49.5))
    assert output.disjoint(sh.box(-158.4,21.1,-157.6,21.8))
    print(year, len(lines), round(output.length), 'degrees')
    layer={'type':'Feature','properties':{'year':year},'geometry':json.loads(sh.to_geojson(sh.set_precision(output,.0001)))}
    (root/f'borders_{year}.geojson').write_text(json.dumps(layer,separators=(',',':')))
