# Virtual Shopping City roadmap

This project follows the five-phase frontend plan agreed after the café prototype. Phase 0 records the Blender foundation. Phase 5 has passed the desktop Chrome shopping route and emulated touch checkout. Physical-phone performance is the remaining device check. Five destinations on Market Street share one local cart and demo checkout.

| Phase | Deliverable | Status |
| --- | --- | --- |
| 0 | Reproducible Blender asset pipeline | Complete |
| 1 | Clickable café walkthrough | Complete |
| 2 | Playable 3D café | Complete for desktop Chrome |
| 3 | Product selection, cart and demo checkout | Complete for desktop Chrome |
| 4 | Multiple shops on one commercial street | Complete for desktop Chrome |
| 5 | Frontend polish, accessibility and performance | Desktop verified; physical-phone benchmark pending |
| 6A | One pedestrian on the north pavement | Complete for desktop Chrome |
| 6B | A small crowd with varied routes | Complete for desktop Chrome |
| 6C | Shopkeeper interaction | Implemented at Alder & Ash |
| 7A | Clothing size selection | Implemented for the Clay Cotton Tee at Loom Studio |
| 7B | Tee colors with a live shelf preview | Implemented at Loom Studio |
| 7C | Color choices on additional products | Implemented for the tote and headphones |
| 8A | Manual day and evening lighting | Implemented on Market Street |
| 8B | Streetlamps and shop lighting at dusk | Implemented on Market Street |
| 8C | Optional gradual day-to-night cycle | Implemented with manual presets and hold/resume |
| 9A | Day and Night shopping performance baseline | Desktop measurements below |
| 9B | Reduce desktop startup time | Complete for desktop Chrome |
| 9C | Repeat the baseline after optimization | Desktop verified; physical-phone comparison pending |
| 10 | Shared street, friend avatars and live text chat | Implemented with a single in-memory room per host |
| 11 | Northern districts and roaming activities | Station Quarter, Garden Ward and Observatory Heights |
| 12 | Live minimap and city sounds | Circular navigation HUD, footsteps and spatial ambience |

## Phase 0 — Establish the asset pipeline

Generate metre-scale, modular assets with Blender Python inside the existing Podman environment. Save an editable Blender source, export a browser-ready GLB, and render a preview. The Alder & Ash café serves as the first building and visual reference.

**Completion check.** A PowerShell command regenerates the café. A fresh Blender process imports the exported GLB and verifies its dimensions and geometry budget. See the [asset pipeline runbook](blender/README.md).

## Phase 1 — Design and test the shopping journey

Use the approved low-poly artwork to prototype three views in React and Vite. Let the shopper approach the café, enter, inspect a coffee bag, and return to the street using either on-screen controls or the keyboard.

**Completion check.** A visitor can discover the product and close its card without losing their place. The illustrated walkthrough remains available at `/?view=guide`. See the [approved storyboard](design/cafe-walkthrough-low-poly.png).

## Phase 2 — Make one café playable

Load the café GLB into a continuous 3D scene. Give the avatar idle and walk animations, held-key movement, a follow camera, and Rapier collisions. Show the inspection prompt when the shopper reaches the coffee display.

**Completion check.** From the pavement, hold W to walk through the doorway, release to stop, inspect the coffee, close the card, and walk outside again. The storefront blocks the avatar when approached through a window. This route passed desktop Chrome testing. Touch controls exist, and mobile performance testing belongs to Phase 5.

## Phase 3 — Complete one shopping flow

House Blend and Evening Decaf are available at the counter. The desktop Chrome walkthrough passed for both inspection targets, quantity changes, review cancellation, cart persistence after refresh, confirmation at the reviewed total and an empty cart after checkout.

| Increment | What to develop | How to check it |
| --- | --- | --- |
| 3A. Choose a product | Give two café products stable IDs, names, pack sizes and prices in a local catalog. Associate each visible product with its own inspection target. | Approach each product and confirm that its card shows the matching name, size and price. Closing the card returns control to the avatar. |
| 3B. Manage the cart | Add an Add to cart action, a cart control visible while exploring, quantities, removal and a subtotal. Store product IDs and quantities in browser local storage. | Add both products, add one again, and verify quantities and totals. Refresh the page and reopen the cart. Removing the last item reveals the empty state. |
| 3C. Finish a demo order | Show an order review with line items, quantities and total. A clearly labelled demo checkout creates a local confirmation and clears the cart after completion. | Cancel the review and keep the cart. Complete it and verify that the confirmation matches the reviewed total and the cart becomes empty. |

