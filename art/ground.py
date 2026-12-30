def chassis():
    box((-.18,0,-.167),(1.857,1.116,.476),moss,.158)
    for s in (-1,1):
        box((-.197,.579*s,-.257),(1.984,.378,.595),black,.188)
        for i in range(6):
            x=-.955+i*.308
            tube((x,.714*s,-.3),(x,.788*s,-.3),.142,iron,n=16)
            tube((x,.767*s,-.3),(x,.799*s,-.3),.102,olive)
            tube((x,.793*s,-.3),(x,.812*s,-.3),.042,moss)
            hub=group("Wheel", (x,s*.814,-.3),whole)
            box((.036,0,0),(.038,.018,.028),sand,.005,parent=hub)
            animate(hub,lambda o,t:setattr(o,'rotation_euler',(0,t,0)))
        for i in range(11):
            x=-1.058+i*.175
            box((x,.6*s,-.541),(.111,.364,.044),iron,.008)
        for x in (-1.145,.753):
            for z in (-.354,-.217):box((x,.591*s,z),(.078,.376,.052),iron,.016)
        box((-.206,.583*s,.041),(2.042,.432,.169),olive,.038)
        for i in range(4):box((-.92+.479*i,.789*s,.035),(.437,.065,.179),sage if i%2 else olive,.011)
        box((.8,.529*s,.062),(.05,.08,.05),sand,.012)
    box((-.185,0,.097),(1.899,1.159,.253),olive,.11)
    for i in range(5):box((-1.064+i*.085,0,.225),(.042,.71,.034),moss,.01)

def armor():
    chassis()
    whole.scale=(1.05,.93,.86)
    turn=group('Moving turret',(-.056,0,.189),whole)
    turn.scale=(.93,.86,.7)
    tube((0,0,0),(0,0,.133),.474,moss,turn,n=24)
    box((-.073,0,.251),(1.244,.986,.443),sage,.179,parent=turn)
    box((-.468,0,.193),(.56,1.063,.33),olive,.062,parent=turn)
    for s in (-1,1):
        for j in range(3): box((-.352+j*.199,.482*s,.225),(.185,.124,.222),olive,.018,(s*.186,0,0),turn)
        box((-.438,.536*s,.25),(.107,.025,.201),white,.008,parent=turn)
    tube((-.212,0,.43),(-.212,0,.525),.314,moss,turn,n=18)
    tube((-.212,0,.52),(-.212,0,.558),.27,olive,turn)
    box((.12,-.128,.515),(.213,.29,.098),iron,.036,parent=turn)
    box((.23,-.128,.513),(.025,.219,.055),ice,.015,parent=turn)
    box((.469,0,.254),(.366,.386,.283),moss,.076,parent=turn)
    tube((.504,0,.254),(2.1,0,.34),.064,olive,turn,top=.052)
    tube((1.45,0,.305),(1.66,0,.316),.082,iron,turn)
    tube((2.098,0,.34),(2.112,0,.341),.046,black,turn)
    tube((-.643,.321,.353),(-.715,.321,1.002),.017,iron,turn)
    ball((-.715,.321,1.002),(.024,.024,.024),orange,turn)
    animate(turn,lambda o,t:setattr(o,'rotation_euler',(0,0,.197*sin(t))))
    animate(whole,lambda o,t:setattr(o,'location',(-.134,.015,-.082+.009*cos(t*4))))

def infantry(vintage=False):
    # A marching scout. Articulated thighs, knees, lower legs, boots and shoulders.
    skin=satin('b67b50',.03,.47)
    # The legs and sleeves spend most of the walk cycle in shadow.
    fabric=satin('99b469',.13,.54,.27)
    whole.location=(0,0,.13)
    body=group('Torso',(0,0,.038),whole)
    body.scale=(.9,.9,.96)
    box((-.175,.18,.11),(.65,.347,.71),olive,.117,parent=body)
    box((-.183,.345,.216),(.614,.114,.34),sand,.057,parent=body)
    box((0,0,.067),(.546,.44,.667),olive,.134,parent=body)
    box((.068,-.169,.157),(.486,.171,.409),moss,.049,parent=body)
    for k in (-1,1):
        box((.057+k*.168,-.232,.105),(.155,.095,.244),sand,.029,parent=body)
        box((.057+k*.168,-.258,.183),(.155,.079,.063),sage,.016,parent=body)
    box((0,0,-.165),(.566,.465,.126),coal,.04,parent=body)
    box((.035,-.229,-.16),(.153,.061,.092),gold,.024,parent=body)
    tube((0,0,.325),(0,0,.521),.126,skin,body)
    head=group('Helmet',(.03,-.015,.575),body)
    head.scale=(.66,.66,.66)
    ball((.022,-.011,0),(.254,.242,.294),skin,head,n=20)
    ball((0,0,.144),(.318,.31,.267),sage,head,n=22)
    tube((.019,-.017,.064),(.019,-.017,.126),.347,olive,head,top=.322,n=24)
    if vintage:
        tube((0,0,.052),(0,0,.086),.405,olive,head,top=.383,n=28)
        for s in (-1,1):
            ball((s*.106,-.227,-.022),(.028,.021,.039),black,head)
            ball((s*.255,0,-.034),(.047,.06,.073),skin,head)
            tube((s*.261,-.053,.046),(s*.163,-.103,-.211),.019,xtra,head)
        ball((0,-.223,-.083),(.038,.041,.039),skin,head)
        tube((-.047,-.203,-.147),(.046,-.203,-.147),.011,xtra,head)
        tube((-.27,.27,.39),(.27,.27,.39),.112,sand,body)
        for s in (-1,1):tube((s*.195,.27,.39),(s*.227,.27,.39),.118,xtra,body)
    else:
        box((.05,-.221,.011),(.455,.137,.151),iron,.054,parent=head)
        box((.06,-.278,.009),(.376,.059,.09),sky,.029,parent=head)
        for s in (-1,1): ball((.265*s,0,-.011),(.054,.114,.137),moss,head)
        box((.047,-.169,-.141),(.35,.176,.172),moss,.08,parent=head)
    animate(head,lambda o,t:setattr(o,'rotation_euler',(.044*sin(2*t),.03,.32+.1*sin(t))))
    for s in (-1,1):
        leg=group('Hip',(.151*s,0,-.188),body)
        leg.scale=(.9,.9,1.34)
        tube((0,0,0),(0,-.013,-.349),.127,fabric,leg,top=.107)
        box((s*.092,.009,-.154),(.095,.186,.206),sage,.026,parent=leg)
        shin=group('Knee',(0,-.01,-.342),leg)
        ball((0,-.089,-.025),(.111,.066,.122),moss,shin)
        tube((0,0,.006),(0,.004,-.311),.108,fabric,shin,top=.076)
        tube((0,0,-.201),(0,0,-.365),.102,moss,shin,top=.112)
        box((0,-.066,-.365),(.225,.344,.165),coal,.058,parent=shin)
        animate(leg,lambda o,t,i=s:setattr(o,'rotation_euler',(.39*cos(t)*i-.155,0,0)))
        animate(shin,lambda o,t,i=s:setattr(o,'rotation_euler',(.105+.497*max(0,sin(t)*i),0,0)))
        x=s*.308
        tube((x,0,.276),(x*1.163,-.071,.019),.117,fabric,body)
        ball((x,0,.272),(.141,.155,.142),sage,body)
        tube((x*1.163,-.071,.017),(.016+s*.20,-.35,.107+s*.066),.111,fabric,body,top=.083)
        ball((.016+s*.203,-.357,.095+s*.066),(.097,.108,.103),coal,body)
    box((0,-.306,.118),(.689,.091,.119),xtra if vintage else black,.024,(0,-.291,.021),body)
    tube((.265,-.308,.197),(.642,-.31,.326),.032,iron,body)
    animate(body,lambda o,t:(setattr(o,'location',(0,0,.052+.041*cos(2*t))),setattr(o,'rotation_euler',(.052,.018,.02+.08*sin(t)))))

