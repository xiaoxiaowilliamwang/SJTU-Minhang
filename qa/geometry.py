"""Run from project root, after GIS and optionally geometry scripts, python qa/geometry.py [--meshes]."""
from pathlib import Path
import json, math, sys, statistics, xml.etree.ElementTree as ET
from collections import defaultdict
from shapely import STRtree
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union, nearest_points
from pyproj import Transformer
sys.path.insert(0,str(Path.cwd()))

def comp(mode):
    # Deliberately conservative: join only identical road vertices. No heuristic snapping.
    groups={}
    def key(a):
        groups.setdefault(a,a)
        while groups[a]!=a:
            groups[a]=groups[groups[a]]
            a=groups[a]
        return a
    pairs=[]
    for f in roads:
        if not f[mode]: continue
        pts=list(map(tuple,f['points']))
        for p,q in zip(pts,pts[1:]):
            groups[key(p)]=key(q)
            pairs.append((p,q))
    lengths=defaultdict(float)
    for p,q in pairs:
        lengths[key(p)]+=math.dist(p,q)
    L=sum(lengths.values())
    return dict(components=len(lengths),km=round(L/1000,4),largest_component_length_pct=round(100*max(lengths.values(),default=0)/(L or 1),3),nodes=len(groups),edges=len(pairs))

def poly(f):
    return Polygon(f['points'],f.get('holes',[]))
def write(name,obj):
    Path('qa',name).write_text(json.dumps(obj,ensure_ascii=False,indent=1,allow_nan=False)+'\n')
def q(x):
    x=list(x)
    return {'n':len(x),'max':round(float(max(x)),4),'median':round(float(statistics.median(x)),4)} if x else {'n':0}

data=json.loads(Path('gis/campus.json').read_text())
import site10
site10.roads(data)
B=site10.active_buildings(data['buildings']); roads=data['roads']
boundary=Polygon(data['boundary']).buffer(0)
pg=[poly(f) for f in B]
stats=dict(buildings=len(B),unique_ids=len(set(f['id'] for f in B)),named=sum(bool(f.get('name')) for f in B),area_km2=round(boundary.area/1e6,4),roads=len(roads),road_km=round(sum(LineString(f['points']).length for f in roads)/1000,4),walk=comp('walk'),bike=comp('bike'))
issues={}
issues['invalid_footprint']=[f['id'] for f,p in zip(B,pg) if not p.is_valid]
pg=[p.buffer(0) for p in pg]
idx=STRtree(pg)
issues['outside_boundary_center']=[f['id'] for f,p in zip(B,pg) if not boundary.covers(p.representative_point())]
issues['overlap_gt_1m2']=[]
for i,p in enumerate(pg):
    for j in idx.query(p,predicate='intersects'):
        if j<=i: continue
        area=p.intersection(pg[j]).area
        if area>1: issues['overlap_gt_1m2'].append([B[i]['id'],B[j]['id'],round(area,2)])
issues['entry_off_perimeter_gt_1m']=[f['id'] for f,p in zip(B,pg) if not f.get('entry') or p.boundary.distance(Point(f['entry']))>1]
wet=unary_union([poly(f).buffer(0) for f in data['areas'] if f['kind']=='water'])
lines=[LineString(f['points']) for f in roads]
walklines=[l for l,f in zip(lines,roads) if f['walk']]
widx=STRtree(walklines)
dists=[]
issues['entry_straight_link_intersects_building_or_water']=[]
for f in B:
    if not f.get('entry') or not walklines: continue
    p=Point(f['entry'])
    ln=walklines[widx.nearest(p)]
    seg=LineString(nearest_points(p,ln))
    dists.append(seg.length)
    if seg.intersection(wet).length>.3 or any(seg.intersection(pg[j]).length>.3 for j in idx.query(seg)):
        issues['entry_straight_link_intersects_building_or_water'].append(f['id'])
stats['entry_to_nearest_walk_line_m']=q(dists)
def bridge(f):
    return f['tags'].get('bridge','no') not in ('no','','0')
stats['bridge_segments']=sum(bridge(f) for f in roads)
issues['roads_crossing_water_gt_1m_no_bridge_tag']=[]
issues['road_in_building_inset_0_4m_gt_1m']=[]
for l,f in zip(lines,roads):
    if not bridge(f) and l.intersection(wet).length>1:
        issues['roads_crossing_water_gt_1m_no_bridge_tag'].append(f['id'])
    for j in idx.query(l,predicate='intersects'):
        n=l.intersection(pg[j].buffer(-.4)).length
        if n>1:issues['road_in_building_inset_0_4m_gt_1m'].append([f['id'],B[j]['id'],round(n,1)])

