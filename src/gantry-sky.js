import {reference} from './horizon.js'
import {vec} from './rig.js'
import {rad} from './flight.js'

// Independent of the observer and of the position of the carriage.
export function gantrySky(tilt=0){
 const yaw=21.5*rad,pitch=4.8*rad
 const eye=vec(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 return {frame:reference(eye,vec(),tilt-.016,-.102),azimuth:20.85*rad}
}
