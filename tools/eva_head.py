"""EVA 35 / eyeshade, service carapace and pack. Forward is -Z."""
from eva_parts import *

def helmet():
    p=Geo('EvaHelmet')
    # Pressure bubble inside a rigid cover. A lower dark neck ring
    # remains visible under the moveable eyeshade.
    orb(p,(0,.004,.022),(.204,.207,.184),cream,46,26,I,.958)
    p.drum((0,-.167,.038),.151,.114,black,48,Y,.012)
    for y in [-.187,-.197,-.207]:torus(p,(0,y,.038),Y,.151,.005,dusk,42,7)
    for y,r,h,m in [(-.175,.163,.018,cream),(-.164,.168,.012,lip),(-.156,.167,.006,aurum),(-.147,.171,.013,porcelain)]:
        p.drum((0,y,.036),r,h,m,48,Y,.002)
    # White dome and soft black liner. The opening is wider at the eyes,
    # with a reinforced lower chin and a raised strip across the brow.
    def dome(a,t,add=0):
        k=.944
        x=power(cos(a),k);y=-power(sin(a),k)
        u=t*(1+.036*max(0,y))
        return V((x*(.211+add)*cos(u)*(1+.035*y),y*(.215+add)*cos(u)+.008,.023-(.195+add)*sin(u)))
    def domeRow(t,h):return [dome(a,t,h) for a in cuts(72)]
    skin(p,[domeRow(t,0) for t in [-1.568,-1.44,-1.25,-1.09,-.92,-.78,-.62,-.43,-.25,-.11,0,.11,.22,.284,.333]],shell)
    for t,h,m in [(-.389,.008,smoke),(-.36,.008,stone),(.262,.004,rubber),(.29,.006,shell),(.332,.001,cream)]:
        skin(p,[domeRow(t+o,h+q) for o,q in [(-.021,-.004),(-.011,0),(.009,0),(.021,-.004)]],m,False)
    # Top wrap-over spine and independent ribs. The shell is panelled
    # along geodesic paths to avoid the flat sticker look.
    for j in [-1,1]:
        for lane,(lo,hi) in enumerate([(.12,.682),(.724,1.14)]):
            def tile(u,t,add=0):
                return dome(-pi/2+j*mix(lo,hi,u),mix(-1.13,.262,t),.0046+add)
            rows=[]
            for t in [0,.013,.066,.157,.28,.424,.6,.74,.85,.93,.987,1]:
                row=[tile(u,t,-.0035 if min(t,1-t)<.01 or u in (0,1) else 0) for u in steps(11)]
                rows.append(row if j>0 else list(reversed(row)))
            skin(p,rows,porcelain,False,True,False)
            for u in [0,1]:
                shortline(p,lambda t:tile(u,t,-.003),.02,.969,18,.00148,lip)
            if lane==0:
                for u in [.14,.84]:
                    q=tile(u,.87)
                    screw(p,q,unit(q),.0045,tin)
    for j in range(7):
        u=-.059*j
        p.box((0,.226+.001*cos(u),-.018+j*.008),(.022,.003,.004),lip,.0007,rx(u*.51))
    # Lower visor rim follows a rounded triangular aperture.
    def rim(a,scale=1,depth=0):
        y=-power(sin(a),.862)
        x=power(cos(a),.866)
        return V((x*.178*(1+.073*y)*scale,.002+y*.161*scale,-.105-.023*y+.010*x*x+depth))
    def rr(s,z):return [rim(a,s,z) for a in cuts(80)]
    skin(p,[rr(s,z) for s,z in [(1.055,.138),(1.127,.094),(1.15,.05),(1.139,.029),(1.12,.011),(1.095,-.003),(1.062,-.015),(1.017,-.016)]],porcelain)
    skin(p,[rr(s,z) for s,z in [(1.049,-.012),(1.056,-.018),(1.035,-.026),(.982,-.031),(.942,-.022),(.918,-.004)]],black,False)
    skin(p,[rr(s,z) for s,z in [(1.023,-.029),(1.018,-.033),(1.,-.035),(.993,-.031)]],aurum,False)
    skin(p,[rr(s,z) for s,z in [(1.082,-.012),(1.078,-.015),(1.07,-.015),(1.064,-.013)]],smoke,False)
    # Eye cover latches and work lamps on opposed mounting bosses.
    for j in sides:
        p.drum((.188*j,.014,.018),.092,.052,lip,36,X,.004)
        p.drum((.212*j,.014,.018),.078,.041,cream,36,X,.008)
        p.drum((.233*j,.014,.018),.047,.008,shell,32,X,.003)
        p.drum((.236*j,.014,.018),.031,.012,lip,32,X,.003)
        screw(p,(.244*j,.014,.018),j*X,.014,tin)
        for a in cuts(6):screw(p,(.231*j,.014+.058*sin(a),.018+.058*cos(a)),j*X,.005)
        R=ry(pi-j*.185)@rz(j*.267)
        c=V((.197*j,.048,-.099))
        def h(z):return c+R@Z*z
        slab(p,c,(.081,.112,.128),.026,porcelain,R,.008,5)
        slab(p,h(.053),(.075,.095,.048),.022,lip,R,.005,4)
        slab(p,h(.075),(.064,.077,.017),.017,alu,R,.004,5)
        slab(p,h(.083),(.054,.068,.009),.014,visorBlack,R,.003)
        slab(p,h(.089),(.045,.057,.006),.013,lit,R,.002)
        for k in [-1,1]:
            for i in [-1,1]:
                q=h(.093)+R@V((i*.009,k*.014,0))
                p.drum(q,.008,.001,lit,13,R@Z)
        for t in range(5):
            p.box((.239*j,.061,-.061-t*.009),(.004,.041,.004),lip,.0007,rx(j*.29))
        for a in [.58,.78,1.04]:
            q=dome(-pi/2+j*a,.198,.006)
            p.drum(q,.006,.001,ink,10,unit(q))
        p.drum((j*.159,-.101,-.066),.014,.023,smoke,20,X,.001)
    return p.end()

