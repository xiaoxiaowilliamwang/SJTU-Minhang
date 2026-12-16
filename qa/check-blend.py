"""blender -b Minhang.blend --python-exit-code 1 --python qa/check-blend.py"""
import bpy,json
from pathlib import Path
import site10,closeups12,math
from mathutils import Vector
scene=bpy.context.scene
features=site10.active_buildings(json.loads(Path('gis/campus.json').read_text())['buildings'])+site10.RECORDS
byid={o.get('id'):o for o in scene.objects if o.get('id')}
results={'blender':bpy.app.version_string,'meshes':len(bpy.data.meshes),'cameras':len(bpy.data.cameras),'scale':scene.unit_settings.scale_length,'objects':len(scene.objects),'buildings_with_id':len(byid),'missing_buildings':[x['id'] for x in features if x['id'] not in byid],'nonempty_meshes':sum(len(m.polygons)>0 for m in bpy.data.meshes),'renderer':scene.render.engine}
assert len(byid)==len(features) and results['cameras']==site10.FIRST+len(site10.VIEWS)+2+len(closeups12.VIEWS)
details={ob.get('web_view'):ob for ob in scene.objects if ob.get('web_view')}
assert len(details)==len(closeups12.VIEWS) and scene.camera.name.startswith('294 ')
for key,site,title,_,pose in closeups12.VIEWS:
 ob=details[key]
 x,y,yaw,tilt,lens=pose
 assert ob['building_ref']==site and title in ob.name
 assert math.dist(ob.location,(x,y,1.66+closeups12.FLOORS[key]))<.0003
 assert abs(lens-2*math.atan(.5*ob.data.sensor_height/ob.data.lens))<.00001
 direction=ob.matrix_world.to_quaternion() @ Vector((0,0,-1))
 assert math.dist(direction,(math.sin(yaw)*math.cos(tilt),math.cos(yaw)*math.cos(tilt),math.sin(tilt)))<.0001
results['near_views']=len(details)
for k in site10.EXTRA_IDS:assert byid[k].get('detail_note') and byid[k].get('height')>0
print(results)
Path('qa/blend.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
assert results['meshes']==results['nonempty_meshes'] and not results['missing_buildings'] and results['scale']==1
