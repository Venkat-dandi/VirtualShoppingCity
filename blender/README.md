# Blender asset pipeline

Run these PowerShell commands from the VirtualShoppingCity workspace. The tested environment uses Podman 6.0.2, the running WSL machine podman-machine-default and Blender 4.0.2. The original Ubuntu 24.04 Containerfile sets blender as the entry point and /workspace as its working directory.

```powershell
podman machine list
podman images localhost/blender-engine
podman run --rm --pull=never --network=none localhost/blender-engine:local --version
podman build --pull=never -t localhost/blender-engine:gltf -f blender/Containerfile.gltf blender
.\blender\Invoke-Blender.ps1 -Version
.\blender\Invoke-Blender.ps1 generate_cafe.py
.\blender\Invoke-Blender.ps1 validate_cafe.py
```

If the existing machine is stopped, use `podman machine start podman-machine-default`. The derived image is already built on the tested machine. Rebuild it after replacing the base image. The build requires access to the Ubuntu package repositories. Generation and validation run offline. The wrapper accepts another Python filename from blender/scripts and propagates errors. Podman mounts the Windows blender directory at /workspace. Each run uses a fresh background process.

## Outputs

- source/alder-cafe.blend contains editable mesh components, linked geometry, materials, a movable door hinge and a separate preview studio collection.
- output/alder-cafe.glb contains the building and its interior. The floor centre is at the horizontal origin, with ground level at zero. The facade faces Blender -Y, exported as glTF +Z. The export uses metres and glTF Y-up.
- output/alder-cafe.png is a Cycles studio render of the source scene. Inspect the entrance, signage and glazing when changing geometry. Rerunning generation replaces these three files.

The generator fixes the foliage seed and reuses mesh data for repeated architectural elements and furniture. PBR materials use constant factors without texture downloads. Validation checks GLB framing, embedded buffer bounds, material and triangle budgets, absence of preview cameras/lights, clean import, door geometry and building dimensions. The sample measures 9.50 x 7.30 x 4.20 metres including the awnings. It uses 14 mesh definitions, 10 materials and 213 mesh nodes. Shared mesh definitions reduce stored geometry. Draw calls still need profiling in Three.js.

## Environment limitations and next checkpoint

The original image (f3af4c329440) can run bpy but its packaged glTF exporter needs python3-numpy. Containerfile.gltf extends the existing local tag with this dependency. The image lacks the optional Draco library and OpenImageDenoise. The sample uses an uncompressed GLB and CPU sampling. The original Containerfile and Ubuntu package repositories do not pin exact package revisions, so reuse the tested image for consistent regeneration.

Use the PowerShell entry point for reproducible generation and review PNGs after edits. Consider a separate persistent Blender session with MCP when a concrete workflow requires querying or editing the same live scene across commands.

## Loom Studio

From the project root, run the garment generator before the showroom generator. The latter uses the finished garment GLB to stage three colorways in the interior preview.

```powershell
.\blender\Invoke-Blender.ps1 generate_loom_tee.py
.\blender\Invoke-Blender.ps1 generate_loom_studio.py
```

The editable files are `source/loom-tee.blend` and `source/loom-studio.blend`. Both scripts validate their GLBs and render matching PNGs in `output`. The showroom GLB batches its architecture into 18 material meshes. Sixteen meshes prefixed `COLLIDER_` provide axis-aligned boxes for Rapier and are hidden by the frontend. Its stepped rear wall keeps the northern avenue open; the street entrance has 2.5 metres of clearance.

The shell and garment have independent origins. In the studio's glTF coordinates the three rail hooks are at X −2.05, −0.35 and 1.35, all at Y 2.10 and Z −6.68. The game instances the single shirt model at those stations, with selection and color changes handled by the frontend.

## Market Street stores and merchandise

Run these commands from the project root to regenerate the editable scenes in `blender/source`, browser models and matching preview renders in `blender/output`.

```powershell
.\blender\Invoke-Blender.ps1 generate_market_showrooms.py
.\blender\Invoke-Blender.ps1 generate_retail_products.py
.\blender\Invoke-Blender.ps1 generate_arcade_signatures.py
.\blender\Invoke-Blender.ps1 generate_cafe_products.py
```

Circuit Supply, Orchard Market and Arcade Mall each have a 7.8 × 10.8 m footprint. Their centered entrances face local +Z. Each interior has three display plinths with tops at 0.93 m, and separate collision boxes for the furniture and building. The product libraries use catalog IDs as node names so the same model can appear on a physical shelf and on the inspection turntable.

## Meridian Picture Palace

Run `.\blender\Invoke-Blender.ps1 generate_meridian_cinema.py` from the project root to regenerate the editable cinema, its GLB, and exterior and auditorium previews. Blender runs in the existing Podman image. The previews use Cycles and an albedo-guided bilateral filter. The exported GLB embeds woven colour and normal textures for the seating, acoustic panels and carpet.

The building is 42 by 26 metres with three 24-seat auditoriums. Its glTF entrance faces local +Z. Seats and aisle guides use the same coordinates in each hall. Materials are combined on export and the frontend hides the collision proxy meshes. The auditorium preview uses a studio projection surface. In the game, the curved screens are rendered separately so each auditorium can play its own video.
