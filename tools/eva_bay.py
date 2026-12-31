"""EVA 35 / drill grips, bit and the service footprint at bay 03."""
from eva_parts import *
def restraint():
    p=Geo('EvaDeck')
    # Cantilever beams, press-fit wells, low-profile checker grating.
    for j in sides:
        q=V((j*.378,-.941,.773))
        p.box(q,(.054,.052,1.266),tin,.006)
        p.box(q+Y*.028,(.054,.006,1.266),smoke,.001)
        p.box(q+X*(j*.026),( .004,.009,1.184),lip)
        p.box((.379*j,-.982,.117),(.157,.243,.052),smoke,.008)
        pins(p,(.379*j,-.974,.144),.107,.183,.009)
        p.tube((.38*j,-1.072,.142),(.38*j,-.942,.539),.023,tin,8)
        p.tube((.38*j,-.951,.163),(.38*j,-1.059,.163),.032,lip,12)
        p.drum((j*.381,-.941,.193),.037,.081,alu,16,X,.003)
        screw(p,(j*.423,-.941,.193),j*X,.014)
    for z in [.274,.669,1.391]:
        p.box((0,-.94,z),(.778,.053,.048),tin,.005)
    for j in range(19):
        p.box(((j-9)*.039,-.932,.943),(.004,.032,.872),lip,.0011)
    for j in range(22):p.box((0,-.93,.514+.04*j),(.73,.029,.004),tin,.0012)
    for j in range(17):
        p.box(((j-8)*.042,-.941,1.414),(.024,.043,.002),stripe if j%2==0 else ink,0,rz(.399))
    # A dedicated mount for each boot. The heel ledge carries the
    # load and two over-centre latches wrap around the sole flange.
    for j in sides:
        c=V((.026+j*.187,-.912,1.068-j*.152));R=ry(.251-j*.062)
        def pt(x,y,z):return c+R@V((x,y,z))
        p.box(pt(0,-.012,-.05),(.195,.024,.362),lip,.005,R)
        p.box(pt(0,.022,.124),(.211,.044,.027),tin,.005,R)
        p.box(pt(0,.017,-.224),(.217,.036,.024),alu,.005,R)
        for i in sides:
            p.box(pt(i*.101,.031,-.046),(.027,.068,.329),tin,.006,R)
            p.box(pt(i*.098,.066,-.046),(.022,.007,.233),stripe,.002,R)
            for k in [-.142,.06]:
                p.drum(pt(i*.114,.038,k),.017,.014,lip,14,R@X)
                screw(p,pt(i*.123,.038,k),R@X*i,.009)
            for k in [-.194,.092]:
                p.box(pt(i*.092,.046,k),(.051,.052,.061),cream,.006,R)
                screw(p,pt(i*.096,.073,k),Y,.008)
    # Tether eye is an explicit, fixed mesh rather than a floating end.
    q=V((-.921,-.696,.226))
    slab(p,q-Z*.086,(.119,.175,.051),.019,smoke)
    pins(p,q-Z*.059,.088,.141,.007)
    p.box(q-Z*.043,(.067,.072,.044),bronze,.006)
    torus(p,q-Z*.02,X,.035,.0063,bolt,26)
    torus(p,q+Z*.016,Y,.022,.0054,alu,22)
    p.drum(q,.012,.031,bronze,14,Z,.002)
    # Independent overhead grab rail clear of the moving drawers.
    for x in [-.807,.817]:
        p.box((x,.931,.136),(.102,.133,.071),smoke,.012)
        pins(p,(x,.931,.173),.071,.097,.006)
        thread(p,(x,.931,.193),Z,.033,.056,alu)
    p.fillet([(-.807,.931,.189),(-.807,.931,.244),(.817,.931,.244),(.817,.931,.189)],.03,tin,22,.051)
    for x in [-.65,.043,.686]:
        thread(p,(x,.931,.244),X,.039,.049,lip)
        p.drum((x,.931,.244),.04,.009,stripe,24,X)
    for x in [-.372,.372]:
        for y in [.184,.624]:
            # Sockets lie exactly on the existing cap heads, with a
            # clearance for the hex tool. The retainer remains fixed.
            p.sleeve((x,y,.156),.016,.0033,.011,alu,20)
    return p.end()

