"""KITE · articulated orbital compute relay, UMBRA 35.
Metres in local X-right, Y-up, Z-forward coordinates until the last step.
Cylindrical aft radiator hinge lines, offset accordion folding axes, and
separate optics can be tested independently of the gameplay timeline.
"""
import math,os,sys,json
from math import radians,atan2,acos
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
from mathutils import Quaternion as Q
from mathutils.bvhtree import BVHTree
from array import array
studio=ROOT/'outputs'/'Studio'
collection('01   /   Kite flight components')
from flight_parts import *
bone=mat('Ceramic | pearl','d3cabb',.231,.323)
chalk=mat('Ceramic | nacre','f4f2e9',.301,.284)
lace=mat('Ceramic | titanium white','dde2e4',.553,.36)
passive=mat('Steel | graphite','475261',.821,.326)
chrome=mat('Titanium | polished','d6c7bb',.908,.228)
black=mat('Hood | absorber','080c15',.148,.459)
cowl=mat('Baffle | velvet','12141a',.188,.538)
bearing=mat('Pivot | anodized','272833',.861,.207)
teal=mat('Lens | blue green','004644',.71,.075)
window=mat('Kite | meniscus','116f7d',.941,.029)
film=mat('Filter | return','007d6e',.512,.148,.244)
pot=mat('Kite | ferrule','c06e26',.788,.188)
seal=mat('Bellows | conductive','4b4135',.675,.326)
grate=mat('Grille | carbon','242a33',.738,.386)
banding=mat('Kapton | crimped','f8aa3d',.882,.268)
wire=mat('Wire | bronze','d99036',.844,.352)
tab=mat('Dock amber | KITE','ff9929',.174,.27,6.5)
pv=mat('silicon | Kite','17295a',.47,.331)
trace=mat('Solar | microgrid','aa8349',.765,.368)
guide=mat('Marker | aerial','53afff',.194,.302,5.22)
DARK=mat('Mark | window','181a20',.151,.549)
BODY='KiteCore'
SKIN='KiteSkin'
AY=1.691;AX=1.913;AZ=7.315;BEAM=1.072;OFFSET=AY-BEAM
PIVOT=2.817;RISE=.409;SPAN=2.136;RUN=1.308
HALF=1.2;SEAM=.0595
XF=1.533;YF=.574;ZF=-7.878
ANGLE=radians(32.5)
def foil(p,z,h,r,k):
    # Deterministic gathered multilayer insulation, restrained at four corners.
    rim=plate(r,r,.467)
    nr=14;nc=10
    rings=[]
    for j in range(nr+1):
        t=j/nr
        row=[]
        for q,(a,b) in enumerate(zip(rim,rim[1:]+rim[:1])):
            for l in range(nc):
                s=l/nc
                x,y=V(a).lerp(V(b),s)
                c=sin(pi*t)**.52
                bow=.019+.042*sin(4.17*s+q)*sin(pi*t)
                pinch=.022*cos(k*4+q*2+s*23+t*2)+.013*sin(17.1*t-26.7*s)
                ridge=.007*rng.uniform(-1,1)+.018*sin(9*s+q-4*t)*sin(j*.86)
                d=1+(bow+pinch+ridge)*c/r
                row.append(cv((x*d,y*d,z+h*(t-.5)+c*(rng.uniform(-.023,.023)+.032*sin(21*s+q)))))
        rings.append(row)
    p.p.skin(rings,banding,cap=False,wrinkle=True)

def typeface(p,at,rot,s=.09):
    # Proprietary fuselage engraving in physical strips. Right/up on a
    # local tangent face. Stroke coordinates are intentionally asymmetrical.
    paths={'K':[[0,0,0,8],[5,8,0,3.1],[2.17,5.2,5.1,0]],
       'I':[[2.5,0,2.5,8]],'T':[[0,8,5.5,8],[2.75,8,2.75,0]],
       'E':[[5,8,0,8,0,0,5,0],[0,4.35,4,4.35]],
       '3':[[0,8,5,8,5,0,0,0],[1,4,5,4]],'5':[[5,8,0,8,0,4,5,4,5,0,0,0]],
       ' ':[]}
    for i,ch in enumerate('KITE 35'):
        for path in paths[ch]:
            for a in range(0,len(path)-2,2):
                x,y,u,v=path[a:a+4]
                w=s/8
                centre=(i-3)*7.52+(x+u)*.5-2.5
                loc=V(at)+rot@V((w*centre,w*((y+v)*.5-4),0))
                p.box(loc,((math.hypot(x-u,y-v)+.45)*w,w*.92,.0025),DARK,0,rot@rz(atan2(v-y,u-x)))