**Phase completion check.** A shopper can walk into the café, choose two different products, revise the cart, refresh the browser, and finish one demo purchase entirely on the device.

## Phase 4 — Grow from one café to a commercial street

Alder & Ash, Loom Studio, Circuit Supply, Orchard Market and Arcade Mall share a walkable block. Open Street map to locate the entrances and your avatar. All five storefronts use Blender assets. Circuit Supply, Orchard Market and Arcade Mall each have three product plinths. Alder & Ash has four counter products, and Loom Studio has a garment rail and tote display.

**Verified in desktop Chrome.** One continuous keyboard walkthrough entered and exited each new storefront and inspected both displays in each. A five-store cart survived refresh and completed a ₹4,760 demo checkout, clearing the cart.

## Phase 5 — Polish and verify the experience

The 3D canvas reduces its pixel ratio after sustained slow frames and restores it after sustained smooth rendering. HTML controls keep their native resolution. The sun reuses shadows when the avatar is idle. Cart, order review and confirmation pause scene rendering. The illustrated walkthrough loads its own entry and images and skips the 3D engine and physics bundle.

### Production measurements, 2 December 2026

The provisional desktop motion budget for this pass was at least 30 FPS (33.3 ms per frame). The hardware run used local Vite preview, a fresh Chrome 158 profile on Windows, Intel Iris Xe via Direct3D 11, a 1366 × 768 viewport and device pixel ratio 1. Readiness is elapsed time from navigation until the shopping district becomes interactive. Frame measurements use browser animation-frame intervals.

| Route segment | Average FPS | 95th-percentile frame interval |
| --- | ---: | ---: |
| Idle at the street entrance | 60.0 | 16.9 ms |
| Sprint across the street and enter Arcade Mall | 60.0 | 16.8 ms |
| Turn the camera at the indoor display | 60.0 | 16.9 ms |

The 1366 × 768 run reached interactive play in 2.04 seconds and completed checkout for the Amber Bud Vase. A separate, smaller-window hardware run took 6.68 seconds to become interactive and sustained 60 FPS during the trip. Startup varies with host load. These are local measurements with no simulated network delay.

The CPU-only SwiftShader baseline averaged 4.7 FPS idle and 5.4 FPS on the route. The revised test averaged 3.6 and 4.1 FPS respectively with a render pixel ratio of 0.7 by checkout. These single runs on a variable-load host did not establish a software-rendering performance gain. The lightweight guide loads approximately 229 KB of uncompressed JavaScript, down from the previous shared 3.51 MB bundle. Full 3D play still downloads approximately 3.50 MB of JavaScript before compression.

### Interaction checks

- Keyboard-only Chrome checkout passed using W, E, Tab, Enter and Escape. Coverage included changing quantity, canceling review, confirming the order and restoring focus to the inspect control. The illustrated guide also restored focus after inspection.
- Emulated touch checkout passed at 390 × 750. Multi-touch run, independent input release, cancellation and landscape controls passed at phone sizes including 667 × 320.
- The district map includes written directions. Nearby products and subtotal changes are announced through accessible status regions. Screen-reader audio and sustained performance on a physical phone remain unverified.

To repeat the desktop route, build the frontend with `npm.cmd run build` and serve it with `npm.cmd run preview`. In Chrome Performance, record a fresh navigation, idle at spawn for three seconds, sprint across the main crossing to Arcade Mall, turn near the vase, inspect it and complete checkout. Record Chrome version, renderer, viewport, device pixel ratio, readiness and frame times when comparing runs.

## Phase 6A — One pedestrian

Look to the right of Alder & Ash for the pedestrian in an ochre jacket and terracotta cap. Their six-metre route runs along the north pavement towards Circuit Supply. They accelerate to 1.35 m/s, pause for 1.3 seconds at each end, turn in place and walk back. They slow down and wait for a shopper standing ahead. The cart and checkout suspend the walk alongside the scene.

