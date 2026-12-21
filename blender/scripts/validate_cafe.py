"""Check standalone glTF buffers, geometry budget and a clean Blender import."""
import json
import math
import struct
from pathlib import Path

import bpy
from mathutils import Vector

path = Path("/workspace/output/alder-cafe.glb")
raw = path.read_bytes()
magic, version, size, chunk_size, kind = struct.unpack_from("<4sIII4s", raw)
assert (magic, version, size, kind) == (b"glTF", 2, len(raw), b"JSON")
doc = json.loads(raw[20:20+chunk_size])
offset = 20 + chunk_size
payload, kind = struct.unpack_from("<I4s", raw, offset)
assert kind == b"BIN\0" and offset + 8 + payload == size
assert len(doc["buffers"]) == 1 and "uri" not in doc["buffers"][0]
assert doc["buffers"][0]["byteLength"] <= payload
for view in doc["bufferViews"]:
    assert view["buffer"] == 0
    assert view.get("byteOffset", 0) + view["byteLength"] <= payload
assert not doc.get("cameras") and "KHR_lights_punctual" not in doc.get("extensionsUsed", [])
assert len(doc["materials"]) <= 16
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(path)) == {"FINISHED"}
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
assert any(o.name.startswith("Door glass") for o in meshes)
points = [o.matrix_world @ Vector(p) for o in meshes for p in o.bound_box]
assert all(math.isfinite(v) for p in points for v in p)
extent = [max(p[i] for p in points) - min(p[i] for p in points) for i in range(3)]
assert 9 < extent[0] < 10 and 6 < extent[1] < 8 and 4 < extent[2] < 4.5
triangles = sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in meshes)
assert 0 < triangles <= 25000
print(f"PASS {size:,} bytes | {triangles:,} triangles | {len(meshes)} mesh nodes | "
      f"{len(doc['meshes'])} shared mesh definitions | {len(doc['materials'])} materials | "
      f"{[round(v, 2) for v in extent]} metres (Blender XYZ)")