def forward(p):
    # Eight cam latches, each with a protected indicator. Three separate
    # recessed umbilicals on the central service face.
    p.face([(7.654,1.062),(8.276,1.228),(8.81,1.186)],.473,night)
    p.face([(8.57,1.21),(8.805,1.226),(8.881,1.185)],.535,graph)
    p.face([(8.07,1.223),(8.236,1.258),(8.706,1.258),(8.888,1.131),(8.921,1.086),(8.921,.994),
        (8.876,.952),(8.73,.952),(8.73,1.071),(8.07,1.132),(8.07,1.223)],.504,bone,open=True)
    p.face([(8.812,1.001),(8.919,.993),(8.971,.948),(8.971,.894),(8.94,.851),
       (8.849,.843),(8.812,1.001)],.516,bearing,open=True)
    p.face([(8.843,.864),(8.895,.846)],.534,grate)
    p.face([(8.879,.779),(8.912,.762)],.537,passive)
    p.face([(8.916,.755),(8.922,.737)],.534,graph)
    for i in range(8):
        a=i*pi/4;rot=rz(a)
        def block(x,y,z,d,m,b=0):
            p.box(rot@V((x,y,z)),d,m,b,rot)
        r=(1.269 if i%2==0 else 1.349)
        size=.992 if i%2==0 else .799
        block(0,r-.02,8.461,(size,.082,.53),chalk,.023)
        block(0,r+.022,8.473,(size*.82,.005,.017),passive)
        block(0,r+.023,8.321,(size*.23,.01,.156),steel,.004)
        for s in sides:
            p.bolt(rot@V((s*size*.406,r+.022,8.611)),.018,rot@Y)
            p.bolt(rot@V((s*.261,.759 if i%2==0 else .782,8.929)),.014,Z)
        block(0,.85 if i%2==0 else .887,8.929,(.328,.081,.068),black,.012)
        for j in range(7):
            block((j-3)*.039,.85 if i%2==0 else .887,8.968,(.012,.065,.024),passive)
        rot=rz(a+pi/8)
        block(0,1.051,8.931,(.147,.311,.11),passive,.021)
        block(0,1.041,8.993,(.111,.246,.047),pot,.012)
        block(0,1.046,9.021,(.069,.169,.014),tab,.004)
        for s in sides:p.bolt(rot@V((s*.143,1.04,8.953)),.017,Z)
    for i in range(3):
        a=i*tau/3
        at=rz(a)@V((0,.301,8.92))
        p.sleeve(at+Z*.01,.226,.017,.093,chrome,44)
        p.sleeve(at+Z*.02,.192,.016,.085,bearing,48)
        p.drum(at+Z*.012,.179,.025,black,40,Z)
        p.sleeve(at+Z*.024,.097,.008,.017,seal,28)
        p.sleeve(at+Z*.036,.042,.008,.012,copper,20)
        for j in range(6):
            v=at+rz(j*tau/6)@V((.067,0,.034))
            p.drum(v,.009,.015,gold,6)
    for side in sides:
        d=side*X
        p.box((side*1.262,0,8.126),(.204,.522,.291),bearing,.029)
        p.box((side*1.358,0,8.119),(.065,.381,.198),steel,.023)
        for j in range(5):p.box((side*1.394,(j-2)*.053,8.12),(.012,.027,.162),night)
        p.tube((side*.381,.952,8.156),(side*.381,1.145,7.458),.064,chrome,18)
        p.tube((side*.344,1.235,8.111),(side*.344,1.207,7.347),.045,passive,16)
        p.fillet([(side*.55,.761,7.926),(side*.567,1.098,7.691),(side*.567,1.105,6.429)],.038,copper)
        for offset in [-.103,.094]:
            p.tube((side*1.073,offset,8.255),(side*1.073,offset,6.211),.043,chrome)
    p.box((0,1.276,8.385),(.437,.039,.298),bearing,.017)
    for j in range(5):p.box((0,1.302,8.28+j*.048),(.371,.021,.022),grate,.005)

