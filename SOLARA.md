# Solara Galleria

Open the street map and select Solara Galleria. Follow the third cross street of Harbor Gardens east. Leave vehicles in Harbor Gardens and walk through the gold canopy. In the map's Solara Galleria directory, select a shop to pin its doorway. The map is two-dimensional. G indicates ground level and L1 indicates the upper floor.

Use the west escalator to go up and the east escalator to return. Walk onto the end with green lights and release the movement keys. The belt carries the avatar past the exit rail. The food court is upstairs on the east side. Washrooms are on the east side of each floor.

Walk into a store, then click a display or press E to inspect the nearest selection. Use the existing backpack and checkout. Items retain the original merchant and product data. The staff greetings and crowd are local scenery. Players use the existing shared world.

## Pulse Gaming Arcade

Archery and Shooting have individual buttons in the hall and dedicated terminals on the left and right. Choose Shooting and then Shoot with friends after joining Street chat. Neon Grid uses a shared live arena. Select Archery to open Pine Pass directly.

### Challenge friends

In Pine Pass or Trampoline World, release the pointer with M if needed. Choose Challenge friends, enter a name and select Host. Other players open the same venue, enter the eight-character code and select Join. Finish a round after joining to share your best. The park tracks all six courts separately. Lower Ninja times win. The board compares results reported by each client and supports eight players. It does not synchronize arrows, obstacles or the start of each round. Leaving the venue or choosing Leave board removes your seat and scores. Inactive seats expire after 90 seconds.

### Hosted rooms

When hosting separately, update the Render service from the contents of `city-upload/render` (server.mjs and package.json) and publish the matching `city-upload/netlify` or `city-upload/cloudflare` directory. Keep CITY_ORIGIN set to the comma-separated frontend origins. The room server runs in one process. Restarting it clears active matches. From frontend, check the deployed API with `node scripts/check-room-server.mjs`. The checks use read-only polls for Pulse, bowling and challenge boards. HTTP 404 means the deployed service lacks the route or the server address is incorrect. A successful home page alone does not verify the game routes.

From the west entrance at the gold canopy, walk straight east on the ground floor. Before the central atrium, turn right toward the illuminated Pulse Arcade machines at street coordinates (67, 112.8). The mall map lists G / Pulse Arcade. Press E there, then walk up to a table on the left, a cabinet on the right or the pit at the end of the center aisle and press E again. Classic games opens the previous archery and tag menu.

- Air Hockey supports unlimited Practice, CPU and two-player games. Use the pointer or WASD to move and click or press Space to serve. Defend the near goal. First to seven wins in competitive play.
- Hoops supports Practice or a 45-second Shootout. Aim with the pointer or A and D. Hold click or Space to charge and release to shoot. Tap for 60% power. The dotted preview is available in practice. A basket is two points.
- Dash Cars has a 34 × 33 m open floor. Pick a color and select Bumpers vs bots for five computer drivers or Bumpers with friends for a private 2–6 player session. Drive through the middle and hit other cars to build your hit count. Leave whenever you like. W accelerates, S brakes and reverses, A and D steer and R recovers after a delay.
- Time trial and Race with friends use the outer gates on the same floor. Steering help follows the course when you accelerate and release the steering keys. Three-lap races give the remaining racers 18 seconds after the first finish. The larger route has its own local time-trial record.

Select Play with friends and send the displayed code privately. Friends can enter it at any station on the same city server. Everyone selects Ready, then the host selects Start. A hoops room reserves both cabinets. Watch opens a live friends game from its station. Leaving an active match ends it for everyone. A lost connection pauses the game after five seconds. Return to Pulse in the same tab within 90 seconds to reclaim a seat. Rooms live in one city server process and end on restart. Solo games simulate locally and advertise occupancy when the server is available.

Leave or Escape returns you to the aisle. Walk back through the entrance or choose Back to mall. Enable Sound in city settings for effects.

From frontend, use the same Node server for the city and arcade.

```powershell
npm.cmd run build
npm.cmd start
```

In a second frontend terminal, run checks with Chrome installed and the local server listening on 4173.

