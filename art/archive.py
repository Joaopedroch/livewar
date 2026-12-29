"""Period silhouettes for the campaign archive. Unmarked, stylized equipment classes."""
def rifleman():
    infantry(vintage=True)

def vintage_airframe(twin):
    bodycolor=red if twin else olive
    trim=sand if twin else silver
    # Tapered hull with a raised cockpit and a spinning propeller.
    tube((-1.29,0,.065),(.27,0,0),.06,bodycolor,top=.172,n=20)
    tube((.24,0,0),(.849,0,0),.172,bodycolor,top=.158,n=20)
    tube((.68,0,0),(.883,0,0),.182,silver if twin else gold,n=22)
    tube((.852,0,0),(.921,0,0),.14,iron,n=22)
    axis=group('Propeller',(.969,0,0),whole)
    for k in range(2 if twin else 3):
        spoke=group('Blade',near,axis)
        spoke.rotation_euler=(k*tau/(2 if twin else 3),0,0)
        ball((0,0,.336),(.026,.052,.352),xtra if twin else black,spoke,rot=(0,.03,.31))
        ball((.009,0,.628),(.031,.041,.067),sand if twin else gold,spoke)
    ball((.991,0,0),(.12,.07,.07),gold if twin else white,n=20)
    animate(axis,lambda o,t:setattr(o,'rotation_euler',(4*t,0,0)))
    if twin:
        ball((-.041,0,.192),(.191,.137,.071),xtra)
        ball((-.061,0,.218),(.099,.097,.097),sand)
        ball((.124,0,.233),(.066,.113,.087),sky)
    else:
        ball((-.11,0,.177),(.338,.167,.162),navy,n=20)
        ball((-.074,-.005,.211),(.271,.15,.142),sky,n=20)
        torus((-.045,0,.201),.142,.018,steel,rot=(0,pi/2,0))
    ball((-1.092,0,.089),(.243,.507,.04),trim)
    ball((-1.151,0,.234),(.169,.047,.243),bodycolor)
    ball((-1.151,0,.369),(.122,.049,.107),gold)
    for s in [-1,1]:
        if twin:
            for z in [-.139,.44]:
                box((.266,.721*s,z),(.537,1.446,.073),sand,.034)
                box((.266,1.313*s,z),(.542,.089,.079),red,.017)
                for k in range(1,6):box((.265,.193*k*s,z+.036),(.45,.011,.009),xtra,.004)
            for x in [.074,.442]:
                for y in [.21,1.126]:
                    tube((x,y*s,-.147),(x+.022,y*s,.44),.024,xtra)
                tube((x,.235*s,-.143),(x,1.112*s,.44),.009,iron)
                tube((x,.235*s,.44),(x,1.112*s,-.143),.009,iron)
            tube((.129,.135*s,-.064),(.446,.3*s,-.442),.026,iron)
            tube((.624,.135*s,-.064),(.446,.3*s,-.442),.026,iron)
            tube((.448,.236*s,-.44),(.448,.34*s,-.44),.141,coal,n=20)
            tube((.448,.335*s,-.44),(.448,.356*s,-.44),.096,silver,n=20)
        else:
            prism([(.529,.081*s),(.272,1.376*s),(.19,1.502*s),(-.084,1.512*s),(-.227,1.37*s),(-.33,.106*s)],-.108,-.023,olive,.036)
            for y in [.803,1.,1.374]:
                prism([(.514-y*.197,y*s),(.495-y*.197,(y+.084)*s),(-.32+y*.085,(y+.084)*s),(-.323+y*.085,y*s)],-.026,-.009,white if y<1.3 else gold,.006)
            for x in range(4):box((.343+x*.077,s*.2,.04),(.041,.043,.062),iron,.009)
    animate(whole,lambda o,t:(setattr(o,'rotation_euler',(.134*sin(t),-.061+.044*cos(t),.038*sin(t))),setattr(o,'location',(0,0,.049*cos(t)))))

def biplane():vintage_airframe(True)
def propeller():vintage_airframe(False)