def core(p):
    p.face([(-8.96,.71),(-8.46,1.023),(-7.05,1.012),(-6.72,.924),(8.038,.963)],.47,graph)
    p.face([(-7.69,.964),(7.87,1.018)],.499,night)
    p.face([(-8.956,.733),(-8.872,.919),(-8.528,1.055),(-6.64,.993)],.489,passive)
    # Two independently removable compute trays. End faces are pressure
    # shields around the fittings, not habitable volume.
    for k,(centre,h) in enumerate([(4.684,4.046),(-3.084,4.282)]):
        p.face([(centre-h*.5-.073,1.021),(centre-h*.5,1.143),(centre+h*.5,1.143),(centre+h*.5+.074,1.016)],.389,graph)
        for i in range(8):
            rot=band(i)
            n=rot@Y
            def panel(x,r,z,d,m,b=0):
                p.box(rot@V((x,r,centre+z)),d,m,b,rot)
            if i%2==1 or i==0 or i==4:
                y=1.306 if i%2 else 1.189
                # Clear the chamfer corners with individual shingle edges.
                w=.57 if i%2 else 1.253
                panel(0,y-.041,0,(w+.047,.082,h+.092),steel,.019)
                for j in range(3):
                    z=(j-1)*h/3
                    col=(chalk,bone,white)[(j+i+k)%3]
                    panel(0,y+.022,z,(w,.066,h/3-.021),col,.013)
                    for side in sides:
                        panel(w*.34*side,y+.056,z-h/6+.107,(.049,.008,.073),silver)
                        p.bolt(rot@V((w*.355*side,y+.056,centre+z+h/6-.126)),.012,n,False)
                    if i==7 and not k and j==2:
                        # Markings follow the 45 degree upper starboard flat.
                        typeface(p,rot@V((0,y+.058,centre+z)),rot@ry(-pi*.5)@rx(-pi*.5),.137)
                    elif i%2 and j==1:
                        panel(0,y+.054,z-.028,(w*.31,.007,.124),silver)
                        panel(0,y+.061,z-.041,(w*.17,.007,.077),steel)
                if not i:
                    panel(-.117,y+.09,0,(.493,.095,h-.13),inox,.024)
                    for j in range(4):
                        z=(j-1.5)*.925
                        panel(-.117,y+.144,z,(.455,.078,.604),chalk,.014)
                        panel(-.117,y+.184,z+.067,(.414,.047,.407),grate,.008)
                        for f in range(5):panel(-.117,y+.212,z+.19-.059*f,(.372,.012,.014),passive)
                    for j in range(12):
                        panel(.372,y+.053,.138*j-1.74,(.152,.006,.056),night)
                if i==4:
                    panel(0,y+.058,.467,(.442,.124,1.064),steel,.032)
                    panel(0,y+.136,.467,(.351,.032,.721),graph,.012)
        for side in sides:
            dx=X*side
            def slat(x,y,z,d,m,b=0):p.box((x*side,y,z+centre),d,m,b)
            slat(1.118,-.018,0,(.158,1.22,h-.04),cowl,.043)
            for j in range(3):
                z=(j-1)*(h-.165)/3
                if j==(0 if k else 1):
                    slat(1.208,.038,z,(.157,1.113,1.209),grate,.038)
                    for r in range(10):
                        y=(r-4.5)*.097+.035
                        slat(1.304,y,z,(.093,.035,1.012),passive,.009)
                        slat(1.357,y+.012,z,(.014,.009,1.014),chrome)
                    for g in sides:
                        slat(1.325,.04,z+g*.556,(.108,1.035,.074),seal,.009)
                else:
                    slat(1.198,.028,z,(.144,.973,1.06),steel,.029)
                    slat(1.284,.105,z,(.059,.711,.854),passive,.022)
                    slat(1.315,.114,z,(.037,.607,.702),night,.012)
                    slat(1.337,.119,z,(.022,.477,.617),graph,.009)
                    slat(1.356,.233,z+.151,(.015,.059,.176),bone,.005)
                    slat(1.218,-.531,z,(.188,.126,1.166),copper,.009)
                    for t in sides:
                        for y in (-.203,.411):p.bolt((side*1.328,y,z+centre+.377*t),.019,dx)
                    slat(1.291,-.36,z+.165,(.042,.063,.179),orange,.007)
            for j in (0,1):
                slat(1.108,.659+j*.078,0,(.136,.053,h+.215),silver if j==0 else steel,.01)
                slat(1.06,-.802-j*.096,0,(.126,.075,h+.062),steel if j==0 else chalk,.009)
            for z in (-h*.5,h*.5):
                slat(1.196,-.065,z,(.342,1.466,.199),passive,.033)
                slat(1.312,-.062,z,(.148,1.241,.227),bone,.025)
                for y in (-.411,.35):p.bolt((side*1.392,y,z+centre),.026,dx)
            for g in sides:
                slat(1.184,-.691,g*1.606,(.541,.313,.31),grate,.023)
                slat(1.436,-.694,g*1.605,(.129,.304,.274),silver,.018)
                slat(1.502,-.654,g*1.605,(.021,.129,.16),bearing,.008)
                p.bolt((side*1.517,-.654,centre+g*1.605),.039,dx)
    # Service collars and pleated MLI on each of the two transition bays.
    for n,(z,r,w) in enumerate(((1.577,1.176,1.247),(-5.949,1.089,1.117))):
        p.face([(z-w*.5-.35,r-.171),(z+w*.5+.35,r-.171)],.511,cowl)
        foil(p,z,w,r,n)
        for j in sides:
            k=z+j*w*.5
            p.face([(k-.053,r+.027),(k-.049,r+.06),(k+.053,r+.06),(k+.062,r+.018)],.493,wire)
            p.face([(k+j*.127,r+.031),(k+j*.222,r+.034)] if j>0 else [(k+j*.222,r+.034),(k+j*.127,r+.031)],.445,bearing)
            for side in sides:
                p.box((side*.737,-.657,k),(.18,.246,.226),seal,.024)
                p.box((side*1.137,.406,k),(.177,.168,.243),steel,.018)
        p.box((0,r+.048,z-.186),(.756,.047,.124),chrome,.016)
        p.box((0,r+.168,z+.118),(.494,.187,.536),bone,.04)
        p.box((0,r+.264,z+.138),(.271,.069,.323),steel,.02)
    # Copper supply, larger return and a narrow fibre tray. Cross sections
    # change at unions, with bracket-mounted sensors and strain relief.
    for j,z in enumerate([7.615,7.214,6.953,2.485,.516,-.583,-.836,-5.393,-6.835,-8.642]):
        r=[1.112,1.081,1.114,1.17,1.114,1.058,1.132,1.111,1.108,1.086][j]
        p.face([(z-.098,r-.051),(z-.052,r),(z+.084,r),(z+.098,r-.041)],.45,steel if j%2 else bearing)
        p.face([(z-.057,r+.016),(z-.021,r+.016)],.48,chrome)
        for side in sides:
            p.box((side*.55,-.891,z),(.264,.179,.173),grate,.02)
            p.box((side*1.045,.557,z),(.16,.184,.214),bone,.031)
    for side in sides:
        for j,(rad,m,h) in enumerate(((.066,chrome,-.702),(.039,copper,-.866),(.019,seal,-.956))):
            x=(1.284-.038*j)*side
            def run(x,y,z):return (side*x,y,z)
            p.fillet([run(.761,-.716,8.07),run(1.206,h,7.787),(x,h,5.1),(x,h,3.061),
             (x,h-.101,2.379),(x,h-.101,-.952),(x,h,-1.456),(x,h,-4.427),
             (x*.926,h,-5.738),(x*.926,h,-6.617),run(.568,-.575,-7.399)],rad,m,14 if j==0 else 9)
            for q,z in enumerate([7.56,6.405,4.8,3.17,1.82,.186,-1.818,-3.157,-4.605]):
                y=h-(.101 if -.99<z<2.957 else 0)
                p.drum((x,y,z),rad*1.31,.129,bearing,12)
                p.drum((x,y,z+.029),rad*1.421,.047,silver if j!=1 else wire,12)
        p.fillet([(side*1.104,.435,5.345),(side*1.445,.435,5.345),(side*1.445,.435,3.012),
          (side*1.445,-.24,3.012),(side*1.405,-.24,.171),(side*1.259,-.389,-.395),(side*.65,-.4,-.395)],.068,chrome,16,.184)
        p.fillet([(side*1.197,.014,4.91),(side*1.39,.014,4.91),(side*1.434,.014,6.526),
           (side*1.374,.491,6.773),(side*1.374,.491,7.815),(side*.602,.449,7.815)],.037,wire)
        p.fillet([(side*.825,.241,-.519),(side*1.339,.423,-.519),(side*1.372,.423,-1.651),
           (side*1.459,.342,-1.742),(side*1.459,.342,-3.212),(side*.733,.17,-3.212)],.049,chrome)
        for z in [7.09,3.077,1.94,-1.356,-2.046,-4.351]:
            x=1.123*side
            p.box((x,-.937,z),(.382,.361,.254),passive,.023)
            p.box((x,-1.056,z),(.35,.113,.282),bone,.017)
            p.bolt((x,-1.116,z),.045,-Y)
        # Two-jaw side panels carry the central rotary bearing shoulders.
        p.box((1.208*side,.298,1.286),(.711,1.018,1.675),seal,.074)
        p.box((1.585*side,.402,1.287),(.306,.884,1.157),chalk,.068)
        for j in range(4):
            p.box((1.754*side,.691-j*.177,1.31),(.052,.042,.551),graph,.009)
        for loc,r,l,m in [(1.763,.394,.37,passive),(1.91,.566,.234,steel),(2.066,.512,.185,cowl),
                (2.186,.564,.112,passive),(2.256,.572,.047,wire),(2.307,.528,.059,chrome),
                (2.396,.428,.161,bearing),(2.514,.252,.116,steel),(2.561,.289,.052,night)]:
            p.drum((side*loc,RISE,RUN),r,l,m,36,side*X,.014)
        for k in range(16):
            a=tau*k/16
            p.bolt((side*2.34,RISE+.482*sin(a),RUN+.482*cos(a)),.021,X*side)
        p.fillet([(side*1.153,.65,2.441),(side*1.586,.65,2.441),(side*1.994,.65,2.362),
            (side*1.994,.655,RUN+.373)],.062,pot,12)
        for z in (-6.888,6.94):
            # Four recessed cold gas nozzles with black annular throats.
            p.box((side*.946,-.974,z),(.383,.277,.621),bone,.043)
            p.box((side*1.111,-.989,z),(.148,.266,.552),seal,.027)
            for j in sides:
                for y in (-.932,-1.081):
                    p.lathe((side*1.174,y,z+j*.107),[(0,.06),(.09,.042),(.153,.076),(.158,.071),(.103,.039)],inox,14,X*side)
                    p.drum((side*1.31,y,z+j*.107),.057,.016,black,14,X*side)
    for dist in (-.435,.435):
        p.line([(dist,1.013,7.867),(dist,1.058,7.462),(dist,1.107,-7.727)],.057,passive,12)
    for i in range(12):
        z=1.92-i*.214
        p.box((-.21,1.112,z),(.54,.157,.065),bearing,.009)

