"""Baisui Xiongfeng. Outline and stance estimated from the lawn and frontal photographs."""
from math import *
from buildings import Batch,Frame
import shapely as S
from random import Random
def eagle(g,d,mesh):
 o=next(p['points'][0] for p in d['pois'] if p['id']=='n2835240281')
 b=Batch('siyuan_eagle',mesh);f=Frame(b,o,.107)
 patina='#414b40';shadow='#313933';edge='#53594a'
 for r,z,m in [(8.5,.023,'road:#97968a'),(8.14,.031,'road:#dbd8c8'),(7.54,.042,'road:#a7a79c'),(3.75,.05,'grass:#657344')]:
  g.fill(m,S.Point(*o).buffer(r,quad_segs=40),z)
 for row in range(4):
  r=4.05+row
  for j in range(30):
   a=tau*(j+.5*(row%2))/30;g.box('#cbc6b8',f.p(r*cos(a),r*sin(a),.05),(.53,.44,.017),a+.107)
 rng=Random(55)
 for q in [[(-423,-403),(-426,-397),(-433,-391),(-446,-389),(-452,-392),(-450,-406),(-445,-422),(-439,-430)], [(-419,-420),(-417,-428),(-414,-434)]]:
  line=S.LineString(q)
  for i in range(int(line.length/.55)):
   pt=line.interpolate(.55*i);g.rod('#d4cfc0',(pt.x,pt.y,.001),(pt.x,pt.y,.047),rng.uniform(.24,.32),n=7,cap=True)
 for z,w,l,h,m in [(.04,3.28,2.81,.2,'#84746a'),(.24,2.57,2.04,.18,'#885149'),(.42,2.25,1.82,1.85,'#9d4f43'),(2.27,1.4,1.16,.16,shadow)]:
  f.box(m,0,0,z,w,l,h)
 f.box('#423f35',0,-.94,1.14,1.54,.075,.81)
 f.label('#d8bd71','百岁雄风',-.039,-.99,1.41,.255,1.24)
 def body(rows,m,n=18):
  prev=None
  for x,y,z,r,t in rows:
   ring=[f.p(x+r*cos(tau*i/n),y+t*sin(tau*i/n),z) for i in range(n)]
   if prev:
    for i in range(n):g.add(m,[prev[i-1],prev[i],ring[i],ring[i-1]],[(0,1,2,3)])
   prev=ring
  g.add(m,ring,[(0,i,i+1) for i in range(1,n-1)])
 body([(0,0,2.4,.67,.5),(0,0,2.62,.58,.44),(0,0,2.8,.41,.36),(0,0,2.83,.25,.18)],patina)
 body([(0,.12,3.16,.16,.17),(0,.08,3.95,.41,.46),(0,-.12,4.6,.48,.52),(0,-.19,5.06,.4,.45),(0,-.29,5.5,.263,.34),(.03,-.38,5.68,.236,.28),(.1,-.43,5.8,.079,.13)],patina)
 body([(.22,-.77,5.48,.026,.018),(.192,-.69,5.65,.136,.162),(.13,-.63,5.76,.108,.165)],edge)
 for sign in [-1,1]:
  def P(x,y,z):return f.p(sign*x,y,z)
  body([(sign*.28,0,2.76,.138,.15),(sign*.28,.01,3.43,.158,.18),(sign*.245,.015,3.89,.227,.235),(sign*.208,0,4.28,.186,.208)],patina)
  for j in range(3):g.rod(shadow,P(.14+j*.123,0,2.93),P(.15+j*.157,-.494,2.657),.096,.044,8,True)
  for j in range(5):g.rod(patina,P(.063*j,.31,4.36),P(.18*j,.62,2.89+.147*j),.175,.078,9,True)
  def wing(t):
   return (3.47*t+.14,.22*t+.06,4.92+1.18*t+.99*t*t-.18*sin(2*pi*t))
  for j in range(32):
   u=wing(j/32);v=wing((j+1)/32)
   g.rod(patina,P(*u),P(*v),.27*(1-j/33)+.025,.27*(1-(j+1)/33)+.025,10)
  for i in range(3):
   for j in range(24-i*3):
    t=(j+.4)/(24-i*3);x,y,z=wing(t)
    l=(1.56-.25*i)*(1-t**4)*(.95+.05*cos(t*pi*5))
    root=P(x,y-i*.085,z+.09)
    mid=P(x+.19*t,y-i*.095,z-.48*l)
    tip=P(x+.56*t**2+.1,y-i*.08+.095,z-l+1.01*t**6)
    m=[shadow,patina,edge][i]
    g.rod(m,root,mid,.117,.136,8,True);g.rod(m,mid,tip,.136,.022,8,True)
 b.flush()