def landship():
    rim=[(-1.36,-.168),(-.837,-.505),(.757,-.505),(1.376,.093),(1.201,.469),(.476,.469),(-1.211,.219)]
    box((-.08,0,-.013),(1.996,.98,.618),olive,.096)
    box((.664,0,.356),(.46,.649,.31),sage,.048)
    for s in [-1,1]:
        box((.891,.14*s,.412),(.028,.192,.053),black,.009)
        prism(rim,-.156,.156,coal,.035,rot=(pi/2,0,0),pos=(0,.522*s,0))
        prism([(x*.927,y*.799) for x,y in rim],-.176,.176,olive,.042,rot=(pi/2,0,0),pos=(0,.542*s,0))
        for i,(px,pz) in enumerate(rim):
            qx,qz=rim[i-1]
            n=max(1,round(math.hypot(qx-px,qz-pz)*6.85))
            for j in range(n):
                u=(j+.5)/n
                box((px+(qx-px)*u,.517*s,pz+(qz-pz)*u),(.098,.316,.044),iron,.009,(0,-math.atan2(qz-pz,qx-px),0))
            ball((px*.85,.725*s,pz*.598),(.031,.018,.031),sand)
        box((-.046,.741*s,-.012),(.923,.405,.498),sage,.056)
        tube((.296,.827*s,-.011),(.837,.827*s,.043),.056,moss,top=.036)
        tube((.817,.827*s,.041),(.86,.827*s,.043),.035,iron)
        box((.758,.724*s,.212),(.14,.02,.254),white,.008)
    for j in range(5):box((-.671+.13*j,0,.303),(.061,.48,.036),moss,.008)
    animate(whole,lambda o,t:(setattr(o,'rotation_euler',(0,.021*cos(t*2),0)),setattr(o,'location',(0,0,.018*sin(3*t)))))

def medium():
    chassis()
    whole.scale=(1.04,.93,.88)
    turn=group('Cast turret',(-.082,0,.171),whole)
    turn.scale=(.94,.9,.76)
    tube((0,0,0),(0,0,.401),.511,olive,turn,top=.413,n=16)
    ball((-.07,0,.335),(.496,.425,.174),sage,turn)
    box((-.42,0,.236),(.482,.706,.298),olive,.089,parent=turn)
    tube((-.13,.022,.456),(-.13,.022,.579),.212,moss,turn,n=18)
    tube((-.13,.022,.543),(-.13,.022,.591),.196,sage,turn,n=18)
    box((.412,0,.239),(.293,.447,.331),moss,.096,parent=turn)
    tube((.436,0,.243),(1.82,0,.389),.056,olive,turn,top=.046)
    tube((1.8,0,.387),(1.843,0,.391),.042,black,turn)
    for s in [-1,1]:
        box((-.427,.38*s,.227),(.107,.036,.186),white,.007,parent=turn)
    animate(turn,lambda o,t:setattr(o,'rotation_euler',(0,0,.229*sin(t))))
    animate(whole,lambda o,t:setattr(o,'location',(-.086,.018,-.082+.013*cos(t*4))))

def battleship():
    ship_body()
    prism([(-1.311,-.33),(-.14,-.4),(.85,-.318),(1.366,-.06),(1.366,.06),(.85,.318),(-.14,.4),(-1.311,.33)],-.008,.021,sand)
    box((-.132,0,.139),(1.056,.514,.252),steel,.078)
    for s in [-1,1]:
        x=.253*s-.11
        tube((x,0,.246),(x,0,.647),.144,iron,top=.119)
        tube((x,0,.617),(x,0,.674),.123,black)
        tube((x,0,.498),(x,0,.548),.136,white)
        for j in range(3):ball((-.406+j*.242,.273*s,.131),(.116,.055,.064),sand)
        a=.464*s-.103
        tube((a,0,.226),(a,0,.948),.024,iron)
        box((a,0,.813),(.054,.351,.049),white,.014)
        tube((a-.16*s,0,.241),(a,0,.744),.016,steel)
        tube((a,0,.786),(-a-.206,0,.786),.009,iron)
        for j in range(2):
            z=.106+.144*j
            x=(.99-j*.341)*s-.048
            tube((x,0,0),(x,0,z),.198,steel,n=18)
            turret=group('Twin guns',(x,0,z),whole)
            box(near,(.379,.356,.177),silver,.069,parent=turret)
            for y in [-.074,.074]:
                tube((.13*s,y,.005),(.66*s,y,.103),.029,iron,turret,top=.022)
            animate(turret,lambda o,t,i=s:setattr(o,'rotation_euler',(0,0,i*(.182+.19*cos(t)))))
    box((.339,0,.368),(.279,.427,.25),silver,.054)
    box((.361,0,.441),(.253,.45,.069),navy,.018)
    box((.361,0,.49),(.281,.463,.051),white,.018)