def outriggers(p):
    # The optical axis is 0.563 m above the azimuth bearing. The centre
    # of the beam straddles the chamfered pressure shell.
    p.box((0,1.151,AZ),(1.189,.292,.398),bone,.039)
    p.box((0,1.299,AZ),(.744,.017,.294),chalk,.007)
    for side in sides:
        at=side*AX
        p.box((1.284*side,.953,AZ),(1.35,.235,.36),bone,.031)
        p.box((side*.676,1.091,AZ),(.422,.224,.366),chalk,.015,rz(-side*.624))
        p.box((side*1.036,.839,AZ),(.585,.132,.149),steel,.026)
        p.tube((side*.955,.404,AZ),(side*1.681,.964,AZ),.061,passive)
        p.tube((side*1.211,.598,AZ),(side*1.649,.951,AZ),.031,chrome)
        p.box((side*1.366,.934,AZ+.165),(.362,.084,.055),chalk,.011)
        p.box((side*1.366,1.071,AZ),(.428,.038,.111),silver,.009)
        p.drum((at,.949,AZ),.395,.215,chalk,10,Y,.022)
        p.drum((at,1.056,AZ),.317,.029,bearing,38,Y,.009)
        p.box((at,.958,AZ+.372),(.292,.114,.036),black,.012)
        p.box((at,.958,AZ+.393),(.219,.057,.022),tab,.009)
        p.bolt((1.13*side,1.072,AZ+.051),.021,Y)
        for r in [0,1,2]:
            s=side
            p.fillet([(s*.588,.799,AZ-.718),(s*.662,.796,AZ-.37-r*.088),
                (s*1.313,.966,AZ-.276-r*.022),(s*1.899,.965,AZ-.244-r*.042)],.022,wire if r==0 else passive)
        for i in range(5):
            p.bolt((side*(.143+.162*i),1.274-.101*max(0,i-2),AZ+.178),.014,Z)
def hardware(p):
    p.face([(-8.966,.613),(-8.94,.78),(-8.827,.948),(-8.542,.959)],.491,bone)
    for j in range(3):
        a=tau*j/3
        at=rz(a)@V((0,.359,-8.867))
        p.lathe(at,[(0,.141),(.093,.123),(.175,.181),(.209,.218),(.198,.202),(.125,.094)],silver,30,-Z)
        p.drum(at-Z*.154,.142,.015,black,28,Z)
    for side in sides:
        p.box((side*1.034,0,ZF),(.316,1.612,1.532),bone,.047)
        for v in sides:
            y=v*YF
            p.box((side*1.193,y,ZF),(.302,.366,1.114),steel,.036)
            p.box((side*1.258,y,ZF),(.121,.237,1.245),chalk,.024)
            pivot=V((side*XF,y,ZF))
            for j in sides:
                p.box((side*1.381,y,ZF+j*.552),(.308,.251,.181),chalk,.02)
                p.drum(pivot+Z*j*.56,.141,.176,steel,24)
                p.drum(pivot+Z*j*.631,.112,.073,chrome,20)
                p.bolt(pivot+Z*j*.672,.059,Z*j)
            p.drum(pivot,.078,1.257,bearing,18)
            p.fillet([(side*.897,y,-6.186),(side*1.173,y+v*.207,-6.618),(side*1.176,y+v*.207,ZF+.771),(side*1.33,y,ZF+.59)],.042,copper)
        p.box((side*.72,.892,-7.119),(.359,.286,.691),steel,.026)
        p.box((side*.72,1.019,-7.119),(.371,.153,.532),bone,.026)
        p.box((side*.72,1.103,-7.179),(.271,.053,.281),graph,.014)
        p.drum((side*.619,1.174,-7.696),.15,.33,chalk,12,Y,.02)
        p.drum((side*.619,1.341,-7.696),.121,.039,black,12,Y)
        p.drum((side*.619,1.382,-7.696),.076,.147,chrome,14,Y)
    for y,r,h,m in [(1.115,.195,.344,bone),(1.358,.139,.241,passive),(1.517,.08,.124,steel),
                   (1.844,.036,.739,chrome),(2.043,.016,.606,silver),(2.348,.024,.063,guide)]:
        p.drum((0,y,-6.936),r,h,m,12,Y)
    p.box((0,1.161,-7.812),(.502,.206,.712),chalk,.036)
    p.box((0,1.262,-7.832),(.484,.052,.492),black,.015)
    for j in range(7):p.box((0,1.291,-7.951+j*.049),(.406,.019,.017),passive)
    p.box((0,-.964,-7.855),(.612,.315,1.871),passive,.062)
    p.box((0,-1.128,-7.974),(.506,.117,.754),bone,.034)
    for i in sides:p.box((i*.135,-1.195,-8.114),(.14,.023,.22),guide,.007)