**Verification.** Desktop Chrome observed exactly one pedestrian walking in both directions and turning 180 degrees. The shopper entered the café, inspected House Blend and exited during the walk. With the pedestrian present, the Phase 5 production route averaged 59.9 FPS through the mall entrance and 60.0 FPS during the indoor camera turn at 1366 × 768 on Intel Iris Xe. The demo checkout passed. Four automated route tests cover the loop, yielding, frame-rate independence and long interruptions.

## Phase 6B — Four pedestrians on Market Street

The original ochre pedestrian walks east of the café. A teal-coated shopper with a backpack walks towards Loom Studio. Across the road, a denim-clad shopper with a satchel walks west of Orchard Market and a shopper in a straw hat walks between Orchard Market and Arcade Mall. Routes have staggered starting positions, speeds of 1.05–1.52 m/s and individual pause durations. Each walker yields to a shopper in their path.

**Verification.** Desktop Chrome observed all four walking, pausing, turning and reversing. The café entrance and product interaction remained usable. The production shopping route at 1366 × 768 on Intel Iris Xe averaged 60.0 FPS through the mall entrance (95th-percentile frame time 16.8 ms) and completed demo checkout. The same route measured 59.9 FPS in Phase 6A; both runs exceeded the 30 FPS target. All 11 automated tests passed. Physical-phone crowd performance remains unmeasured.

## Phase 6C — A greeting at Alder & Ash

Enter the café and approach the counter. The barista at the right end raises a hand for a two-second wave, then settles back to idle. The greeting runs once per visit and is announced through a screen-reader status region. Shopping, camera control and product inspection continue as usual. Walking back onto the pavement and approaching again starts a new greeting.

**Checks.** Automated tests cover re-entry, browsing both coffee displays, staying outside the shop, and resuming after checkout. Desktop Chrome verified the arm animation on separate visits and a ₹480 House Blend demo purchase.

## Phase 7A — Choose a tee size at Loom Studio

Inspect the Clay Cotton Tee and choose S, M or L on the floating product card. Each size costs ₹890. The card starts on M, the size previously sold. The cart keeps a separate quantity for each size and shows the choices through review and demo order confirmation. Refreshing restores the cart on the same browser. Previously saved tees keep their quantity as size M.

Desktop Chrome verified keyboard size selection and a demo order for two S tees and one L. Both quantities survived refresh, and review and confirmation showed ₹2,670. A legacy cart containing one tee and House Blend reopened with size M and a ₹1,370 subtotal.

## Phase 7B — Preview tee colors

Inspect the Clay Cotton Tee at Loom Studio and select Clay, Indigo or Moss. The display model changes color while the card is open. Size and color are independent choices. Each combination has its own cart quantity and appears in order review and demo confirmation. Carts saved during Phase 7A keep their sizes and quantities and use the original Clay color.

## Phase 7C — Select colors across shops

The Indigo Canvas Tote at Loom Studio comes in Indigo and Sand. The Studio Headphones at Circuit Supply come in Sage and Graphite. Both use the same keyboard-accessible swatches and live display preview as the tee. The tote costs ₹650 and the headphones cost ₹2,490 in either color. Existing cart entries use the original Indigo and Sage finishes.

## Phase 8A — Walk the street in daylight or evening light

Market Street opens in daylight. Press **T** or use the **Day / Evening** buttons below the cart to compare the same storefront, entrance or product under a pale blue daytime sky and a warm peach evening sky. The lower evening sun casts longer shadows.

Desktop Chrome verified that holding W through a lighting change keeps the avatar walking. At Loom Studio, switching twice with the product card open preserved the inspection and allowed an Indigo tee to be added for ₹890.

## Phase 8B — Follow the lights into a shop

Choose **Evening** or **Night** to see the streetlamps illuminate the pavement. Warm windows mark the storefronts, and interior lighting keeps the product displays visible after dark.

## Phase 8C — Run or hold the lighting cycle

Use **Start cycle** below the lighting presets to move from the current lighting through day, evening, night and dawn. One loop takes two minutes of active scene time. **Hold lighting** keeps the current shade of sky and level of illumination. **Resume cycle** continues from that point. Click **Day**, **Evening** or **Night** to return to manual lighting, or press **T** to step through the presets while walking.

