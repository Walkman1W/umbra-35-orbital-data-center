# UMBRA 35 · Earth imagery

Earth imagery courtesy of NASA Worldview and NASA EOSDIS Global Imagery Browse Services (GIBS). The Earth layers include NASA Blue Marble, Black Marble and NASA/NOAA Suomi NPP VIIRS imagery. NASA and NOAA do not sponsor or endorse this independent educational work.

## What you see

The view spans part of East Asia and the western Pacific. Three separate JPEG images from the NASA GIBS Web Map Service use the same geographic bounds, 99–155° E and 12–47° N, EPSG:4326. Each is 2,560 × 1,600 pixels. The local copies are the original WMS responses. No external requests are needed to render the scene.

The renderer casts rays onto an illustrative Earth and a higher atmospheric shell. Cloud opacity is estimated from visible brightness in one historical observation. Relief, cloud shadow, city glow, daylight, optical scattering, camera drift and stars are artistic visualizations. The camera keeps the horizon in frame as you inspect the vehicle. The imagery blends multiple acquisition dates and cannot indicate the actual position or weather of a satellite. The flight exercise's battery and thermal calculations are independent of this backdrop.

## Source files

1. [day.jpg · Blue Marble shaded relief](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=BlueMarble_ShadedRelief&STYLES=&SRS=EPSG:4326&BBOX=99,12,155,47&WIDTH=2560&HEIGHT=1600&FORMAT=image/jpeg)
   NASA Blue Marble, regional terrain. 347,126 bytes.
   SHA-256 `31612F555145FB56E2EAC0D672F9C2C0830684FD2D7B9952C57EEC5BAA4C2601`
2. [night.jpg · VIIRS Black Marble](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=VIIRS_Black_Marble&STYLES=&SRS=EPSG:4326&BBOX=99,12,155,47&WIDTH=2560&HEIGHT=1600&FORMAT=image/jpeg)
   NASA Black Marble, night-light radiance displayed as a visible image. 291,674 bytes.
   SHA-256 `F4A269A2DEDCBDD952654A1EBEB40D0A233B43DF28CA1E693FCE82D4E00E3E2E`
3. [weather.jpg · Suomi NPP VIIRS corrected reflectance, true color](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=VIIRS_SNPP_CorrectedReflectance_TrueColor&STYLES=&SRS=EPSG:4326&BBOX=99,12,155,47&WIDTH=2560&HEIGHT=1600&FORMAT=image/jpeg&TIME=2024-09-05)
   NASA Worldview / GIBS, 5 September 2024. 1,005,564 bytes.
   SHA-256 `D9BA82424001D5A7969B3E66D46844FF0DE43C68D111B535FA40556FB5FDF809`

## Attribution and reuse

NASA encourages sharing Worldview imagery with credit. NASA Earth Science permits broad reuse of its own imagery, including commercial use, subject to the identified third-party rights and the agency's media guidelines. No separate third-party restriction was indicated on these NASA data products at source review on 30 December 2026. These credits concern the Earth data alone. No agency logos, spacecraft illustrations, video or music are included here.

- [NASA Worldview](https://worldview.earthdata.nasa.gov/)
- [NASA Worldview imagery use and credit, page 19](https://earthdata.nasa.gov/s3fs-public/2025-04/NASA%20Worldview%20Webinar%20April%202025.pdf#page=19)
- [NASA GIBS service documentation](https://nasa-gibs.github.io/gibs-api-docs/access-basics/)
- [NASA Earth Science FAQ on imagery reuse](https://science.nasa.gov/earth/faq/)
- [NASA Blue Marble with topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/)
- [NASA Earth at Night](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/)

## Global view in Flight

The spherical backdrop has a mean-radius reference of 6,371 km, with a camera radius of 1.067 Earth radii. The pressure hull remains in metres. Pixel footprints depend on the physical camera's field of view. The solar disc's angular diameter is 0.532°. The visible circular segment, atmospheric tint, shadows and reflections are calculated on the same world-space solar direction in First Light. The thin green line is illustrative airglow. Directional flare is masked by foreground geometry. The camera may turn completely away from the Earth. In the shipyard pass the guidance frame may follow local vertical or the spacecraft. A polar orbit and separate angular rates keep the 55 and 35 minute teaching intervals. Earth turns 22.5° during a full pass.

The angular footprint of a texel is wrapped across the longitude seam. An actual global cloud composite covers regions outside the local plate, including polar views. Cloud contrast, secondary shadow and surface tilt are estimated for the game. The regional plate blends into a global plate of a different epoch.

- [world.jpg, GIBS Blue Marble](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=BlueMarble_ShadedRelief&STYLES=&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=4096&HEIGHT=2048&FORMAT=image/jpeg) at 4,096 × 2,048. SHA-256 `ac44025f43d36a998eef62b3461777b84f3137ccd038ad9cdd3e24eb19de2ba8`.
- [lights.jpg, GIBS VIIRS Black Marble](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=VIIRS_Black_Marble&STYLES=&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=4096&HEIGHT=2048&FORMAT=image/jpeg) at 4,096 × 2,048. SHA-256 `29588cbd1170ae1f3ee634e9acfd3bb77b0a3a5964d49dc272b3c300506941b2`.
- [NASA Earth Observatory, Blue Marble 2002, Clouds](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) by Reto Stöckli, NASA Goddard Space Flight Center, enhancements by Robert Simmon. NASA Visible Earth 57747, [original TIFF address](https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57747/cloud_combined_8192.tif). The legacy host was unreachable during preparation. The 8,192 × 4,096 TIFF was retrieved from a [mirror of the NASA original](https://github.com/voltura/voltura-worlds/blob/main/assets/orbit/ATTRIBUTION.md) and verified against the listed SHA-256 `d137775d8966ab8d443fd5126dc6e7ad72072bc1ed50555c5818d221735daf0f`. The game uses a 4,096 × 2,048 Lanczos resample in JPEG format, `clouds.jpg`, SHA-256 `4fd0bf049e835d70014809b7571ab6f3003a0ea19e17bdac19b0a033f2bbff35`. No other project code or artwork came from the mirror.