def bracket():
    p=Geo('KiteAz')
    for y,r,h,m in ((.026,.309,.042,steel),(.067,.295,.05,bearing),(.103,.266,.032,chrome),(.134,.258,.032,copper)):
        p.drum((0,y,0),r,h,m,36,Y,.006)
    p.box((0,.186,0),(.724,.12,.398),bone,.025)
    for j in range(16):
        a=tau*j/16
        p.bolt((.282*cos(a),.048,.282*sin(a)),.014,Y)
    for s in sides:
        # Elevation arms. The bridge is deliberately lower than the body
        # of the barrel through the rated elevation interval.
        p.box((s*.331,.34,-.042),(.084,.505,.224),chalk,.017,rx(.16))
        p.box((s*.334,.468,.027),(.086,.391,.151),bone,.015,rx(-.221))
        p.drum((s*.337,OFFSET,0),.128,.097,bone,28,X,.012)
        p.drum((s*.387,OFFSET,0),.096,.034,passive,28,X)
        p.drum((s*.409,OFFSET,0),.083,.016,chrome,24,X)
        p.drum((s*.421,OFFSET,0),.044,.017,grate,12,X)
        p.drum((s*.429,OFFSET,0),.032,.014,wire,8,X)
        p.bolt((s*.388,.246,-.014),.022,X*s)
        p.line([(s*.361,.204,-.191),(s*.391,.222,-.17),(s*.391,.323,-.137),
                (s*.391,.411,-.09),(s*.392,OFFSET-.044,-.031)],.012,wire)
    return p.end()
def telescope():
    p=Geo('KiteMonocular')
    for z,r,h,m in [(-.19,.229,.232,bone),(-.283,.173,.112,silver),(-.002,.266,.273,graph),
      (.139,.267,.063,bearing),(.189,.251,.044,chrome),(.269,.26,.12,bearing),(.341,.282,.056,passive),
      (.386,.285,.053,black),(.413,.271,.032,copper),(.428,.258,.036,cowl)]:
        p.drum((0,0,z),r,h,m,48,Z,.007)
    p.box((0,0,-.174),(.482,.411,.252),bone,.052)
    p.box((0,.197,-.181),(.302,.06,.244),white,.017)
    for side in sides:
        p.drum((side*.266,0,0),.086,.043,steel,28,X)
        for j in range(3):p.box((side*.242,(j-1)*.069,-.189),(.018,.029,.096),passive,.006)
    for j in range(30):
        rot=rz(j*tau/30)
        p.box(rot@V((0,.26,.27)),(.016,.014,.101),grate,0,rot)
    for j in range(12):
        rot=rz(j*tau/12)
        p.bolt(rot@V((0,.247,.45)),.008,Z,False)
    for r,w,z,m in [(.237,.011,.457,steel),(.227,.007,.485,black),(.211,.006,.469,passive),
             (.193,.009,.452,film),(.18,.006,.46,cowl),(.165,.006,.463,teal)]:
        p.sleeve((0,0,z),r,w,.041,m,44)
    p.drum((0,0,.449),.182,.019,black,44,Z)
    for r in [.117,.131,.147,.157]:
        p.sleeve((0,0,.461),r,.003,.007,teal,44)
    instrument=p.end()
    p=Geo('KiteGlass')
    p.lathe((0,0,.457),[(.0,.166),(.009,.166),(.019,.143),(.027,.112),(.034,.077),(.038,.04),(.039,0)],window,64,Z)
    return instrument,p.end()
def roll_shaft():
    p=Geo('KiteHub')
    for x,r,l,m in [(-.208,.312,.034,wire),(-.169,.318,.066,graph),(-.128,.294,.038,silver),(-.094,.241,.056,passive)]:
        p.drum((x,0,0),r,l,m,40,X,.009)
    p.box((-.122,0,0),(.065,.16,1.942),passive,.015)
    p.box((-.096,0,0),(.099,.174,.852),graph,.022)
    for side in sides:
        p.tube((-.168,0,side*.206),(-.094,0,side*.766),.048,chrome,12)
        p.box((-.064,0,.76*side),(.133,.098,.197),steel,.011)
        p.drum((0,0,.76*side),.062,.198,pot,22,Z,.007)
        p.drum((0,0,.76*side),.029,.272,steel,18)
        p.drum((0,0,side*.338),.047,.322,passive,16)
        p.box((-.041,0,.338*side),(.098,.067,.303),bearing)
    return p.end()