```powershell
node --test --test-isolation=none
node scripts/benchmark-route.mjs --pulse-friends --captures http://127.0.0.1:4173/
```

Tune the portal in src/ArcadeCabinets.jsx, hall and stations in src/PulseHall.jsx and boundary colliders in src/PulseVenue.jsx. Update proximity, controls and camera in src/pulse.js and src/PulseHud.jsx. Shared fixed-step rules live in src/pulseSports.js and src/pulseRace.js. For private rooms use server/pulseRelay.mjs and the /api/pulse route in server/multiplayer.mjs. Deploy the updated city server alongside the frontend when hosting separately.

## Tide Lanes

Enter the ground floor from Harbor Gardens and turn right at the atrium. Follow the outer gallery past Atelier No. 1 toward Botanica. Select **G / Tide Lanes** in the mall directory to mark the doorway. Walk through the teal arch, approach a numbered terminal and press **E**. The 36 × 34 m room uses a separate physics deck above Solara, like Trampoline World. Headspace on L1 still sells the former Sound Lab products.

Press **J** or click the music note to open Lane radio. Choose Lagoon Lights or Afterglow, adjust volume, or pause. Music settings are local to this browser. Music stops on exit and pauses while you listen to video sound.

Select wall A or B, then **Watch** for a close view. Use **Back to lanes** or Escape to return. To change the program for everyone, join street chat and unlock screens with the cinema host code. Open the existing Movie library to save a title and a YouTube, Vimeo or direct video link. Choose **Play on Wall A** or **Play on Wall B**. The two walls and three theater screens each have their own playback position. Direct files must permit cross-origin playback. Embedded videos depend on the provider allowing playback.

- **Practice** keeps the remaining pins after each roll. Clear them for a new rack or use Reset rack. Select a corner pin, a 7–10 split or the full rack. Bumpers are available here.
- **Local match** supports one to four players. Use + Player before check-in. Pass the controls when the next bowler's name appears. Use Scorecard for marks and running totals. Rematch keeps the roster.
- **Host room** creates a private game. Give friends the eight-character code. At any terminal, each friend enters their name and code, selects Join room and then Ready. The host starts with two to four players. The server assigns seats and validates each delivery. Leave lane ends an active room for everyone. Guests may withdraw from a waiting lobby.

Choose a weight and drag the starting position, aim, power and hook sliders. Aim measures centimetres from centre at the head pin before hook. Press Roll or tap Space to use the selected power. Alternatively hold Space and release on the meter. Assist displays the initial guide, helps with the right pocket and widens the power window. V cycles Director, Chase, Deck and Fixed. Enable City sounds in settings. Leave lane returns you to the aisle. Walk between the centre seats to exit.

From `frontend`, run `npm.cmd run build` followed by `npm.cmd start`. For online games use one server process shared by all players. The browser keeps a seat token in session storage. Connections can resume automatically in the hall. On reload return to the hall in the same tab. After 15 seconds away play pauses, and after 90 seconds of inactivity from a member the room expires. Rooms are in memory and end on server restart. If deploying, update the Render service and frontend together. The API uses the same origin list as street chat.

Use `src/bowlLayout.js` for lane spacing and count (use an even number from two to six for paired returns), `BowlingHall.jsx` for materials, lighting and monitors, `BowlAction.jsx` for playback, `bowlCamera.js` for camera marks, `bowlPhysics.js` for Rapier, `bowlRules.js` for scoring, `bowling.js` for controls and sessions, and `server/bowlRelay.mjs` for room rules. Run the following against the local server in a second terminal from frontend.

```powershell
node --test --test-isolation=none
node scripts/benchmark-route.mjs --bowling --bowling-friends --captures http://127.0.0.1:4173/
```

## Trampoline World

The original gallery shop is now reception. Walk through its centre to enter a separate 36 × 34 m hall with 10 m headroom. The entrance row has Slam Dunk on the left, Free Jump in the middle and the Foam Pit on the right. Across the wide aisle are the Performance Wall, Ninja Course and Dodgeball. The white exit on the radar leads back to reception.

Pin **L1 / Trampoline World** in the directory. Head north from the west escalator to the purple entrance on the northwest curve of the gallery. Walk straight through the central opening. The dark woven beds bounce automatically. Use WASD to steer, hold Shift to run and press Space just before landing for extra height. The outside banks push you back in.

