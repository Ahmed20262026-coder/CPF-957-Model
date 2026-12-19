import bpy as b,os,math
from mathutils import Vector
s=b.context.scene
s.render.film_transparent=True
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.file_format='PNG'
s.render.resolution_percentage=100
s.cycles.max_bounces=3
s.camera=b.data.objects['Operator side']
cam=s.camera
floor=b.data.objects['Shadow floor']
floor.is_shadow_catcher=True
s.cycles.use_denoising=True
for k in range(16):
 code=f"{k:02}"
 s.render.resolution_x,s.render.resolution_y,s.cycles.samples=(1800,1080,5) if not k else (208,160,3)
 points=[]
 for ob in s.objects:
  if ob.type!='MESH':continue
  ob.hide_render=k>0 and not ob.name.startswith(code+' ')
  if k and not ob.hide_render:
   points.extend([cam.matrix_world.inverted()@ob.matrix_world@Vector(x) for x in ob.bound_box])
 if k:
  l,h=[Vector([fn(x[i] for x in points) for i in range(3)]) for fn in [min,max]]
  cam.location=cam.matrix_world@Vector(((l.x+h.x)*.5,(l.y+h.y)*.5,0))
  cam.data.ortho_scale=max(h.x-l.x,1.3*(h.y-l.y))*1.04
  b.context.view_layer.update()
 s.render.filepath=os.path.abspath('public/images/'+code+'.png')
 b.ops.render.render(write_still=True)