def array_plate(i):
    p=Geo('KitePanel'+str(i))
    lo=.071 if not i else .027
    hi=SPAN-(.024 if i<2 else .004)
    hot=.023
    centre=(lo+hi)/2
    w=hi-lo
    p.box((centre,-.008,0),(w,.034,2*HALF),bearing,.005)
    p.box((centre,.009,0),(w-.021,.032,2*HALF-.023),pv,.003)
    # The glass model carries a seven-by-eight cell contact pattern.
    # The live renderer adds fine finger metallization at close range.
    for j in range(1,8):
        z=-HALF+j*HALF/4
        p.box((centre,.0256,z),(w-.016,.001,.0026),trace)
    for j in range(1,7):
        p.box((lo+j*w/7,.0258,0),(.0032,.0016,2*HALF-.016),trace)
    for side in sides:
        x=lo+.013 if side<0 else hi-.013
        p.box((x,.001,0),(.026,.056,2*HALF),wire,.005)
        p.box((x,.033,0),(.013,.008,2*HALF-.031),chrome)
        p.box((centre,.0,HALF*side),(w-.01,.055,.043),wire,.009)
        p.box((centre,-.009,(HALF-.015)*side),(w-.013,.041,.048),passive,.004)
        for j in range(7):
            x=lo+w*(j+.5)/7
            p.box((x,.002,side*(HALF+.022)),(.059,.063,.041),silver,.007)
            p.bolt((x,.003,side*(HALF+.041)),.013,side*Z)
        for x in [lo+.063,hi-.063]:
            p.box((x,.004,side*(HALF-.043)),(.124,.071,.114),passive,.012)
            p.bolt((x,.041,side*(HALF-.043)),.017,Y)
        p.box((centre,-.027,.611*side),(w,.013,.061),steel,.003)
        p.box((centre,-.026,.719*side),(w-.021,.012,.019),silver)
    def hinge(start,side):
        x=0 if start else SPAN
        dx=1 if start else -1
        if start and i==0:
            y=0
            for j in [-1,1]:
                z=.76*side+j*.156
                p.sleeve((0,0,z),.045,.011,.101,bearing,20)
                p.box((.086,0,z),(.083,.064,.097),silver,.014)
                p.drum((0,0,z+j*.051),.041,.021,chrome,14)
                p.bolt((0,0,z+j*.061),.023,Z*j)
            return
        if not start and i==2:
            p.box((x,.001,side*.819),(.061,.077,.309),bearing,.012)
            p.drum((x+.042,0,side*.819),.053,.051,gold,16,X)
            p.drum((x+.07,0,side*.819),.023,.024,guide,14,X)
            return
        y=(-1 if (i-int(start))==0 else 1)*SEAM
        # Knuckles on one half occupy the central third. Neighbouring
        # lugs bracket them on either side without sharing a triangle.
        centreZ=side*.875
        for j in ([0] if start else [-1,1]):
            z=centreZ+j*.121;size=.133 if not j else .094
            p.drum((x,y,z),.026,size,steel if start else pot,18,Z,.004)
            p.box((x+.049*dx,y*.691,z),(.075,.025,size-.017),silver,.006,rz(-dx*(1 if y>0 else -1)*.41))
            if j:p.drum((x,y,z+.041*j),.019,.042,chrome,12)
        p.box((x+dx*.112,y*.431,centreZ),(.141,.023,.365),passive,.006)
        for j in [-1,1]:p.bolt((x+dx*.112,.034*(1 if y>0 else -1),centreZ+j*.121),.014,Y*(1 if y>0 else -1))
    for side in sides:
        hinge(True,side);hinge(False,side)
    return p.end()

def vane():
    p=Geo('KiteRest')
    p.sleeve((0,0,0),.112,.028,.868,passive,28)
    # Fork avoids the fixed side of the pin even at full travel.
    for side in sides:
        z=.312*side
        p.box((.291,0,z),(.361,.167,.182),steel,.013)
        p.box((.229,.001,z),(.247,.191,.204),bone,.013)
        p.box((.407,0,z),(.299,.186,.117),silver,.017)
        p.sleeve((0,0,side*.399),.119,.025,.069,chrome,28)
    p.box((.427,0,0),(.244,.172,.814),chalk,.021)
    p.drum((.521,0,0),.193,.115,bearing,28,X,.014)
    p.drum((.571,0,0),.18,.041,chrome,32,X,.005)
    p.drum((.589,0,0),.133,.031,seal,28,X)
    mount=p.end()
    p=Geo('KiteVane')
    p.drum((.633,0,0),.144,.049,wire,28,X,.008)
    p.drum((.664,0,0),.187,.074,bearing,28,X,.008)
    poly=[(.686,-1.248),(.815,-1.418),(3.183,-1.418),(3.416,-1.126),(3.416,1.126),
      (3.183,1.418),(.815,1.418),(.686,1.248)]
    def resize(w,h):return [(1.877+(a-1.877)*w,b*h) for a,b in poly]
    p.shield(poly,0,.119,passive,O,rx(-pi*.5),.024)
    p.shield(resize(.935,.937),0,.154,bone,O,rx(-pi*.5),.018)
    p.shield(resize(.865,.897),0,.173,white,O,rx(-pi*.5),.014)
    for s in sides:
        for j in range(18):
            x=.858+j*.131
            z=1.201-max(0,.926-x)*1.11-max(0,x-3.031)*1.25
            p.box((x,s*.089,0),(.101,.047,z*2),chalk,.012)
            p.box((x+.057,s*.0875,0),(.016,.005,z*1.98),steel)
        path=[(.647,.073*s,.153),(.681,.073*s,.737),(.719,.073*s,1.342),(.729,.073*s,1.501),
              (3.169,.073*s,1.501),(3.46,.073*s,1.139),(3.46,.073*s,-1.139),
              (3.169,.073*s,-1.501),(.787,.073*s,-1.501),(.735,.073*s,-1.334),(.693,.073*s,-.661),(.649,.073*s,-.137)]
        p.fillet(path,.027,wire,10,.157)
        for j in range(6):
            x=.764+j*.471
            z=1.447*s
            p.box((x,0,z),(.084,.224,.168),passive,.012)
            p.box((x,.115,z),(.073,.032,.126),chrome,.007)
            p.bolt((x,.136,z),.019,Y)
        p.box((2.083,0,1.376*s),(2.11,.193,.044),silver,.007)
        p.box((3.326,0,.611*s),(.136,.232,.142),steel,.019)
        p.box((3.337,.123,.611*s),(.065,.042,.119),orange,.007)
    return mount,p.end()