Step into a court and press E or use the on-screen button. R retries, Q cancels and walking out clears the activity. The cross aisle behind the central beds connects the rear courts. Retrace your steps past reception to leave. Enable **City settings → Sound → City sounds** for impact and scoring cues.

| Court | Goal |
| --- | --- |
| Free Jump | Follow the gold rings for 30 seconds. F on the way up spins the avatar. A completed spin earns 25 extra points on a correct landing. Misses and padding reset the chain. |
| Slam Dunk | E takes the ball. Bounce toward the hoop, then press E in reach. Return to the front bed for another ball. Score as many baskets as possible in 20 seconds. |
| Foam Pit | Launch from the gold bed. Land on a 10, 25 or 50 ring. Press E to reset or walk off the airbag. |
| Performance Wall | Steer toward one shelf at a time. Drop back onto the green bed between attempts. |
| Ninja Course | Space and forward to the violet step, right along the beam, then bounce toward the yellow finish. Falls cost two seconds and restore the last checkpoint. Lowest time wins. |
| Dodgeball | Line up with the bright disk and throw with E. Dodge the return by jumping or leaving the red ring. Hits earn 10, dodges earn 3 and getting hit costs 5. |

Rounds are individual. Personal records use browser storage under `market-street.trampoline.v1` with an in-memory fallback.

Both washrooms have privacy screens and tiled routes to wider stalls. These fixtures are scenery. New signs, flowers, pennants and life rings are in CityDetails.jsx.

## Development

The architecture is authored in `blender/scripts/generate_solara.py`. Rebuild from the project root in PowerShell with the existing Podman image. Regenerating replaces the editable Blender file and outputs, so save manual edits separately.

```powershell
.\blender\Invoke-Blender.ps1 -Script generate_solara.py
Set-Location frontend
npm.cmd run build
node --test --test-isolation=none
npm.cmd start
```

The generated files are `blender/source/solara.blend`, `blender/output/solara.glb` and the architecture preview `blender/output/solara.png`. The game adds stock, signs, escalators and NPCs. See the screenshots in `design/solara-*.jpg`. The dome, fountain and balcony take inspiration from [Powerlong Xiamen](https://www.jerde.com/projects/7862/powerlong-xiamen).

- Edit stores and catalog links in `frontend/src/mallStores.js` and display geometry in `MallShops.jsx`.
- Edit crowds and greetings in `MallCrowd.jsx`, escalator logic in `mallAccess.js`, and moving steps in `MallAccess.jsx`.
- Keep deck openings, store angles, wall colliders and world coordinates synchronized when editing `Solara.jsx` or the Blender script. The mall origin is (100, 110) on the city XZ plane. Floor tops are 0.1 and 6.1 metres.
- Run the browser route in another frontend terminal against the local HTTP server. It uses a temporary Chrome profile and tests both escalators and packing a product.

```powershell
node scripts/benchmark-route.mjs http://127.0.0.1:4173/ --park --activities --back-courts --round-trip --captures
```

Use the URL ending in /#profile in the same command to include WebGL draw and triangle counts. The counters apply only in the benchmark browser and include shadow passes.

The reception sits in the existing Blender shell. Crossing the opening moves the avatar onto a separate physics deck at Y = 64 m above Solara. The deck is visible only inside the park. Local X spans −18 to 18 m and Z runs from 0 at the exit to −34 m at the far wall.

Tune beds, boundaries, steering and bounce height in `frontend/src/trampoline.js`. Edit targets, platform heights, timing and scoring in `parkRounds.js`. Adjust the scenery and dynamic props in `TrampolinePark.jsx`, camera and physics hooks in `World.jsx`, hints in `ParkHud.jsx` and sound cues in `parkAudio.js`. The radar in `StreetMap.jsx` reads the bed layout directly. Update its court outlines if you move the obstacles.

The pre-mall ZIP is a private project backup. Extract it in a separate folder for rollback and use `npm.cmd ci` inside the restored frontend to reinstall dependencies. Keep the ZIP outside public hosting folders.
