def airforce():
    # Clipped delta with inset swept blue panels and independent exhaust cones.
    tube((-.99,0,0),(.72,0,0),.216,silver,top=.183,n=24)
    tube((.67,0,0),(1.54,0,-.035),.189,white,top=.024,n=24)
    ball((.53,0,.148),(.442,.174,.179),navy,rot=(0,.104,0),n=22)
    ball((.62,-.016,.222),(.263,.145,.12),sky,rot=(0,.145,0),n=22)
    for s in (-1,1):
        prism([(.63,.111*s),(-.53,1.22*s),(-.80,1.22*s),(-.67,.38*s),(-.92,.1*s)],-.046,.043,white,.025)
        prism([(.254,.32*s),(-.47,1.062*s),(-.674,1.062*s),(-.59,.334*s)],.034,.06,azure,.009)
        prism([(-.475,1.142*s),(-.528,1.222*s),(-.793,1.222*s),(-.778,1.143*s)],-.035,.051,orange,.006)
        prism([(-.648,.12*s),(-1.082,.653*s),(-1.329,.632*s),(-1.143,.125*s)],.001,.053,silver,.011)
        box((-.48,s*.221,-.018),(1.25,.236,.241),steel,.091)
        tube((-.79,s*.18,.023),(-1.187,s*.18,.023),.143,iron,top=.105,n=16)
        tube((-1.184,s*.18,.023),(-1.224,s*.18,.023),.098,glow)
        jet=tube((-1.218,s*.18,.023),(-1.57,s*.18,.023),.079,sun,top=.003)
        animate(jet,lambda o,t:setattr(o,'scale',(.88+.12*sin(4*t),.88+.12*sin(4*t),.86+.25*sin(5*t))))
        prism([(-.54,.02),(-.987,.527),(-1.179,.522),(-1.084,.018)],-.034,.034,azure,.013,rot=(pi/2-s*.31,0,0),pos=(0,.18*s,.045))
        prism([(-.929,.448),(-.986,.528),(-1.179,.522),(-1.165,.448)],-.038,.038,white,.006,rot=(pi/2-s*.31,0,0),pos=(0,.18*s,.045))
        tube((-.706,s*.82,-.094),(-.042,s*.82,-.094),.041,steel,top=.029)
        tube((-.07,s*.82,-.094),(.002,s*.82,-.094),.033,orange,top=.007)
        ball((-.62,s*1.215,0),(.074,.042,.041),red if s<0 else ice)
    animate(whole,lambda o,t:(setattr(o,'rotation_euler',(.105*sin(t),-.066+.047*cos(t),.042*sin(t))),setattr(o,'location',(0,0,.076*cos(t)))))

def drone():
    box((0,0,0),(.947,.584,.369),white,.18)
    box((.15,0,.133),(.673,.445,.187),azure,.092)
    box((.45,0,-.059),(.21,.368,.224),iron,.091)
    ball((.54,0,-.069),(.103,.14,.132),sky,n=20)
    ball((.45,0,-.248),(.138,.165,.135),black)
    ball((.548,-.019,-.236),(.078,.107,.079),ice)
    for s in (-1,1):
        for j in (-1,1):
            x=.726*s
            y=.792*j
            tube((s*.19,j*.16,0),(x,y,.046),.096,silver,top=.061)
            tube((x,y,-.106),(x,y,.16),.125,iron)
            tube((x,y,.115),(x,y,.166),.129,orange if s==1 else sky)
            rotor=group("Propeller",(x,y,.2),whole)
            ball((0,0,.018),(.086,.086,.049),white,rotor)
            torus((x,y,.185),.495,.021,azure)
            tube((x,y,-.095),(x,y,-.166),.094,black)
            for k in (-1,1):
                box((.237*k,0,0),(.445,.091,.03),silver,.015,parent=rotor)
                box((.422*k,0,.003),(.06,.099,.034),white,.012,parent=rotor)
            animate(rotor,lambda o,t,f=s*j:setattr(o,'rotation_euler',(0,0,t*3*f)))
    animate(whole,lambda o,t:(setattr(o,'location',(0,0,.119*sin(t))),setattr(o,'rotation_euler',(.064*cos(t),.07*sin(t),-.06+.18*cos(t)))))

def helicopter():
    ball((.192,0,-.071),(.829,.448,.437),olive,n=24)
    ball((.605,0,.014),(.456,.445,.347),navy,n=24)
    ball((.71,0,.083),(.345,.418,.289),sky,n=20)
    for s in (-1,1):
        box((.026,s*.409,-.056),(.382,.07,.421),sage,.026)
        box((.038,s*.44,.027),(.302,.046,.183),iron,.02)
        tube((.353,s*.317,.305),(.577,s*.408,-.159),.024,steel)
        tube((-.18,.174*s,.259),(.369,.174*s,.259),.127,moss)
        tube((-.319,.174*s,.259),(-.164,.174*s,.259),.102,coal)
        tube((-.566,s*.364,-.608),(.828,s*.364,-.608),.043,iron)
        tube((.823,s*.364,-.608),(.959,s*.364,-.496),.044,iron)
        for x in (-.287,.529):
            tube((x,s*.2,-.25),(x+.055,s*.364,-.6),.036,steel)
    tube((-.239,0,-.035),(-1.53,0,.178),.211,olive,top=.061)
    prism([(-1.61,.091),(-1.63,.65),(-1.502,.635),(-1.312,.122)],-.046,.046,sage,rot=(pi/2,0,0))
    tail=group("Tail rotor",(-1.52,-.088,.287),whole)
    box((0,0,0),(.079,.044,.644),silver,parent=tail)
    tube((0,-.075,0),(0,.055,0),.069,red,parent=tail)
    animate(tail,lambda o,t:setattr(o,'rotation_euler',(0,t*4,0)))
    tube((.02,0,.275),(.02,0,.621),.061,steel)
    rotor=group("Main rotor",(.02,0,.596),whole)
    for i in range(4):
        a=tau*i/4
        box((.72*cos(a),.72*sin(a),0),(1.304,.095,.042),iron,.016,(0,0,a),rotor)
        box((1.28*cos(a),1.28*sin(a),0),(.157,.098,.049),gold,.015,(0,0,a),rotor)
    ball((0,0,.038),(.13,.13,.071),sage,rotor)
    animate(rotor,lambda o,t:setattr(o,'rotation_euler',(0,0,t*1.5)))
    animate(whole,lambda o,t:(setattr(o,'location',(0,0,.084*sin(t))),setattr(o,'rotation_euler',(.039*cos(t),.066*sin(t),.05*cos(t)))))