def coarse():
    # An independent, bounded LOD for appearing alongside several other
    # vehicles. All parts share one opaque program and one transform.
    p=Geo('KiteFleet')
    p.drum((0,0,0),1.167,17.69,graph,8,Z)
    p.drum((0,0,8.36),1.312,1.222,bone,8,Z)
    p.drum((0,0,8.981),1.061,.193,grate,8,Z)
    for k in range(8):
        rot=rz(tau*(k+.5)/8)
        p.box(rot@V((0,1.023,9.028)),(.154,.223,.146),tab,0,rot)
    for z in [4.806,-3.135]:
        p.drum((0,0,z),1.27,3.916,chalk,8)
        for s in sides:
            p.box((1.123*s,.035,z),(.389,1.227,3.283),grate)
            p.box((1.074*s,-.65,z),(.4,.372,4.273),silver)
            p.box((.687*s,.913,z),(.361,.168,3.817),white,0,rz(-s*pi/4))
    for z in [1.812,-5.863]:
        p.drum((0,0,z),1.33,1.239,gold,8)
    p.box((0,.955,AZ),(4.241,.251,.438),chalk)
    p.drum((0,1.768,-6.927),.052,1.37,silver,6,Y)
    for s in sides:
        p.drum((s*AX,1.521,AZ),.326,.884,steel,8)
        p.drum((s*AX,1.521,AZ+.449),.241,.111,teal,8)
        p.box((s*AX,1.244,AZ),(.412,.627,.38),bone)
        p.drum((s*1.977,RISE,RUN),.531,1.729,steel,8,X)
        v=V((s*PIVOT,RISE,RUN))
        q=rx(.154)@ry(pi if s<0 else 0)
        for j in range(3):
            p.box(v+q@V(((j+.5)*SPAN,0,0)),(SPAN-.057,.051,2*HALF),pv,0,q)
            p.box(v+q@V((j*SPAN,0,0)),(.059,.072,2*HALF),wire,0,q)
        for t in sides:
            p.box(v+q@V((1.5*SPAN,0,t*HALF)),(3*SPAN,.065,.034),copper,0,q)
            foot=V((s*XF,t*YF,ZF))
            q=rz(s*t*ANGLE+(pi if s<0 else 0))
            p.box(foot+q@V((1.663,0,0)),(3.456,.211,2.373),bone,0,q)
            p.box(foot+q@V((1.823,0,0)),(2.992,.104,2.759),chalk,0,q)
            p.box(foot+q@V((3.312,0,0)),(.111,.141,2.376),wire,0,q)
    return p.end()

core_mesh=Geo(BODY)
core(core_mesh);forward(core_mesh);outriggers(core_mesh);hardware(core_mesh)
bus=core_mesh.end()
turret=bracket()
head,glass=telescope()
shaft=roll_shaft()
blanket=[array_plate(i) for i in range(3)]
rest,panel=vane()
fleet=coarse()
prototypes=[bus,turret,head,glass,shaft,*blanket,rest,panel,fleet]
bpy.context.view_layer.update()
spp=int(os.getenv('UMBRA_KITE_AO','14'))
if spp:
    for o in [bus,turret,head,shaft,rest,panel]:
        vertex_shade(o,spp)
export('kite',vertex_colors=True)
print('GLB READY',sum(len(o.data.polygons) for o in prototypes),flush=True)

# The Blender take and the browser consume exactly the same axes, joint
# spacings and easing. Each leaf has an opposing seam offset, so a flat-fold
# fits all three pieces without changing thickness or stretching a cell.
s=scene
s.name='UMBRA 35   /   KITE'
s.frame_start=1;s.frame_end=720;s.render.fps=24
s.render.engine='CYCLES';s.cycles.samples=56
s.cycles.use_denoising=True
s.render.resolution_x=3840;s.render.resolution_y=2160;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.film_transparent=False
with bpy.data.libraries.load(str(studio/'UMBRA-35-Sunrise.blend'),link=False) as (src,dst):
    dst.collections=[name for name in src.collections if name[:2] in ['05','06']]
    dst.worlds=[name for name in src.worlds if name.startswith('Near space')]
for c in dst.collections:s.collection.children.link(c)
s.world=dst.worlds[0]
for o in list(s.objects):
    if o.type=='LIGHT' and o.data.type!='SUN':o.hide_render=True
s.frame_set(588)
eye=V((8.845953,7.293694,20.343321))
look=V((.599164,-1.063061,.195683))
top=V((-.171028,.932898,-.316939)).normalized()
def navbasis(forward,zenith):
    east=forward.cross(zenith).normalized()
    north=zenith.cross(east).normalized()
    return M((north,east,zenith)).transposed()
def alignment():
    start=V((0,31.26,0))
    earth=(start-s.objects['Earth surface | NASA GIBS'].location).normalized()
    az=(s.objects['Solar image | geometric occultation'].location-start).normalized()
    aim=(look-eye).normalized()
    east=aim.cross(top).normalized()
    theta=acos(1/1.067)-.075
    zenith=cv(top*cos(theta)-aim*sin(theta))
    horizontal=cv((aim*cos(theta)+top*sin(theta))*cos(.367)+east*sin(.367))
    return navbasis(az,earth)@navbasis(horizontal,zenith).transposed()
basis=alignment()
collection('02   /   Formation and joints')
centre=obj('Kite reference plane',None,None,(0,31.26,0))
centre.rotation_mode='QUATERNION';centre.rotation_quaternion=basis.to_quaternion()
bus.parent=centre
pivots={}
def link(name,source,where=O,parent=centre):
    o=obj(name,source.data,parent,cv(where))
    o.rotation_mode='QUATERNION'
    pivots[name]=o
    return o
sets=[]
for i,side in enumerate(sides):
    q='P' if side<0 else 'S'
    at=(side*AX,BEAM,AZ)
    az=link(q+'Fork',turret,at)
    tel=link(q+'Scope',head,(0,OFFSET,0),az)
    optical=link(q+'Glass',glass,O,tel)
    hub=link(q+'Drive',shaft)
    panels=[link(q+str(j),o) for j,o in enumerate(blanket)]
    bases=[link(q+'Hinge'+str(j),rest,(side*XF,t*YF,ZF)) for j,t in enumerate(sides)]
    fins=[(bases[j],link(q+'Blade'+str(j),panel,O,bases[j])) for j in range(2)]
    sets.append([az,tel,hub,panels,fins])
for o in prototypes[1:]:
    o.hide_render=True;o.hide_viewport=True
fleet['lod']='Distant formation only'
def smooth(x,y,t):
    u=max(0.,min(1.,(t-x)/(y-x)))
    return u*u*(3-2*u)