def artillery():
    box((-.39,0,-.053),(1.063,.826,.236),olive,.065)
    for s in (-1,1):
        tube((-.189,0,-.133),(-1.32,.642*s,-.628),.091,olive)
        box((-1.32,.642*s,-.646),(.313,.256,.126),iron,.033)
        torus((-.13,s*.564,-.308),.34,.082,black,rot=(pi/2,0,0))
        tube((-.13,s*.495,-.308),(-.13,s*.662,-.308),.27,olive)
        tube((-.13,s*.658,-.308),(-.13,s*.699,-.308),.094,moss)
        box((-.066,s*.349,.205),(.07,.5,.46),olive,.045,(0,.27,0))
    barrel=group('Recoil',(-.175,0,.235),whole)
    tube((-.487,0,0),(.441,0,0),.135,moss,barrel)
    box((-.431,0,0),(.36,.3,.28),sage,.065,parent=barrel)
    tube((.21,0,0),(2.2,0,0),.078,sage,barrel,top=.054)
    tube((2.05,0,0),(2.27,0,0),.074,iron,barrel)
    tube((2.268,0,0),(2.278,0,0),.05,black,barrel)
    barrel.rotation_euler[1]=-.477
    animate(barrel,lambda o,t:setattr(o,'location',(-.175-.167*max(0,cos(t-2))**16,0,.235-.081*max(0,cos(t-2))**16)))
    flash=ball((1.842,0,1.277),(.24,.125,.133),sun,rot=(0,-.477,0))
    animate(flash,lambda o,t:setattr(o,'scale',(.0005+.94*max(0,cos(t-2))**66,)*3))

def base():
    # Round radar facility on an octagonal raised plinth.
    tube((0,0,-.88),(0,0,-.711),1.237,iron,top=1.147,n=8)
    tube((0,0,-.733),(0,0,-.647),1.146,steel,n=8)
    box((-.156,.053,-.327),(1.449,1.206,.687),silver,.078)
    box((-.156,.053,-.044),(1.597,1.296,.169),azure,.056)
    box((.584,.033,-.397),(.089,.879,.49),iron,.032)
    for i in range(4):box((.633,.026,-.538+i*.102),(.035,.812,.042),steel,.008)
    for i in range(3):box((-.537+i*.353,-.557,-.314),(.282,.034,.165),navy,.009)
    tube((-.113,.091,0),(-.113,.091,.401),.174,steel)
    tube((-.113,.091,.335),(-.113,.091,.479),.213,navy)
    head=group('Radar',(-.113,.091,.581),whole)
    # Tilted parabolic reflector.
    disc=group('Dish',(0,0,0),head)
    disc.rotation_euler[0]=.89
    ball((0,0,0),(.635,.635,.172),white,disc,n=24)
    torus((0,0,.035),.614,.037,sky,disc)
    for i in range(4):
        a=i*pi/2
        tube((.489*sin(a),.489*cos(a),.074),(0,0,.49),.021,iron,disc)
    ball((0,0,.468),(.101,.101,.109),orange,disc)
    animate(head,lambda o,t:setattr(o,'rotation_euler',(0,0,t+.061)))
    tube((-.712,-.397,.011),(-.712,-.397,.716),.037,white)
    ball((-.712,-.397,.741),(.069,.069,.069),red)
    for i in range(3):box((.8,.0-.34+i*.34,-.635),(.146,.19,.026),gold,.007)