Desktop Chrome verified the café window glow and pavement pools from the same viewpoint in day, evening and night. The sun stopped during Hold and continued on Resume. A nighttime walk into Loom Studio ended with a completed ₹890 Indigo tee demo order.

## Phase 9A — Measure the café-to-Loom shopping route

Use the production frontend on localhost and measure the same walk in Day and Night. Loading ends when the shopping district first becomes interactive. The app always starts in Day, so each run measures the same startup path before selecting the route lighting. Frame intervals measure browser animation callbacks while the 3D scene is running. Checkout is a separate functional check because the cart pauses scene rendering.

The desktop motion target is 30 FPS (33.3 ms per frame). Local loading measures this machine and server without simulated network delay. For a phone comparison, repeat the route on physical hardware. Android Debug Bridge reported no attached devices and Windows listed no connected phone during this baseline. The earlier Arcade Mall benchmark used a different route.

**Desktop baseline, 2 December 2026.** Headless Chrome 158.0.8127.37 used Intel Iris Xe via Direct3D 11 on Windows. The viewport and final drawing buffer were both 1366 × 768 at device pixel ratio 1. Six fresh tabs shared one initially fresh Chrome profile, with HTTP caching disabled throughout. Each run walked out of the café, entered Loom Studio, inspected the Clay Cotton Tee, and added a medium Indigo tee. The frame sample ended on add-to-cart. All six runs then completed the ₹890 demo order and cleared the cart.

