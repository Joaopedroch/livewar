"""Models chosen from the wording of a report (see shared/models.ts). Unmarked:
the convoy carries no red cross, crescent or United Nations emblem."""
def place(o,fn):
    base=o.location.copy()
    return animate(o,lambda o,t:fn(o,t,base))
def bob(amp=.012,freq=4,pitch=0):
    ry=whole.rotation_euler.copy();loc=whole.location.copy()
    def f(o,t):
        o.location=(loc.x,loc.y,loc.z+amp*cos(t*freq))
        o.rotation_euler=(ry.x,ry.y+pitch*sin(t),ry.z)
    animate(whole,f)
def road_wheel(x,y,z=-.36,r=.2):
    for s in (-1,1):
        tube((x,y*s,z),(x,(y+.12)*s,z),r,black,n=18)
        hub=group('Wheel',(x,(y+.125)*s,z),whole)
        tube((0,0,0),(0,.02*s,0),r*.55,steel,hub)
        box((0,.025*s,0),(r*.9,.01,.035),silver,.004,parent=hub)
        animate(hub,lambda o,t:setattr(o,'rotation_euler',(0,t,0)))
def lorry(body,cab,glass):
    box((-.15,0,-.16),(2.3,.86,.22),coal,.05)
    box((.86,0,.12),(.56,.9,.62),cab,.14)
    box((1.12,0,.24),(.06,.74,.3),glass,.03)
    for s in (-1,1):box((.92,.46*s,.27),(.32,.02,.22),glass,.02)
    for x in (.85,-.3,-.95):road_wheel(x,.4)

def missile():
    whole.rotation_euler=(0,-.42,.25);whole.location=(.55,0,-.2)
    tube((-1.25,0,0),(.95,0,0),.17,white,n=24)
    tube((.95,0,0),(1.5,0,0),.17,red,top=.012,n=24)
    for x in (-.55,.55):tube((x,0,0),(x+.09,0,0),.176,iron,n=24)
    for a in range(4):
        r=(a*pi/2,0,0)
        box((-1.08,0,0),(.4,.02,.62),steel,.01,rot=r)
        box((.25,0,0),(.32,.016,.42),silver,.008,rot=r)
    tube((-1.25,0,0),(-1.36,0,0),.13,black,top=.15)
    for d,m in (((.42,.15,.15),glow),((.22,.1,.1),sun)):
        flame=ball((-1.55,0,0),d,m,n=18)
        animate(flame,lambda o,t:setattr(o,'scale',(1+.22*sin(t*6),1+.1*cos(t*5),1+.1*cos(t*5))))
    for i in range(5):
        puff=ball((-1.9,0,0),(.2,.2,.2),silver if i%2 else white,n=12)
        def drift(o,t,i=i):
            u=(t/tau+i/5)%1
            o.location=(-1.75-1.3*u,0,.05*sin(u*tau))
            o.scale=(max(.001,sin(pi*u)*(.7+1.2*u)),)*3
        animate(puff,drift)
    bob(.02,2)

def sam():
    lorry(moss,olive,sky)
    box((-.45,0,.07),(1.3,.84,.2),olive,.05)
    rig=group('Launcher',(-.55,0,.2),whole)
    tube((0,0,0),(0,0,.14),.32,iron,rig,n=20)
    tilt=group('Tubes',(0,0,0),rig)
    for y in (-.21,.21):
        for z in (.26,.6):
            tube((-.85,y,z),(.65,y,z),.15,sage,tilt,n=18)
            tube((.65,y,z),(.68,y,z),.13,white,tilt,n=18)
            tube((.68,y,z),(.69,y,z),.06,red,tilt)
    box((-.1,0,.43),(1.4,.1,.7),moss,.03,parent=tilt)
    animate(rig,lambda o,t:setattr(o,'rotation_euler',(0,0,.55*sin(t))))
    animate(tilt,lambda o,t:setattr(o,'rotation_euler',(0,-.62-.1*sin(t*2),0)))
    tube((.55,-.4,.1),(.55,-.4,.95),.02,iron)
    dish=group('Radar',(.55,-.4,1.0),whole)
    box((0,0,0),(.05,.34,.18),silver,.02,parent=dish)
    animate(dish,lambda o,t:setattr(o,'rotation_euler',(0,0,t)))