def tool():
    p=Geo('EvaTool')
    # Impact driver origin is the working face of the replaceable bit.
    for z,r,h,m in [(.152,.024,.033,coal),(.168,.032,.024,tin),(.19,.038,.027,rubber),(.208,.043,.019,alu),(.23,.046,.044,coal),(.249,.047,.022,smoke)]:
        p.drum((0,0,z),r,h,m,24,Z,.003)
    for a in cuts(14):
        p.box((.046*sin(a),.046*cos(a),.233),(.005,.003,.024),tread,.001,rz(-a))
    slab(p,(0,.002,.329),(.097,.102,.189),.032,paint,I,.012,5)
    slab(p,(0,.004,.419),(.094,.092,.053),.022,lip,I,.006)
    slab(p,(0,.003,.447),(.087,.084,.011),.022,rubber,I,.004)
    slab(p,(0,.005,.453),(.071,.06,.007),.014,tin,I,.002)
    for j in sides:
        c=V((j*.049,.003,.328));R=ry(j*pi/2)
        slab(p,c,(.137,.055,.011),.012,ink,R,.004)
        slab(p,c+R@Z*.005,(.112,.039,.009),.012,pad,R,.002)
        printcode(p,c+R@Z*.01,.072,.022,R,typewhite)
        for z in [.247,.401]:screw(p,(j*.048,.021,z),j*X,.005)
        for k in range(5):
            p.box((j*.047,.008,.39+k*.011),(.006,.038,.005),coal,.001,rx(.24))
    p.box((0,.056,.336),(.062,.013,.092),cream,.003)
    p.box((0,.064,.35),(.038,.007,.043),lip,.002)
    p.box((0,.068,.353),(.017,.003,.022),run,.001)
    # Handle runs down the Y axis, trigger on the working side.
    slab(p,(0,-.112,.341),(.055,.155,.062),.015,rubber,I,.009)
    p.box((0,-.065,.302),(.031,.036,.028),stripe,.004,rx(-.11))
    for j in sides:p.box((.026*j,-.11,.346),(.007,.102,.022),pad,.002)
    slab(p,(0,-.181,.342),(.086,.039,.136),.009,paint,I,.005)
    slab(p,(0,-.212,.342),(.108,.061,.141),.011,lip,I,.009)
    for j in sides:
        c=V((.054*j,-.209,.342));R=ry(j*pi/2)
        slab(p,c,(.103,.041,.008),.006,tread,R,.002)
        for k in range(5):
            p.box(c+R@V(((k-2)*.014,0,.005)),(.007,.018,.002),run if k!=4 else ready,0,R)
    return p.end()
def bit():
    p=Geo('EvaBit')
    p.drum((0,0,.018),.007,.036,tin,6,Z)
    p.drum((0,0,.083),.009,.137,alu,20,Z,.001)
    for z,r,h,m in [(.026,.011,.004,coal),(.057,.011,.005,smoke),(.084,.012,.007,lip),(.111,.015,.029,tin),(.131,.018,.017,bronze),(.136,.018,.011,coal)]:
        p.drum((0,0,z),r,h,m,18,Z,.001)
    p.box((.009,0,.045),(.001,.003,.032),lip,.0003)
    return p.end()
def glove():
    p=Geo('EvaGrip')
    # Cabinet-facing (left) hand. Four varying padded fingers roll
    # around the trigger grip. The thumb closes from the opposite side.
    orb(p,(-.049,-.102,.369),(.041,.059,.059),cloud,24,17,I,.771)
    orb(p,(-.052,-.104,.38),(.046,.059,.052),whitecloth,22,15,I,.841)
    orb(p,(-.058,-.112,.433),(.061,.063,.068),cloud,20,14)
    for a in range(4):
        y=-.064-.026*a
        d=[0,.006,.01,.019][a]
        path=[(-.072,y-.002,.371+d),(-.096,y+.005,.291+d),(-.012,y+.013,.268+d),(.022,y,.30+d)]
        finger(p,path,.0154-.00081*a,cloth,pad)
    path=[(-.032,-.087,.399),(.049,-.082,.411),(.071,-.042,.343),(.027,-.071,.296)]
    finger(p,path,.021,whitecloth,pad)
    for z,r,t,m in [(.435,.064,.019,dusk),(.45,.066,.021,lip),(.466,.062,.013,alu)]:
        p.drum((-.061,-.118,z),r,t,m,26,Z,.003)
    R=ry(-pi/2)@rz(-.083)
    c=V((-.098,-.103,.385))
    slab(p,c,(.058,.087,.01),.009,dusk,R,.003)
    for i in range(4):
        slab(p,c+R@V((0,(i-1.5)*.018,.007)),(.043,.015,.009),.004,pad,R,.001)
    return p.end()
def hold():
    p=Geo('EvaHold')
    # Palm behind the grab rail, fingertips close back below it.
    orb(p,(0,-.014,.052),(.073,.054,.036),whitecloth,22,15,I,.801)
    orb(p,(.005,-.064,.075),(.063,.064,.046),cloud,24,15)
    for i in range(4):
        x=(i-1.5)*.031
        path=[(x,-.009,.064),(x-.004,.085,.047),(x-.003,.073,-.083),(x,-.014,-.039)]
        finger(p,path,.0171-.001*abs(i-1),cloth,pad)
    finger(p,[(-.049,-.027,.053),(-.096,-.048,.014),(-.058,-.067,-.041),(-.033,-.033,-.044)],.021,cloud,tread)
    q=V((.005,-.077,.086))
    p.drum(q,.068,.021,tread,24,unit((0,-1,.55)),.003)
    p.drum(q+V((0,.011,-.005)),.069,.009,stone,24,unit((0,-1,.55)),.002)
    for j in range(3):p.box((0,.003+.016*j,.073-.005*j),(.11,.011,.009),dusk,.002,rx(-.45))
    return p.end()
def generate():return [restraint(),tool(),bit(),glove(),hold()]
