# Baja or Bust

Drive a 4×4 from San Diego through San Ysidro and Tijuana, then south through Rosarito and Ensenada to five overnight stops and destinations in Baja. Surf, cook, take deliveries, manage camp and test your line on the Misión Santa María 4×4 trail near Cataviña. The Three.js build runs offline in a WebGL 2 browser.

## Play

Open [dist/index.html](dist/index.html) in a browser after building. The first visit starts a short, skippable tutorial. Drive through the first flags, try one 4×4 gate and copy a daily challenge if you want a friend to join. The first road stamp counts toward your trip. **Pause → Play quick tutorial** replays the lesson on a disposable trip. Shared sprint links go directly to the race briefing.

Press **M** or tap the map to open the route and road passport. Each of 23 locations offers a lane, speed or photo challenge. Aim for the marked lane and follow the speed target. Brake to a stop in a turquoise box to unlock its postcard. Reverse and approach again to retry a missed gate. Chain successes for up to 4× points. Five stamps in a trip earn two permanent gear credits.

Tap **Try the Jeep** above the speedometer while stopped. Drag to rotate the Wrangler, then choose **Drive the Jeep** to keep it for your trip or **Rock crawl** to try it at Cataviña without changing your saved rig. A link ending in `?rig=wrangler` opens this preview directly. The Sprinter is the default. Both starters are free, including on older saves. Press **J → Rig** to switch back or unlock other vehicles.

Use the pause menu to jump into **Last Light**, **Beach day**, **4×4 Trail** or **Daily run**.

## Last Light at Rosarito

You have 60 seconds to drive from San Diego and surf before sunset. Hold ↑ to start. Steer through the first pair of flags to choose your line.

- **Left · Slalom** has eight alternating gates worth 260 points each.
- **Right · Coast** has six gates worth 200 points each and gives you four extra seconds.

Hit the center of a gate for 100 extra points. The faster you get to Rosarito, the longer you can ride. You start on your feet. Alternate ↓ and ↑ near the edges of the wave, following the lit buttons. Tap **Snap** or Space as you turn for a bonus. Climb through the lip with Space held to launch, then tap ← or → to spin.

Press **R** or tap **Retry same set** for another shot at the same gates and swell. **New swell** rolls a different set. **Copy challenge link** sends the current result to your clipboard. A friend can open it directly and compare road and surf points separately. Offline, paste the invitation or the 14-character code printed on the PNG postcard into **Last Light → Enter code**. Challenges use a stock rig, leave your trip alone and store a separate best per set on this device. The code checks for typos. Scores are on the honor system.

## Controls

| Control | Action |
| --- | --- |
| ↑ or W | Accelerate |
| ↓ or S | Brake, then reverse |
| ← / → or A / D | Steer |
| Space | Handbrake · 4-LO / 4-HI transfer case on rock trail · action in minigames |
| B or tap the road | Honk at a sedan, pickup, colectivo, surfboard-toting Vocho or even a cow. Three different replies in one trip earn a gear credit. |
| C | Cycle cameras (including Spotter wheel cam on the 4×4 trail) |
| R on the rock trail | Winch the rig out for a three-second penalty |
| Drag / scroll | Orbit / zoom |
| M | Real Baja California peninsula map & supplies |
| J | Trip journal, rig selection, gear upgrades & paint finishes |
| Esc or P | Pause, change steering assist, or recover the rig |

Touch controls appear on smaller screens and touch devices. Tap the minimap to open the route. Sound starts after the first interaction.

## Race a friend

The daily sprint uses a UTC date to place nine gates on the 650 m from Ensenada to Punta Baja. Missed gates cost two seconds. Shoulder impacts cost one second. Race again to see your best run as a ghost, or copy a challenge after finishing. On a public host the challenge includes a URL. Offline or on localhost, a friend with a copy of the game can paste the challenge into **Daily run → Enter friend’s challenge**. Replays store up to two minutes of positions. Times are friendly challenges with no server validation.

Open the pause menu or route map to export a PNG postcard. Trips and personal bests use browser storage, with a session-only fallback when storage is unavailable. They stay on the device and browser where you played. Changing the public hostname starts a separate save.

## Develop

Use Node 22.13 or newer. Run `npm ci`, then `npm run dev`. Run `npm test` for gameplay, replay and analytics checks. Run `npm run build` to produce the self-contained HTML file. It can be hosted directly on a static site.

The world is procedural and the road is compressed for play. Choose from four modeled rigs including the Baja Sprinter 4×4, Jeep Wrangler JL, Sierra Tacoma Overland and ’76 Baja Bronco 4×4. Third-party licenses for Three.js and fonts are embedded in the built HTML.

## Gameplay counts

The live Cloudflare game sends batches of fixed action names to its own Worker. Each action counts once per page load. Reloads can count again. The game skips these requests on other hosts, offline copies, and browsers signaling Global Privacy Control or Do Not Track. Use **Pause → Share anonymous gameplay counts** to turn them off. This setting is separate from the Cloudflare Web Analytics page-view beacon.

The Worker saves only the Pacific date, action and total in the `GAMEPLAY` D1 binding. Wrangler provisions the database on first deploy. The report shows the last 30 days. Counts can be affected by blocked requests, midnight boundaries or synthetic traffic. A copied link and a visit through a challenge link are separate actions. The report cannot identify players or connect a particular invite to a visitor.

### Owner access

Open `~/.local/share/baja-or-bust/analytics/Gameplay.html` in a browser. Keep this file and `reader.key` private. The generated HTML includes a read-only credential. Only the SHA-256 digest belongs in the repository. The report template and Worker stay outside the public assets directory.

Run `node analytics/build-report.mjs` on the owner's machine to rebuild the viewer. If the key is lost or exposed, run `node analytics/build-report.mjs --rotate` and redeploy the updated `worker/reader.json` to invalidate the old copy. If using the optional `REPORT_SHA256` override, update that digest as well.

## Route and data

The map shows a roughly 2,125 km itinerary including out-and-back detours to surf and fishing towns. In-game metre markers count down along the compressed course. Map kilometres follow the road distance of each leg. San Diego starts at game metre −1140, San Ysidro is −860, Tijuana is −740 and Ensenada is zero. Keeping Ensenada at zero preserves the existing stop coordinates and sprint start. The driving scenes, camp layouts, surface challenges and Misión Santa María trail near Cataviña are artistic interpretations for play.

The bundled atlas is offline. It contains the following data.

- The route and distance data are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). [OSRM](https://project-osrm.org/) provided the driving route. Each leg stores its start position, cumulative kilometres and evenly spaced longitude/latitude samples.
- [Natural Earth](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/) land polygons provide the coastline. [Mapzen Terrarium](https://www.mapzen.com/blog/terrain-tile-service/) elevation tiles provide relief. Terrain sources include INEGI Continental Relief 2016 for Mexico, USGS 3DEP, GMTED2010, SRTM and NOAA ETOPO1. See the [terrain credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- The relief raster encodes square-root elevation, reserving zero for the sea. Every four game metres a profile row records elevation, left and right ridge height, left and right coastal exposure, and the smoothed lateral road offset. The renderer interpolates between samples and levels out at camp.
