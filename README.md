# Baja or Bust

A 3D Baja California overland & surf road-trip game built with Three.js. Drive a custom Sprinter 4×4 down the peninsula from Punta Baja and Bahía Tortugas to Scorpion Bay, historic Todos Santos, and El Arco in Cabo San Lucas — with surfing, camp cooking, overnight wind/fire management, local delivery jobs, and a technical Arroyo Seco 4×4 rock-crawl trail. The single-file build runs offline and needs WebGL 2.

## Play

Open [dist/index.html](dist/index.html) in a browser after building. Drive south to five authentic Baja stops, or jump straight into **Beach day**, **4×4 Trail**, or the **Daily run** from the top bar.

| Control | Action |
| --- | --- |
| ↑ or W | Accelerate |
| ↓ or S | Brake, then reverse |
| ← / → or A / D | Steer |
| Space | Handbrake · 4-LO / 4-HI transfer case on rock trail · action in minigames |
| C | Cycle cameras (including Spotter wheel cam on the 4×4 trail) |
| Drag / scroll | Orbit / zoom |
| M | Real Baja California peninsula map & supplies |
| J | Trip journal, gear upgrades & Sprinter paint finishes |
| Esc or P | Pause, change steering assist, or recover the van |

Touch controls appear on smaller screens and touch devices. Tap the minimap to open the route. Sound starts after the first interaction.

## Race a friend

The daily sprint uses a UTC date to place nine gates on the first 650 m. Missed gates cost two seconds. Shoulder impacts cost one second. Race again to see your best run as a ghost, or copy a challenge after finishing. On a public host the challenge includes a URL. Offline or on localhost, a friend with a copy of the game can paste the challenge into **Daily run → Enter friend’s challenge**. Replays store up to two minutes of positions. Times are friendly challenges with no server validation.

Open the pause menu or route map to export a PNG postcard. Trips and personal bests use browser storage, with a session-only fallback when storage is unavailable. They stay on the device and browser where you played.

## Develop

Use Node 22.12 or newer. Run `npm ci`, then `npm run dev`. Run `npm test` for deterministic gameplay and replay checks. Run `npm run build` to produce the self-contained HTML file. It can be hosted directly on a static site.

The world is procedural and the road is compressed for play. Features three original 3D overland rigs (Baja Sprinter 4×4, Sierra Tacoma Overland, and ’76 Baja Bronco 4×4). Third-party licenses for Three.js and fonts are embedded in the built HTML.