| Run | Light | Ready (s) | Measured frames | Average FPS | p95 (ms) | p99 (ms) | Longest interval (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Day | 3.020 | 601 | 60.0 | 16.8 | 16.9 | 20.7 |
| 2 | Night | 1.383 | 602 | 60.0 | 16.8 | 16.9 | 17.0 |
| 3 | Night | 1.109 | 599 | 60.0 | 16.8 | 17.0 | 17.3 |
| 4 | Day | 1.217 | 596 | 60.0 | 16.8 | 16.9 | 17.3 |
| 5 | Day | 1.147 | 601 | 60.0 | 16.8 | 16.9 | 17.4 |
| 6 | Night | 1.268 | 600 | 60.0 | 16.8 | 16.9 | 17.6 |

Across 3,599 intervals, none exceeded the 33.3 ms frame budget. Median navigation-to-playable time was 1.24 s. The first navigation took 3.02 s. A Phase 9B investigation should profile startup on a fresh browser process to distinguish download, JavaScript initialization and scene setup costs.

**Repeat the measurement.** From `frontend`, run `npm.cmd run build`, then `npm.cmd run preview -- --host 127.0.0.1 --port 4185 --strictPort`. With the preview running, execute `node scripts/benchmark-route.mjs` in a second terminal in the same directory. The [benchmark script](frontend/scripts/benchmark-route.mjs) prints one JSON record per run. Set `CHROME_PATH` if Chrome is installed outside its default Windows location.

## Phase 9B — Shorten the first playable load

The initial profile used five separate Chrome launches with HTTP caching disabled. Median navigation-to-playable was 2.69 s, including a median 375 ms for the main JavaScript request and 12 ms for WebAssembly instantiation. A separate diagnostic launch spent 1.69 s inside synchronous WebGL program-log queries while the driver finished linking shaders. These timings overlap and come from different runs.

The frontend now requests React DOM and the selected experience in parallel. The game starts loading the café model while physics and the renderer initialize. The café uses a single glass pass and front faces for opaque solids. Three.js queues the mounted scene's shaders together using the same percentage-closer shadow filter it uses to draw. The illustrated guide keeps its own loading path.

## Phase 9C — Recheck cold starts and shopping

For cold-start comparisons, serve the original and revised production builds on separate local Vite preview ports. From `frontend`, run `node scripts/benchmark-startup.mjs http://127.0.0.1:4186/ 6 --compare=http://127.0.0.1:4185/`. The [startup benchmark](frontend/scripts/benchmark-startup.mjs) alternates which build runs first in each pair. Every navigation uses a new Chrome process and profile, a two-second settling period, a 1366 × 768 viewport and disabled HTTP caching. Readiness uses the same first playable district update as Phase 9A. Use `--gl-details` in a separate diagnostic run to inspect synchronous WebGL calls.

| Fresh-launch pair | Original build (s) | Revised build (s) |
| --- | ---: | ---: |
| 1 | 2.824 | 1.928 |
| 2 | 2.356 | 1.523 |
| 3 | 3.171 | 2.258 |
| 4 | 2.710 | 1.455 |
| 5 | 2.758 | 1.392 |
| 6 | 2.566 | 1.706 |
| **Median** | **2.734** | **1.614** |

The revised build became playable sooner in all six pairs. Median latency fell 41% on this desktop. The median interval from first draw submission to playable fell from 1.407 s to 0.257 s. A separate instrumented pair measured time blocked in shader-program log queries at 1.516 s before and 0.179 s after, with shader diagnostics enabled in both builds. The local preview used Chrome 158 and Intel Iris Xe with Direct3D 11.

**Shopping route.** Repeating the Phase 9A benchmark on the revised build gave the following results. Both builds completed all six medium Indigo tee orders at ₹890 and cleared the cart.

| Route metric | Phase 9A | Phase 9C |
| --- | ---: | ---: |
| Average FPS, Day / Night | 60.0 / 60.0 | 60.0 / 60.0 |
| p95 frame interval, Day / Night | 16.8 / 16.8 ms | 16.8 / 16.8 ms |
| Longest interval, Day / Night | 20.7 / 17.6 ms | 17.4 / 17.4 ms |
| Intervals exceeding 33.3 ms | 0 of 3,599 | 0 of 3,604 |

The route benchmark reused a single Chrome process across tabs. Its median navigation time went from 1.24 s to 1.01 s. A visual check confirmed legible café lettering, visible door frames and a clear view through the glazing. The illustrated guide reached the House Blend card without fetching the game bundle or café model. All 21 automated tests passed. Physical-phone measurements remain open because no phone was connected.

## Phase 10 — Walk and chat with friends

Opening the city joins the shared street with a guest name. Everyone on the same host shares one room with up to 24 players. Friends appear with name tags, movement, gestures and the tee they are wearing. **Street chat** shows who sent each message. Press **Escape** to close it and return to movement. **Leave street** returns to solo exploration. To rejoin, open **Friends**, enter a display name and choose **Join street**. Backpacks, purchases and outings belong to each browser.

New street messages also appear in speech bubbles above the sender for 5.5 seconds. A new message replaces that player's previous bubble. The full conversation stays in **Street chat**.

Stand within 1.25 metres of a friend on foot and press **C**, or tap **Dap** beside their name. Either player can start the fist bump. Both avatars turn toward one another and resume normal movement after the greeting.

### Host a session

From the repository root on Windows, run:

```powershell
cd frontend
npm.cmd run build
npm.cmd start
```

The host serves the built game and its live connections on port 4173 by default. On the same Wi-Fi, open the host's printed network address on each device. After joining, **Invite a friend** offers the shared link. If multiple network adapters are present, use the address of the adapter connected to your friends' network. The host stays running throughout the session.

For friends on different networks, run the same build and start commands on a publicly reachable Node host and share its HTTPS URL. Use one running instance per street. The host can set `PORT` and `HOST`. If using a reverse proxy, preserve the original Host header and allow streaming responses for `/api/multiplayer/events`. The relay also runs with Vite dev and preview. A static-files-only host supports solo play.

The relay keeps the last 50 messages in memory while the room is occupied. Leaving removes the avatar. When the last visitor leaves or the host restarts, the chat history clears.

Two independent Chrome profiles verified join, chat in both directions, remote movement and avatar removal on leave. Holding W in the message field left the player in place. The standalone host served the production game and a live room connection. Testing used localhost.

## Phase 11 — Explore the northern districts

From Market Street, head east to the avenue between Circuit Supply and Fountain Square, then turn north at the green North Districts sign. The city now spans 78 × 125 metres, up from 78 × 30 metres. Four avenues and four cross streets connect the three new districts. Thirty named buildings line the blocks, with narrower passages between them. The new buildings are street façades. The original shops retain their playable shopping interiors and counters.

Use **Street map → Whole city** to see the building footprints, your position and three activity locations. Select an activity to pin its distance and compass bearing below the district name. **Market shops** zooms back to the original directory.

| District | Destination | How to play |
| --- | --- | --- |
| Station Quarter | Clockwork Run | Cross the four numbered gates in order. Return to gate 1 to try for a faster lap during this visit. |
| Garden Ward | Chime Garden | Step on the five brass note pads to play freely, or follow the lit notes to complete three repeating melodies. |
| Observatory Heights | Star Court | Approach the brass model of the solar system and wave with **G** or **Actions → Wave** to set its planets spinning. |

Friends on the same multiplayer host can explore the expansion together. Race times and melody progress are local to each player.

Three pedestrians walk the pavements beside the new activity squares. Desktop Chrome verified the route from Market Street to the far north, waypoint updates through all three districts, and the wave interaction at Star Court. The northbound run averaged 60 FPS at 1200 × 760 on the test machine. The map and pinned waypoint also passed a layout check at 390 × 844. All 25 automated tests passed.

## Phase 12 — Navigate and hear the street

The circular minimap follows the player across a 50-metre-wide view. North stays at the top. The white arrow follows the camera heading, cyan dots mark nearby friends, and a gold diamond marks the selected activity. Distant destinations stay on the rim in their compass direction. Select the minimap to open the full city plan, pick a destination or browse the market shop directory.

Open **Sound** and enable **City ambience, footsteps and vehicles**. Footfalls change with your pace, a bell sounds as you enter a shop, and you can hear ball impacts and the net near the basketball court. The roadster and bike have distinct engine sounds, with cues for reversing, boosting, jumping and landing. Nearby drivers are audible from the pavement. Water grows louder near Fountain Square, and birds call near Chime Garden. Stereo placement follows the camera. The volume and **Mute all sounds** controls also apply to the busker and musical note pads. Volume and mute are saved on the device.

Chrome verified map motion with the directory closed, heading changes, destination pinning, and a second participant appearing, moving, and leaving the radar. Audio checks measured output after enabling ambience, footstep playback while walking, and silence on mute. The controls remained reachable in portrait and landscape phone-sized browser viewports.

## Finch Park Hoops

Pin **Finch Park Hoops** in the whole-city map and walk onto the painted court in Station Quarter. Press **E** or click **Play basketball** to take the free-throw position. Hold the left mouse button and drag sideways to aim and down to add power. The dots preview the shot. Release to throw. Touch uses the same drag gesture, and keyboard players can adjust with the arrows and shoot with Space. Press **Esc** to return to walking. Makes and attempts belong to each player for the current visit.

## City games and shared activities

| Stage | Activity | How to play |
| --- | --- | --- |
| 1 | Shared shootaround | Join the same street in **Friends** and visit Finch Park Hoops. Players at the court can watch each other's shots. |
| 2 | HORSE | Two players choose **Join HORSE** in shooting practice. Set a shot from a marked spot or match your opponent's basket. Five missed challenges spell HORSE and end the match. |
| 3 | Café deliveries | Collect two coffees at Alder & Ash dispatch. Play solo or meet a friend at the dispatch station for a race. Deliver to Needle & Groove and then Sundial Books, following the waypoint. |
| 4 | Rooftop Relay | Pin the course in the whole-city map. Start on the Loom Studio roof ring. Land on Orchard Market, Arcade Mall and Circuit Supply in order. A street landing breaks the run. The roof boards show the fastest connected players. |
| 5 | Shopping scavenger hunt | Open the whole-city map and start a solo hunt or join the street hunt with friends. Read the clue, pin its shop and inspect a product there. Choose **Check this find** to submit the item and its selected colour. Friends contribute to the same three-clue trail. |

Match state and shared results live in the running multiplayer server. Solo scores last for the current visit.

## Driving on Market Street

Tap **A/D** on the bike for small lane corrections. Holding the key builds steering gradually. Tight turns are easiest at low speed, and releasing the key recentres the handlebars.

The teal Market Roadster and amber Café Racer start on the road beside the café. The map shows their current locations. Stand beside either vehicle and press **E** to drive or **P** to take the passenger seat. **W** accelerates, **S** brakes then reverses, and **A/D** steer. Press **E** to get out. On touchscreens, the same actions are available through the vehicle buttons and direction pad.

The shared street owns one roadster and one bike. Players arriving later see each vehicle where its driver parked it, with its current seats and riders. Vehicles are available while connected to the street. Stop beside your friend so they can press **P** or choose **Ride along**. If the driver leaves, the vehicle stops and the passenger can dismount and take the wheel.

Drive east along Market Street through the open gate to **Eastbank Motor Park**, or select it on the street map. The 84-metre-wide park has a two-lane circuit with a starting grid and an open centre marked with a figure eight. Friends can take separate vehicles for side-by-side laps or ride together and swap seats after stopping.

Both vehicles can cross the flush kerbs and use the pale paving beside the shops, including the return turn from Eastbank. Leave clearance around storefronts, trees and street furniture. Two roadside banners on Market Street and near the motor park feature Venkat Dandi as Mayor of the City. The flower market plaza features Venkatesh Bhat as Co-Mayor of the City.

Paired amber lines mark closed road ends. If you hit an obstacle head-on, the dashboard identifies what stopped you and which direction to drive to get clear. A shallow brush against a storefront lets you keep moving alongside it.

While driving either vehicle, tap **Space** to jump or hold **Shift** while accelerating to engage nitro. The roadster peaks 20.6 metres above the road. Nitro doubles acceleration and raises forward top speed by 65%. The vehicle panel also has a **Jump** button and a hold-to-boost **Nitro** control. The shared street synchronizes the jump and exhaust flames for passengers and spectators.

## Street voice chat


Open **Friends**, join the street, then choose **Join voice** and allow microphone access. Other players follow the same steps. Voice reaches participants throughout the street. **Mute mic** keeps incoming audio on. **Leave voice** releases the microphone while the player continues walking and using text chat.

Run `npm.cmd run build` and `npm.cmd start` from the `frontend` directory. Localhost supports microphone testing. For friends on other devices, share an HTTPS address with a certificate their browsers trust. The existing server accepts PEM certificate and key file paths in the `CITY_TLS_CERT` and `CITY_TLS_KEY` environment variables. The certificate must cover the hostname or IP address friends open. An existing HTTPS reverse proxy can also forward the app and its multiplayer event stream. [Browser microphone requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

The multiplayer server exchanges WebRTC connection details. Microphone audio travels directly between browsers. Cloudflare STUN provides public address discovery by default. To customize discovery, set `VITE_VOICE_ICE_SERVERS` before building. Use `[]` for local-address discovery only. The browsers exchange new candidates as they arrive and retry interrupted connections. Some networks block direct peer connections.

## Walk-in shopping expansion

Enter any of the eleven specialty shops to inspect its signature Blender model and three additional catalog samples. At the main showrooms, click a physical product, drag its model to rotate, browse adjacent displays, and pack a selection. Westworks Market lies west of Market Street and adds a 48 × 32 m outdoor plaza with paper, pastry, garden and pottery counters. Pin it on the street map or follow the gateway on foot or in a vehicle.

## Meridian Picture Palace

Enter the cinema through the north gate of Westworks Market. Each of the three auditoriums has four rows of six reservable seats and its own projection clock. Click a chair or choose a seat in the screen menu. The Leave seat button returns you to the aisle beside your row.

Open **Choose seat** to pick a numbered chair or **Change seat** to move. You can also click a chair or press R beside it. Your current chair is marked separately from seats taken by friends.

The server prints a private cinema host code when it starts. Enter it under **Projectionist access** to control all three projectors. Under **Movie library**, save a title with a YouTube or Vimeo link or iframe, a direct HTTPS video, or a local file path such as `/movies/screen-1.mp4`. The library stays in the host browser. Select **Play on Screen** in the desired auditorium to share a saved film with the room. Each viewer controls their own sound. External providers must permit embedding or cross-origin video playback.

## Later scope

Additional pedestrians and shopkeepers, traffic and weather are future environment extensions. Shared accounts, live inventory, payment processing and a persistent database are outside the current frontend roadmap.