if Path('gis/navigation.json').exists():
    import numpy as np
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import connected_components
    nav=json.loads(Path('gis/navigation.json').read_text())
    nodes=nav['nodes']
    for mode,mask in [('walk',1),('bike',2),('car',4)]:
        src=[];dest=[];segs=[]
        for a,b,fw,bw,_ in nav['links']:
            if fw&mask: src.append(a);dest.append(b)
            if bw&mask: src.append(b);dest.append(a)
            if (fw|bw)&mask:segs.append((a,b,math.dist(nodes[a],nodes[b])))
        A=csr_matrix((np.ones(len(src)),(src,dest)),shape=(len(nodes),)*2)
        _,labels=connected_components(A,directed=True,connection='strong')
        used=list(set(src+dest))
        totals=defaultdict(float)
        for a,b,d in segs:
            if labels[a]==labels[b]:totals[labels[a]]+=d
        length=sum(d for a,b,d in segs)
        stats['nav_'+mode]=dict(km=round(length/1000,4),directed_arcs=len(src),nodes=len(used),strong_components=len(set(labels[used])),largest_scc_length_pct=round(100*max(totals.values(),default=0)/(length or 1),3))

walls={}
if '--meshes' in sys.argv:
    from generate import load
    import numpy as np
    from shapely import MultiLineString
    objects,_=load('buildings')
    refs={f['id']:p for f,p in zip(B,pg)}
    bottoms={}; wall_dist={}
    stats['triangles_building']=sum(len(rows) for v,fs in objects.values() for rows in fs.values())
    for k,(v,fs) in objects.items():
        if k not in refs:continue
        bottoms[k]=float(v[:,2].min())
        segments=[]
        for mat,f in fs.items():
            tris=v[f]
            tris=tris[(np.ptp(tris[:,:,2],axis=1)>1)&(tris[:,:,2].min(1)<-.04)]
            for tri in tris:
                points=tri[tri[:,2]<-.04,:2]
                if len(points)==2 and np.linalg.norm(points[1]-points[0])>.001:
                    segments.append(points.tolist())
        if segments:
            walls[k]=segments
            wall_dist[k]=MultiLineString(segments).hausdorff_distance(refs[k].boundary)
    stats['modelled_buildings']=len(bottoms)
    stats['wall_base_to_gis_m']=q(wall_dist.values())
    issues['missing_mesh']=sorted(set(refs)-set(bottoms))
    issues['base_above_0_05m']={k:v for k,v in bottoms.items() if v>.05}
    issues['wall_base_gt_0_1m']={k:round(v,3) for k,v in wall_dist.items() if v>.1}
    issues['no_long_wall_base']=sorted(set(refs)-set(walls))
    if Path('build/environment.pkl').exists():
        env,ins=load('environment')
        trees=[Point(pt[:2]) for k,poses,lod in ins if k.startswith(('tree_','course_camphor')) for pt in poses]
        paved=STRtree([l.buffer(f['width']/2) for l,f in zip(lines,roads)])
        stats['trees']=len(trees)
        issues['trees_in_buildings']=[list(p.coords[0]) for p in trees if idx.query(p,predicate='within').size]
        issues['trees_in_road']=[list(p.coords[0]) for p in trees if paved.query(p,predicate='within').size]
        issues['trees_in_water']=[list(p.coords[0]) for p in trees if wet.contains(p)]
lon,lat=data['origin']
transform=Transformer.from_crs(4326,f'+proj=aeqd +lon_0={lon} +lat_0={lat} +ellps=WGS84 +units=m',always_xy=True)
root=ET.parse('gis/campus.osm').getroot()
nodes={e.get('id'):transform.transform(float(e.get('lon')),float(e.get('lat'))) for e in root.findall('node')}
ways={'w'+e.get('id'):[nodes[n.get('ref')] for n in e.findall('nd')] for e in root.findall('way')}
deviations={};raw={}
for f,p in zip(B,pg):
    k=f['id']
    if k not in ways:continue
    raw[k]=Polygon(ways[k])
    deviations[k]=round(p.exterior.hausdorff_distance(raw[k].exterior),6)
stats['raw_way_outer_ring_hausdorff_m']=q(deviations.values())
issues['osm_way_delta_gt_0_01m']={k:v for k,v in deviations.items() if v>.01}
stats['candidates_to_check']={k:len(v) for k,v in issues.items()}
print(json.dumps(stats,indent=1))
write('metrics.json',stats);write('checklist.json',issues)
