def ship_body(carrier=False):
    # Longer and narrower than the first toy-like hulls.
    whole.scale=(1.04,.7,.86)
    hull=[(-1.348,-.366),(-.132,-.453),(.834,-.356),(1.376,-.101),(1.476,0),(1.376,.101),(.834,.356),(-.132,.453),(-1.348,.366)]
    prism([(x*.978,y*.89) for x,y in hull],-.397,-.272,orange,.047)
    prism(hull,-.303,-.042,iron,.043)
    prism([(x*1.006,y*1.022) for x,y in hull],-.075,-.011,silver,.026)
    if carrier:
        prism([(-1.4,-.675),(.128,-.668),(.708,-.489),(1.368,-.407),(1.441,.345),(1.137,.489),(-.795,.576),(-1.422,.354)],-.082,.04,steel,.023)
    for s in (-1,1):
        for i in range(7):
            x=-1.071+i*.228
            box((x,s*(.462-.069*abs(x+.197)),-.169),(.097,.037,.057),sky,.015)
        prism([(-1.43,s*.29),(-1.27,s*.575),(-.851,s*.578),(-.318,s*.519),(.512,s*.482),(1.19,s*.217),(.76,s*.067)],-.393,-.336,azure,.018)
        for i in range(6):
            wake=ball((-1.16+i*.438,.44*s,-.369),(.312,.065,.065),ice if i%2 else sky,n=10)
            def w(o,t,i=i,s=s):
                u=(i-t/tau*2)%6
                o.location=(-1.51+u*.481,(.552-u*.018+.021*sin(2*t))*s,-.331+.022*cos(i+t))
                o.scale=(1.122*max(.01,sin(pi*u/6))**.35,)*3
            # One full track each period keeps the wake seamless.
            animate(wake,lambda o,t,f=w:f(o,t*3))
    animate(whole,lambda o,t:(setattr(o,'rotation_euler',(.043*cos(t),.047*sin(t),-.03)),setattr(o,'location',(0,0,.047*cos(t)))))

def bridge(x,y):
    box((x,y,.176),(.664,.441,.358),silver,.067)
    box((x+.056,y,.341),(.471,.508,.187),white,.037)
    box((x+.057,y,.382),(.495,.529,.081),navy,.027)
    box((x+.057,y,.449),(.523,.552,.053),silver,.022)
    tube((x-.05,y,.443),(x-.05,y,.942),.057,iron,top=.033)
    box((x-.05,y,.748),(.068,.58,.043),white,.014)
    ball((x-.05,y,.917),(.104,.104,.104),white)
    radar=group('Radar',(x-.05,y,.641),whole)
    box((0,0,0),(.173,.526,.078),sky,.032,parent=radar)
    animate(radar,lambda o,t:setattr(o,'rotation_euler',(0,0,t)))
    tube((x+.155,y,.432),(x+.155,y,.725),.019,steel)
    ball((x+.155,y,.744),(.036,.036,.036),red)

def naval():
    ship_body()
    bridge(-.123,0)
    tube((-.616,0,-.038),(-.616,0,.27),.163,steel)
    tube((-.616,0,.24),(-.616,0,.36),.17,iron)
    for i in range(3):
        box((-.974+i*.078,0,.074),(.073,.379,.151),silver,.014)
    box((.648,0,.101),(.406,.362,.224),white,.073)
    tube((.776,0,.13),(1.4,0,.321),.028,steel)
    for s in (-1,1):
        box((-.498,s*.314,.07),(.451,.127,.148),orange,.051)
        box((-.498,s*.314,.076),(.148,.142,.16),white,.039)

def carrier():
    ship_body(True)
    bridge(-.55,.279)
    box((0,-.143,.055),(2.581,.557,.038),iron,.009)
    for s in (-1,1):
        box((0,-.127+.249*s,.081),(2.54,.021,.015),white,.003)
    for i in range(12):box((-1.18+.213*i,-.118,.081),(.138,.027,.014),gold,.004)
    for i in range(2):
        x=.672-.762*i
        tube((x-.348,-.227,.137),(x+.39,-.227,.128),.065,white,top=.015)
        prism([(x-.25,-.61),(x+.146,-.227),(x-.25,.151),(x-.181,-.227)],.117,.163,sky,.006)
        box((x-.26,-.227,.216),(.154,.044,.175),azure,.009,(0,-.43,0))

