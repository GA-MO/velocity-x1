# velocity-x1

เริ่มจาก vite-template · ไอเดีย: notes/2026-12-26-velocity-x1.md

# VELOCITY X1: a scroll-directed car commercial in real-time 3D

The film and the configurator are finished and checked; what is left is moving them into their own project.

The brief, shortened: a cinematic product site for a fictional electric hypercar. React, Three.js, GSAP ScrollTrigger, WebGL. Carbon black #0A0A0A, racing orange #FF4D00, gunmetal #292929, warm white #F4F4F0, ultra-condensed display type, racing numbers, diagonals, technical measurement lines.

- Hero: starts with only the LED headlights visible. Scrolling turns the studio lights on one after another, the silhouette emerges, the camera goes round the front bumper, the type gives the name, the studio becomes a racing tunnel.
- Scenes: exterior, aerodynamics with particle trails, powertrain, battery, cockpit, performance (2.1 s, 1,200 hp, 680 km), configurator.
- Configurator: paint, wheels, interior material, rotate, headlights, studio or outdoor.
- Real-time 3D where feasible. No feature grids, no dealership UI.

## The real risk

The car has no 3D file to start from and has to be an original design, so it is modelled in code. If it reads as a toy, nothing else on the page matters. Cheapest test: one still of the car under studio light.

## Steps
- [x] Prove the car · one still in studio light that does not read as a toy
- [x] Build the film · hero and seven scenes on one scroll timeline
- [x] Build the configurator · six controls from the brief
- [x] Check it in real Chrome · phone, tablet, laptop, reduced motion
- [ ] Land it in its own project · from vite-template, through dispatch

## Story
- 2026-12-26 started from the pasted brief · gamo
- 2026-12-26 car, seven scenes and configurator work from the first frame to the last · gamo
- 2026-12-26 a fresh critic gave 7.4 of 10, a code reviewer found 19 points; all fixed but three matters of opinion · gamo
- 2026-12-26 the tunnel flashed 8.5 times a second, now at most 3, the limit for photosensitive viewers · gamo
- 2026-12-26 every check passes on a clean copy, 60 frames a second in real Chrome on the owner's Mac · gamo

## สถานะ (updated 2026-12-26)
ทำแล้ว: สร้าง project จาก template
ค้าง: -
ค้นพบ: -
ถัดไป: walking skeleton ด้วย flow แรกของ Flow list แล้วทีละ flow ตามลำดับ
