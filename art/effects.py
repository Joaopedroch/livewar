def strike():
    sc.view_settings.exposure=-.87
    # Fire keeps a warmer red than the muted field palette, without the old saturation.
    red,orange,glow,gold,sun=satin('a8402e'),satin('b45530'),satin('c45a2c',.22,glow=1.0),satin('b07a40'),satin('d49a55',.04,glow=1.0)
    rng=random.Random(8317)
    for i in range(2):
        shock=torus((0,0,-.469),1.159,.032,orange if i==0 else gold)
        def ring(o,t,i=i):
            u=(t/tau+i*.5)%1
            o.scale=(.45+.625*u,.45+.625*u,.12+sin(pi*u)*1.1)
            o.location[2]=-.451-.059*u
        animate(shock,ring)
    for i in range(13):
        a=tau*i/13+.14
        r=rng.uniform(.36,.669)
        hh=rng.uniform(.496,1.173)
        m=[red,orange,glow,gold][i%4]
        p=ball((0,0,0),(.171,.164,.621),m,n=16)
        p.rotation_euler=Vector((cos(a)*r,sin(a)*r,hh)).to_track_quat('Z','Y').to_euler()
        def flame(o,t,a=a,r=r,hh=hh):
            s=.81+.195*sin(t*2+a)
            o.location=(r*.64*cos(a),r*.64*sin(a),-.449+hh*.5*s)
            o.scale=(s,s,s*hh)
        animate(p,flame)
    for i in range(10):
        a=tau*i/10
        soot=ball((.336*cos(a),.34*sin(a),-.33),(.276,.261,.221),orange if i%2 else red)
        animate(soot,lambda o,t,a=a:setattr(o,'scale',(1+.14*sin(t*2+a),)*3))
    for i in range(21):
        a=tau*i/21
        r=rng.uniform(.73,1.375)
        hh=rng.uniform(.64,1.717)
        spark=ball((0,0,0),(.045,.044,.061),glow if i%2 else sun,n=8)
        def rise(o,t,a=a,r=r,hh=hh):
            u=(t/tau+i_const(a))%1
            o.location=(r*u*cos(a),r*u*sin(a),-.354+hh*3.94*u*(1-u))
            o.scale=(max(.001,sin(pi*u)),)*3
        def i_const(a):return a*1.72
        animate(spark,rise)
    p=ball((0,-.083,-.033),(.384,.437,.48),sun,n=24)
    animate(p,lambda o,t:setattr(o,'scale',(1.0+.19*sin(3*t),)*3))

