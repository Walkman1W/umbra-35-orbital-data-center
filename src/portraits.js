export const frames={
  // Coordinates in metres relative to the forward collar plane.
  gate:['collar',.805,160,[.533,.425],1.11,51],
  catwalk:['collar',.766,80,[.32,.57],1.08,39,[1.09,.018,4.98],[-.21,-.63,-2.67]],
  inner:['collar',.917,32,[.44,.43],1.26,51,[-.58,-.51,1.7],[.29,-.13,-4.75]],
  sector:['collar',.698,80,[.31,.36],1.22,44,[5.68,-1.84,3.73],[2.92,-1.35,-.57]],
  gallery:['collar',.829,32,[.37,.48],1.29,45,[.89,-.31,1.61],[-1.51,-.54,-2.56]],
  band:['collar',.966,80,[.34,.42],1.04,51,[3.39,4.09,4.12],[1.48,2.73,-2.43]],
  lens:['network',.896,32,[.41,.47],1.19,42,[4.83,1.14,-64.66],[4.245,.05,-60.12]],
  sapphire:['network',.842,80,[.281,.537],1.06,30,[6.41,1.61,-65.27],[3.374,.38,-60.42]],
  braid:['compute',.933,80,[.34,.43],1.24,39,[7.866,3.783,-5.787],[2.63,1.384,-12.88]],
  rail:['compute',.959,160,[.371,.508],1.11,37],
  feather:['thermal',.875,80,[.168,.485],1.57,37],
  glint:['solar',.737,160,[.527,.355],1.19,41],
  eclipse:['vista',.569,32,[.25,.48],1.08,36.1],
  orbit:['vista',.096,32,[.26,.46],1.29,36.1],
  daylight:['vista',.823,80,[.25,.48],1,36.1]
}

export const presets=[
  ['gate','进站灯','Entry lights'],['band','04 扇区','Sector 04'],['catwalk','气闸步道','Catwalk'],
  ['inner','回站','Homebound'],['gallery','廊桥','Promenade'],['sector','门楣','Threshold'],
  ['rail','供电导轨','Power rail'],['braid','隔热毯','Insulation'],['feather','散热阵列','Radiators'],
  ['sapphire','蓝宝石','Sapphire'],['lens','光学镜筒','Optics'],['glint','掠日','Sungrazer'],
  ['orbit','地影','Eclipse'],['eclipse','破晓','Daybreak'],['daylight','晨光','First light']
]
