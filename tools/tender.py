"""U35 transfer tug. Coordinates originate at the hard-capture interface.
One instance serves each moving payload, with a separate rotating lock ring.
"""
from u35_parts import *

def transfer_tug():
    chalk=mat('Ceramic fairing','d8d8d0',.32,.278)
    blueglass=mat('Objective | coated','072445',.35,.085)
    ocean=mat('Objective | multilayer','134a7a',.71,.106)
    heat=mat('Bell lining | niobium','554944',.87,.357)
    hose=mat('Harness | feed braid','d79134',.44,.414)
    glow=mat('Dock amber | tug','ff9d18',.082,.27,5)
    black=mat('Viton | isolator','151821',.15,.476)
    p=Part('Grapple')
    # The lower ring mates to the 1.24 m diameter socket on each pod.
    for h,r,l,m in [(.024,.579,.048,steel),(.069,.714,.073,graph),
                    (.117,.678,.043,silver),(.149,.693,.034,black),(.19,.635,.073,copper)]:
        p.drum((0,0,h),r,l,m,32,up,.009)
    for j in range(8):
        a=tau*j/8
        orient=R(a)
        def block(x,z,d,m,b=.012):
            p.box(orient@V((x,0,z)),d,m,b,orient)
        block(.672,.085,(.208,.105,.157),steel)
        block(.767,.081,(.136,.126,.148),orange)
        block(.777,.119,(.116,.074,.06),graph)
        p.bolt(orient@V((.787,0,.154)),.031,silver,up)
    jaw=p.finish()

    p=Part('Tug')
    for h,r,l,m in [(.213,.615,.08,black),(.282,.664,.103,steel),
                    (.323,.679,.054,silver),(.385,.606,.084,graph),(.44,.62,.083,silver)]:
        p.drum((0,0,h),r,l,m,36,up,.012)
    for j in range(12):
        a=tau*j/12+pi/12
        p.box(R(a)@V((.654,0,.347)),(.094,.083,.194),chalk,.009,R(a))
        p.bolt(R(a)@V((.713,0,.335)),.032,graph,(cos(a),sin(a),0))
    # The electronics sled includes a removable ribbed cover, safety rails,
    # ringed optical barrels and a pair of low-glare inspection lights.
    p.box((0,0,.577),(2.249,1.067,.417),graph,.115)
    p.box((0,0,.639),(2.301,1.106,.391),steel,.102)
    p.box((0,0,.773),(2.368,1.048,.227),chalk,.078)
    p.box((-.02,0,.878),(2.266,.715,.102),silver,.04)
    for x in [-.711,-.356,.473,.842]:
        p.box((x,0,.933),(.327,.662,.039),chalk,.017)
        for s in sides:p.bolt((x-.089,.247*s,.953),.019,graph,up)
    for s in sides:
        p.box((s*.337,0,.954),(.578,.507,.087),black,.032)
        for j in range(8):p.box((s*.337-.231+.066*j,0,1.005),(.027,.473,.063),graph,.012)
        p.box((0,s*.511,.623),(1.368,.16,.238),night,.041)
        for j in [-1,1]:
            p.box((j*.899,s*.531,.681),(.45,.155,.326),chalk,.044)
            p.box((j*.912,s*.595,.612),(.277,.062,.16),graph,.023)
            for i in [-1,1]:p.bolt((j*.912+i*.085,s*.632,.62),.028,silver,(0,s,0))
            p.drum((j*.591,s*.53,.627),.081,.197,steel,12,(0,s,0),.011)
            p.drum((j*.591,s*.644,.627),.073,.053,black,12,(0,s,0))
        for i in range(2):
            q=.627-.073*i
            p.line([(-.592,s*.671,q),(-.49,s*(.729+.06*i),q-.025),
                    (-.331,s*(.73+.042*i),q-.041),(.339,s*(.73+.042*i),q-.041),
                    (.492,s*(.71+.067*i),q-.027),(.594,s*.663,q)],.024,hose if not i else copper)
        for x in (-.689,.687):
            p.box((x,s*.189,.959),(.151,.077,.059),graph,.02)
        p.line([(s*.656,-.19,.941),(s*.743,-.19,1.057),(s*.744,.19,1.057),(s*.656,.19,.941)],.024,orange)
    p.box((-1.163,0,.638),(.141,.743,.352),black,.052)
    p.box((1.18,0,.637),(.124,.784,.321),graph,.042)
    for i in range(6):
        p.box((1.249,0,.526+i*.043),(.061,.691,.019),steel)
    for s in sides:
        c=(-1.211,.151*s,.644)
        for d,r,w,m in [(0,.144,.083,graph),(.052,.134,.059,copper),(.075,.124,.032,black),
                       (.083,.094,.021,ocean),(.091,.081,.028,blueglass)]:
            p.drum((c[0]-d,c[1],c[2]),r,w,m,20,(-1,0,0),.007)
        p.lathe((c[0]-.095,c[1],c[2]),[(0,.082),(.019,.074),(.029,.052),(.034,.017)],blueglass,20,(-1,0,0))
        p.ring(c[0]-.103,c[1],c[2],.09,.007,ocean,20,(-1,0,0))
        p.drum((c[0]-.121,c[1]+.019,c[2]+.026),.013,.004,silver,8,ax)
        y=s*.437
        p.box((-1.171,y,.658),(.151,.246,.243),chalk,.051)
        p.box((-1.254,y,.657),(.046,.209,.188),graph,.019)
        for j in range(4):
            for i in range(2):
                p.box((-1.278,y-.066+j*.044,.624+i*.06),(.019,.037,.043),glow,.006)
    # Recessed throats, open annular exits, no solid caps across the bells.
    def nozzle(root,vecdir,length=.334):
        d=V(vecdir).normalized()
        q=V(root)
        p.drum(q,.075,.134,graph,12,d,.011)
        p.drum(q+d*.063,.086,.032,silver,12,d)
        p.lathe(q,[(.081,.058),(.115,.054),(.218,.088),(length,.114)],heat,14,d,False)
        p.lathe(q,[(length,.1),(.217,.072),(.108,.038),(.088,.033)],black,14,d,False)
        p.drum(q+.102*d,.037,.008,night,14,d)
        p.lathe(q,[(length-.019,.113),(length,.121),(length+.011,.118),(length+.011,.099),(length-.018,.098)],copper,14,d,False)
    # Four open-web carbon/Ti arms. Truss direction is radial. Pods sit
    # above the taller battery fins, with canted opposed control nozzles.
    for i in sides:
        for j in sides:
            a=math.atan2(j*1.49,i*1.722)
            rot=R(a)
            def q(x,y,z):return rot@V((x,y,z))
            def cap(x,y,z,d,m,b=.018):p.box(q(x,y,z),d,m,b,rot)
            for k in sides:
                for z in [.416,.58]:
                    cap(1.302,k*.162,z,(1.312,.051,.047),silver,.007)
                for n in range(4):
                    x=.769+n*.283
                    z1,z2=(.412,.581) if n%2 else (.581,.412)
                    p.tube(q(x,.159*k,z1),q(x+.283,.159*k,z2),.025,steel,5)
                    p.tube(q(x,.164*k,.581),q(x+.283,-.164*k,.581),.029,chalk,6)
            for x in [.753,1.883]:
                cap(x,0,.488,(.154,.443,.264),chalk,.028)
                cap(x-.047,0,.629,(.053,.421,.035),steel,.011)
                for k in sides:p.bolt(q(x+.021,k*.149,.636),.024,graph,up)
            for k in sides:
                p.tube(q(.635,k*.069,.497),q(2.129,k*.069,.497),.019,black if k<0 else hose)
            cap(2.236,0,.474,(.911,.599,.138),graph,.082)
            cap(2.227,0,.526,(.86,.557,.159),chalk,.054)
            v=q(1,0,0)
            p.lathe(q(2.227,0,.775),[(-.384,.124),(-.323,.202),(-.268,.221),(.273,.221),(.326,.213),(.377,.149)],silver,18,v)
            for x in [1.997,2.448]:
                p.drum(q(x,0,.775),.231,.073,graph,18,v,.008)
                p.drum(q(x+.027,0,.775),.232,.017,steel,18,v)
                for k in sides:
                    cap(x,k*.287,.541,(.112,.099,.222),orange if x>2 else steel,.017)
                    p.bolt(q(x,k*.302,.651),.029,graph,up)
            p.drum(q(2.607,0,.775),.153,.101,graph,14,v,.015)
            p.drum(q(2.661,0,.775),.092,.037,copper,14,v)
            # Keep the canted nozzles outside the heat sinks on the roof.
            nozzle(q(2.665,-.104,.853),q(.271,-.269,1),.348)
            nozzle(q(2.676,.101,.821),q(.961,.354,.41),.318)
            nozzle(q(2.598,-.113,.581),q(1,-.074,-.425),.284)
    return p.finish(),jaw
