import colorsys
N=48
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
o=open('chai.cube','w');o.write(f'LUT_3D_SIZE {N}\n')
for b in range(N):
 for g in range(N):
  for r in range(N):
   R,G,B=r/(N-1),g/(N-1),b/(N-1);h,s,v=colorsys.rgb_to_hsv(R,G,B);H=h*360
   w=ss(33,43,H)*(1-ss(165,190,H))*ss(.0,.035,s)
   if w>0:
    dark=1-ss(.18,.5,v)
    rich=ss(.18,.5,s); nh=(32-4.5*rich-3*dark)/360
    ns=min(.92,s*(1.0+.14*rich*(1-dark))); nv=v*(1.0+.10*rich*(1-dark)-.06*dark)
    a,c,d=colorsys.hsv_to_rgb(nh,ns,min(1,nv)); R,G,B=R+(a-R)*w,G+(c-G)*w,B+(d-B)*w
   o.write(f'{R:.5f} {G:.5f} {B:.5f}\n')
