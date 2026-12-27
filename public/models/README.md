# Shared 3D model shelf (#637, grown by #901, #10512, #11783)

One shelf of CC0 models every game in the arcade can browse and reuse — with
ONE named exception: the USDCraft-10K street set is Apache-2.0, licensed by
Jon on 2026-12-26 (#11783); its license text sits beside it.
The index is `shelf.json` — one entry per model with name, what it is,
category, pack, author, license, source, path, format, size and bounds.

- **categories:** `characters` (rigged KayKit bodies), `vehicles` (the COMET
  DRIFT HD buggy + a Forge market cart), `scenery` (nature, racing props, and a
  village & fantasy kit — cottage, watchtower, windmill, well, campfire, statue,
  crates, barrels, benches, lamp posts, bridges, bushes, stumps, toadstools…),
  `props` (library pulls: the KayKit citybits street props and the USDCraft-10K
  street set — skateboard, hydrants, street lamp, benches, bike rack, mailbox,
  cone, traffic lights, jersey barrier, bollard, trash bin, parking meter, bus
  stop sign, slides).
- **browse:** open `/retrogames/models/shelf.json`, or in a game
  `import { browse, loadModel, facingOf, directionalIds } from 'utils/modelShelf.js'`.
- **conventions:** 1 unit = 1 metre, +Y up, origin on the ground. CC0 only —
  except the named #11783 exception above; `shelfcheck` refuses Apache-2.0 from
  any source that is not USDCraft-10K.
- **facing (#901):** every model carries a known forward — `forward = +Z`,
  `up = +Y`. `facing` is `radial` (no meaningful front — spin it freely),
  `+z` (a fronted prop: buildings, vehicles — square +Z toward the player/track)
  or `rigged` (facing lives in the pose, not the static mesh). Vertex-coloured
  kit pieces have their facing **proven from geometry** (`facingVerified`): a dark
  entry feature on +Z and nothing dark on −Z. A front facing backwards (−Z) is a
  build error and `shelfcheck` refuses it.

`scripts/build-shelf.mjs` regenerates the `scenery/` kit and the cart, derives
facing, and rewrites `shelf.json`; `scripts/shelfcheck.mjs` gates the index, the
models, and the facing law.

Need something the shelf doesn't have? Look in the **library index**
(`libraries.json`, #1140) — a link list of CC0/permitted sources (Kenney,
Quaternius, Poly Haven, Khronos samples, NVIDIA SimReady) with a license gate —
before modelling from scratch. Guide: `docs/MODELS.md`.