def mlrs():
    lorry(moss,sage,sky)
    rig=group('Pod',(-.45,0,.12),whole)
    box((0,0,.33),(1.3,.82,.5),olive,.07,parent=rig)
    for j in range(4):
        for k in range(2):
            y=-.27+.18*j;z=.2+.24*k
            tube((.62,y,z),(.67,y,z),.07,black,rig)
    box((0,0,.05),(1.0,.5,.1),iron,.03,parent=rig)
    animate(rig,lambda o,t:setattr(o,'rotation_euler',(0,-.48-.05*sin(t),0)))
    for i in range(3):
        rocket=group('Rocket',(0,0,0),whole)
        tube((-.2,0,-.15),(.18,0,.135),.055,white,rocket,top=.02)
        ball((-.3,0,-.23),(.13,.13,.13),glow,rocket,n=12)
        def fly(o,t,i=i):
            u=(t/tau+i/3)%1
            o.location=(.25+1.9*u,-.2+.2*i,.65+1.45*u)
            o.scale=(max(.001,sin(pi*u)**.4),)*3
        animate(rocket,fly)

def submarine():
    wake=ball((0,0,-.22),(2.05,.66,.025),sky,n=28)
    animate(wake,lambda o,t:setattr(o,'scale',(1+.05*sin(t*2),1+.09*sin(t*2),1)))
    ball((0,0,-.05),(1.6,.33,.31),navy,n=28)
    box((.15,0,.27),(.5,.17,.46),navy,.07)
    box((.15,0,.38),(.08,.62,.04),iron,.015)
    box((.22,0,.5),(.24,.12,.03),sky,.01)
    for x,h,r,m in ((.05,.28,.018,iron),(.22,.16,.024,silver)):
        mast=group('Periscope',(x,0,.5),whole)
        tube((0,0,0),(0,0,h),r,m,mast)
        place(mast,lambda o,t,b:setattr(o,'location',(b.x,b.y,b.z-.11*max(0,sin(t)))))
    for r in ((0,0,0),(pi/2,0,0)):box((-1.42,0,-.05),(.3,.025,.55),iron,.01,rot=r)
    screw=group('Propeller',(-1.6,0,-.05),whole)
    for a in range(3):box((0,0,0),(.04,.06,.34),gold,.01,rot=(a*pi/3,0,0),parent=screw)
    animate(screw,lambda o,t:setattr(o,'rotation_euler',(t*2,0,0)))
    for i in range(6):box((-.8+.32*i,0,.25),(.12,.2,.02),steel,.01)
    bob(.035,1,.025)

def fortification():
    box((0,0,-.5),(2.3,1.7,.12),xtra,.05)
    box((0,0,-.43),(2.1,1.5,.06),sand,.03)
    for layer in range(3):
        n=15-layer
        for i in range(n):
            a=-2.4+4.8*i/(n-1)+(.08 if layer%2 else 0)
            ball((-.72*sin(a),.72*cos(a),-.33+.16*layer),(.18,.11,.085),sage if (i+layer)%3 else sand,rot=(0,0,a),n=10)
    for i in range(4):
        x=-.95+.62*i
        tube((x,-.62,-.4),(x,-.62,-.05),.13,iron,top=.012,n=4)
    tube((0,.3,-.35),(0,.3,.55),.03,iron)
    for i in range(4):
        cloth=box((0,.36+.09*i,.47),(.035,.095,.2),sand,.008)
        place(cloth,lambda o,t,b,i=i:setattr(o,'location',(b.x+.018*(i+1)*sin(t*2-i*1.1),b.y,b.z)))

def convoy():
    lorry(white,white,silver)
    box((-.5,0,.33),(1.5,.92,.82),white,.06)
    for s in (-1,1):box((-.5,.465*s,.38),(1.4,.01,.16),azure,.004)
    box((-.5,0,.76),(1.45,.86,.04),silver,.01)
    lamp=box((.86,0,.47),(.4,.3,.06),orange,.02)
    animate(lamp,lambda o,t:setattr(o,'scale',(1,1,1+.8*max(0,sin(t*3)))))
    bob(.014,4)

def smoke():
    whole.location=(0,0,-.95)
    ball((0,0,-.45),(.55,.55,.12),xtra)
    ember=ball((0,0,-.35),(.3,.3,.16),glow,n=16)
    animate(ember,lambda o,t:setattr(o,'scale',(1+.15*sin(t*4),1+.15*sin(t*4),1+.3*cos(t*3))))
    g=random.Random(7)
    for i in range(16):
        dx,dy=g.uniform(-.1,.1),g.uniform(-.14,.14)
        puff=ball((0,0,0),(1,.95,.85),coal if i%3==0 else (steel if i%3==1 else silver),n=16)
        def rise(o,t,i=i,dx=dx,dy=dy):
            u=(t/tau+i/16)%1
            o.location=(.25*u+.55*u*u+dx,dy,-.3+2.05*u)
            o.scale=(max(.001,(.2+.45*u)*min(1,u*8)*(1-max(0,u-.8)*5)),)*3
        animate(puff,rise)