def key(o,pos,rot,f):
    if pos is not None:
        o.location=cv(pos)
        o.keyframe_insert('location',frame=f)
    # Preserve quaternion sign across the 180-degree port latch.
    # Blender evaluates the individual channels at subframes for motion blur.
    q=cq(rot)
    if f>1 and q.dot(o.rotation_quaternion)<0:q.negate()
    o.rotation_quaternion=q
    o.keyframe_insert('rotation_quaternion',frame=f)
def move(frame):
    f=frame-1
    for i,side in enumerate(sides):
        az,tel,hub,panels,fins=sets[i]
        a=radians(side*(27-50*smooth(295,455,f)+20.7*smooth(464,545,f)+18.1*smooth(616,719,f)))
        b=radians(18-27*smooth(290,437,f)+11.1*smooth(463,539,f)+24.4*smooth(611,716,f))
        key(az,None,ry(a),frame)
        key(tel,None,rx(-b),frame)
        cant=radians(10.8+37*smooth(68+i*22,248+i*32,f)-15.3*smooth(331,518,f)+15.6*smooth(616,719,f))
        for j,t in enumerate(sides):
            key(fins[j][0],None,rz(side*t*cant+(pi if side<0 else 0)),frame)
            bias=-24 if side>0 and t>0 else 4 if side<0 and t>0 else side*5
            sweep=radians(bias*smooth(207,520,f)-17*side*smooth(635,719,f))
            key(fins[j][1],None,rx(sweep),frame)
        aim=radians((-5.6+34.7*smooth(314,433,f)-22.3225*smooth(473,544,f)+9.5*smooth(607,719,f)))
        theta=radians(88.6)*(1-smooth(38+i*25,254+i*32,f))
        hinge=V((side*PIVOT,RISE,RUN))
        axis=rx(aim)@ry(pi if side<0 else 0)
        key(hub,hinge,axis,frame)
        for j,leaf in enumerate(panels):
            sign=1 if j!=1 else -1
            r=axis@rz(sign*theta)
            if j>0:base=hinge-r@V((0,sign*SEAM,0))
            else:base=hinge
            key(leaf,base,r,frame)
            hinge=base+r@V((SPAN,-sign*SEAM,0))
for f in range(1,721):move(f)
collection('03   /   First signal')
def camera(name,position,target,lens,top=None,stop=7.,near=None):
    q=cv(position)
    ob=obj(name,bpy.data.cameras.new(name),centre,q)
    ob.rotation_mode='QUATERNION'
    ray=cv(target)-q
    if top is None:
        ob.rotation_quaternion=ray.to_track_quat('-Z','Y')
    else:
        r=ray.cross(cv(top)).normalized()
        v=r.cross(ray).normalized()
        ob.rotation_quaternion=M((r,v,-ray.normalized())).transposed().to_quaternion()
    ob.data.lens=lens;ob.data.clip_start=.014;ob.data.clip_end=2300000.
    ob.data.dof.use_dof=True;ob.data.dof.focus_distance=near or ray.length
    ob.data.dof.aperture_fstop=stop;ob.data.dof.aperture_blades=9
    return ob
bundle=camera('01 · Uncrate',(7.381,3.833,3.018),(3.012,1.323,1.149),35.)
unfold=camera('02 · Scissors',(-12.71,3.286,12.318),(-3.473,1.1,1.701),35.7)
butterfly=camera('03 · Butterfly',(2.986,1.041,-16.714),(.29,.308,-7.513),29.32)
axis=camera('04 · Hinge',(3.644,1.333,3.016),(2.017,.419,1.073),39)
laser=camera('05 · Acquire',(3.373,2.118,9.849),(1.862,1.627,7.301),50,stop=4.5)
socket=camera('06 · Plate',(-1.298,.478,11.54),(.084,.197,8.975),32)
main=camera('07 · KITE 35',eye,look,42.32,top)
antenna=camera('08 · Traffic',(-15.281,2.717,-15.39),(-.326,.726,-.447),35.6)
for f,name,lens in [(1,'RELEASE',bundle),(70,'WINGS',unfold),(180,'THERMAL',butterfly),
                    (279,'BEARING',axis),(347,'ACQUIRE',laser),(449,'SERVICE',socket),
                    (513,'KITE 35',main),(621,'TRANSFER',antenna)]:
    s.timeline_markers.new(name,frame=f).camera=lens
s.camera=main
for k,at,color,watts,w in [
    ('Long golden return',(9,6,4),(1,.664,.408),1307,9.5),
    ('Earth fill',(-9,5,-2),(.275,.517,1),977,12.7),
    ('Bow plate',(1.041,6.52,12.633),(.94,.825,.721),481,5.84),
    ('Wing return',(0,-8,0),(.312,.509,1),532,7.95)]:
    l=obj(k,bpy.data.lights.new(k,'AREA'),centre,cv(at))
    l.rotation_euler=(-cv(at)).to_track_quat('-Z','Y').to_euler()
    l.data.color=color;l.data.energy=watts;l.data.size=w
    l.visible_glossy=False
for side in sides:
    l=obj('Fresnel '+str(side),bpy.data.lights.new('Lamp '+str(side),'POINT'),centre,cv((side*AX,.929,AZ+.464)))
    l.data.energy=.54;l.data.color=(1.,.345,.072);l.data.shadow_soft_size=.107
s.frame_set(588)
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active
            sp.region_3d.view_perspective='CAMERA';sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
            sp.clip_end=2400000
text=bpy.data.texts.new('KITE design · calibration')
text.write('UMBRA 35 / KITE 35 · Secondary computer / 18 m spine.\n'
 'Angle conventions in tools/kite.py. Cameras 01–08. Frame 588 is the study 26 composition.\n'
 'All solar leaves are rigid. The hinges have alternating 59.5 mm offsets. Hub height = 409 mm.\n'
 'P & S are independent. Fork Y / Scope X in browser coordinates. Hidden library objects are the GLB prototypes.\n'
 '虚构设备演示。01 解锁 · 02 展开 · 03 热控 · 04 转轴 · 05 捕获 · 06 舱口 · 07 轨道 · 08 交班')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Kite.blend'),compress=True)
print('KITE',len(s.objects),len(s.timeline_markers),s.camera.name)