def eyeshade():
    p=Geo('EvaVisor')
    # Aspherical gold film. Match the seal outline at the margin and
    # retain a finite smooth normal close to the viewing pole.
    def at(a,t):
        y=-power(sin(a),mix(1,.862,t))
        x=power(cos(a),mix(1,.866,t))
        r=cos(t*pi/2)
        return V((x*.178*(1+.073*y*r)*r,.002+y*.161*r,-.134-.023*y*r+.010*x*x*r*r-.104*sin(t*pi/2)))
    skin(p,[[at(a,t*.99995) for a in cuts(80)] for t in steps(23)],visorGold)
    return p.end()

def chest():
    p=Geo('EvaChest')
    # Fabric-faired lower waist under the white pressure torso. All the
    # outer straps, badges and pack hardware follow the chest turn.
    for elev,rw,rd in [(.307,.226,.166),(.491,.239,.177)]:
        orb(p,(0,elev,.006),(rw,.146,rd),whitecloth,38,23,I,.781)
    def torsoRow(y,w,h,d):
        return [V((x,y,d+z)) for x,z in rounding(w,h,.119,8)]
    skin(p,[torsoRow(*v) for v in [
        (.613,.157,.158,-.021),(.583,.211,.199,-.012),(.532,.246,.206,-.009),
        (.461,.251,.213,-.006),(.348,.234,.196,-.008),(.264,.225,.183,.001),
        (.214,.206,.171,.006),(.191,.171,.155,.012)]],shell)
    # Lockable neck and shoulder bearings.
    for y,w,d,m in [(.601,.192,.042,rubber),(.607,.204,.019,smoke),(.621,.202,.013,alu),(.627,.196,.006,ink),(.633,.196,.006,stripe),(.64,.182,.014,cream),(.646,.169,.01,pad),(.652,.163,.006,lip)]:
        p.drum((0,y,-.027),w,d,m,44,Y,.0024)
    for j in sides:
        a=V((j*.224,.514,-.006))
        for offset,r,h,m in [(0,.15,.06,shell),(.032,.134,.047,lip),(.049,.133,.021,alu),(.064,.128,.019,tread)]:
            p.drum(a+X*j*offset,r,h,m,34,X,.005)
        for angle in [.085,.35,.716,1.14]:
            u=V((0,sin(angle),-cos(angle)))
            p.drum(a+u*.14,.0038,.044,smoke,8,X)
        for y in [.301,.332]:
            p.box((j*.236,y,0),(.031,.019,.229),stone,.005,rz(j*.077))
        torus(p,(j*.207,.244,-.12),X,.035,.006,smoke)
    # Octagonal telemetry counter on a forward-floating service tray.
    R=ry(pi)@rx(-.142)
    c=V((0,.414,-.212))
    def h(x,y,z):return c+R@V((x,y,z))
    for z,w,b,d,r,m in [(0,.354,.213,.094,.032,cream),(.039,.338,.198,.055,.024,lip),(.064,.314,.174,.025,.023,tin),(.074,.306,.163,.018,.017,coal)]:
        slab(p,h(0,0,z),(w,b,d),r,m,R,.005)
    pins(p,h(0,0,.084),.274,.133,.006,R)
    for j in range(6):
        pos=h((j-2.5)*.024,.021,.084)
        p.box(pos,(.018,.048,.005),black,.002,R)
        p.box(pos+R@Z*.004,(.009,.029,.004),run if j<5 else ready,.0016,R)
    printcode(p,h(.039,-.043,.084),.085,.017,R,typewhite)
    for j in sides:
        q=h(j*.112,.011,.094)
        p.drum(q,.022,.017,smoke,20,R@Z,.002)
        p.drum(q+R@Z*.01,.018,.009,black,22,R@Z,.001)
        p.box(q+R@Z*.019,(.023,.006,.008),stripe if j==1 else typewhite,.002,R@rz(.6))
        p.drum(h(j*.097,-.04,.086),.007,.006,run if j==1 else ready,12,R@Z)
        q=V((.157*j,.279,-.154))
        p.drum(q,.046,.061,rubber,28,Z,.004)
        p.drum(q-Z*.036,.044,.029,alu,20,Z,.003)
        thread(p,q-Z*.057,Z,.031,.037,bronze)
        # Retained umbilicals run over each shoulder from pack to panel.
        c0=[(.157*j,.279,-.213),(.156*j,.261,-.281),(.227*j,.368,-.266),(.228*j,.492,-.179)]
        c1=[c0[-1],(.227*j,.661,-.169),(.226*j,.711,.076),(.221*j,.638,.228)]
        cable(p,c0,.016,wire,18,20,tin)
        cable(p,c1,.0165,wire,20,23,lip)
        for path,t in [(c0,.22),(c0,.841),(c1,.21),(c1,.64),(c1,.928)]:
            pos=bz(*path,t);d=unit(bz(*path,t+.001)-pos)
            thread(p,pos,d,.0212,.024,aurum,16)
        loop=[(.205*j,.302,-.148),(.318*j,.173,-.026),(.318*j,.199,.264),(.271*j,.247,.298)]
        cable(p,loop,.017,wire,22,24,lip)
        for t in [.021,.47,.88]:
            q=bz(*loop,t);d=unit(bz(*loop,t+.002)-q)
            thread(p,q,d,.022,.029,bronze if t==.47 else alu,16)
    # Environmental pack, suspension cleats and access seams.
    c=V((0,.391,.316))
    slab(p,c-Z*.104,(.493,.642,.119),.087,rubber,I,.013,5)
    slab(p,c,(.563,.743,.268),.089,cream,I,.035,5)
    slab(p,c+Z*.075,(.558,.733,.186),.089,shell,I,.029,5)
    raised(p,c+Z*.039,.556,.745,.097,.007,.009,lip)
    for j in sides:
        q=c+X*(.128*j)+Z*.171
        slab(p,q,(.234,.496,.032),.028,cream,I,.008)
        slab(p,q+Z*.014,(.226,.487,.021),.023,shell,I,.006)
        pins(p,q+Z*.025,.185,.442,.005,I,smoke)
        p.box(q+Z*.027+Y*.132,(.167,.117,.007),lip,.003)
        for k in range(12):p.box(q+Z*.034+Y*(.085+.009*k),(.149,.0028,.008),smoke,.0006)
        printcode(p,q+Z*.026-Y*.115,.144,.063,I,smoke)
        for y in [-.244,.215]:
            q=c+Y*y+X*(.272*j)
            R=ry(j*pi/2)
            slab(p,q,(.217,.178,.047),.027,shell,R,.01)
            slab(p,q+X*(j*.021),(.145,.106,.022),.013,lip,R,.003)
            for k in range(8):
                p.box(q+X*(j*.033)+Z*((k-3.5)*.012),(.008,.074,.006),smoke,.001)
            pins(p,q+X*j*.025,.18,.14,.004,R)
        for y in [.162,-.181]:
            p.box(c+X*(j*.278)+Y*y,(.041,.082,.19),stone,.009)
        q=c+X*(j*.28)+Y*.038
        p.box(q,(.017,.187,.143),lip,.005)
        for k in range(6):p.box(q+X*(j*.012)+Y*((k-2.5)*.021),(.006,.009,.032),run if k<5 else black,.0012)
        p.box(q+X*(j*.012)+Z*.043,(.006,.129,.007),tin,.001)
        for i in sides:
            q=c+V((j*.201,i*.312,.173))
            slab(p,q,(.069,.041,.021),.008,lip)
            screw(p,q+Z*.012,Z,.008)
    for y in [-.311,.309]:
        slab(p,c+Y*y+Z*.166,(.292,.067,.021),.015,lip)
        for j in range(12):
            p.box(c+Y*y+Z*.179+X*((j-5.5)*.019),(.011,.042,.007),smoke,.002)
    for j in sides:
        p.fillet([(j*.16,.749,.292),(j*.16,.779,.306),(j*.104,.803,.31),(j*.044,.803,.31)],.012,lip,12,.012)
    return p.end()
