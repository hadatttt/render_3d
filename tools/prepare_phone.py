"""Chuẩn hóa iPhone 15 Pro Max để hai bên đọc giống nhau. Chạy: python tools/prepare_phone.py <iphone-15-pro-max.glb>

- Phóng để màn hình cao 1,44 đơn vị; đổi tên vật liệu màn hình thành "screen".
- Lõi Rust chỉ đọc bộ UV đầu tiên: texture dùng bộ UV khác được thay bằng giá trị trung bình (độ kim loại, độ nhám) hoặc bỏ (normal, AO).
- Ghi hai bản: phone_real.glb (vỏ gốc) và phone_clay.glb (vỏ đất sét)."""
import copy, io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
A = Path(__file__).resolve().parent.parent / "assets"
raw = Path(sys.argv[1]).read_bytes(); n = struct.unpack("<I", raw[12:16])[0]
g = json.loads(raw[20:20+n]); blob = raw[28+n:]
K = 1.44 / 0.154374
g["nodes"].append({"name": "root", "scale": [K]*3, "children": list(g["scenes"][0]["nodes"])}); g["scenes"][0]["nodes"] = [len(g["nodes"])-1]
def image(t):
    v = g["bufferViews"][g["images"][g["textures"][t]["source"]]["bufferView"]]; o = v.get("byteOffset", 0)
    return np.asarray(Image.open(io.BytesIO(blob[o:o+v["byteLength"]])).convert("RGB")).reshape(-1, 3)/255
for m in g["materials"]:
    p = m["pbrMetallicRoughness"]
    if m["name"] == "SCREEN_0_display": m["name"] = "screen"; m.pop("doubleSided", None)
    t = p.get("metallicRoughnessTexture")
    if t and t.get("texCoord"):
        c = image(t["index"]); print(m["name"], "nhám", c[:, 1].mean().round(3), "±", c[:, 1].std().round(3), "kim loại", c[:, 2].mean().round(3), "±", c[:, 2].std().round(3))
        p["roughnessFactor"] = p.get("roughnessFactor", 1)*float(c[:, 1].mean()); p["metallicFactor"] = p.get("metallicFactor", 1)*float(c[:, 2].mean()); del p["metallicRoughnessTexture"]
    for k in ("normalTexture", "occlusionTexture"):
        if m.get(k, {}).get("texCoord"): del m[k]
def save(name, g):
    # bỏ ảnh không còn dùng
    used = {}
    def visit(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k.endswith("Texture"): v["index"] = used.setdefault(v["index"], len(used))
                else: visit(v)
        elif isinstance(o, list):
            for v in o: visit(v)
    visit(g["materials"]); tex = [g["textures"][i] for i in used]; im = {}
    for t in tex: t["source"] = im.setdefault(t["source"], len(im))
    g["textures"] = tex; g["images"] = [g["images"][i] for i in im]
    if not tex: g.pop("textures"); g.pop("images"); g.pop("samplers", None)
    attrs = {"POSITION", "NORMAL", "TEXCOORD_0"}; acc = {}
    for me in g["meshes"]:
        for p in me["primitives"]:
            p["attributes"] = {k: acc.setdefault(v, len(acc)) for k, v in p["attributes"].items() if k in attrs}; p["indices"] = acc.setdefault(p["indices"], len(acc))
    g["accessors"] = [g["accessors"][i] for i in acc]; views, B = [], bytearray()
    for o in g["accessors"] + g.get("images", []):
        v = dict(g["bufferViews"][o["bufferView"]]); s = v.get("byteOffset", 0); d = blob[s:s+v["byteLength"]]
        while len(B) % 4: B.append(0)
        v["byteOffset"] = len(B); B += d; o["bufferView"] = len(views); views.append(v)
    while len(B) % 4: B.append(0)
    g["bufferViews"] = views; g["buffers"] = [{"byteLength": len(B)}]
    g["asset"]["copyright"] = "iPhone 15 Pro Max by Polyman_3D, CC BY 4.0, modified"
    j = json.dumps(g, separators=(",", ":")).encode(); j += b" "*(-len(j) % 4)
    (A/name).write_bytes(struct.pack("<III", 0x46546C67, 2, 28+len(j)+len(B)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(B), 0x004E4942) + B); print(name, (A/name).stat().st_size)
save("phone_real.glb", copy.deepcopy(g))
KEEP = {"screen", "cutout_pill_nocolor", "front_glass_bevel_nocolor", "front_gasket_nocolor"}
for m in g["materials"]:
    if m["name"] in KEEP or m.get("alphaMode") == "BLEND": continue
    lens = m["name"] in ("hUlRcbieVuIiOXG_nocolor", "EuTsEfyoAnyJIih_nocolor", "ujsvqBWRMnqdwPx_nocolor")
    nm, ds = m["name"], m.get("doubleSided", False); m.clear(); m.update({"name": nm, "doubleSided": ds, "pbrMetallicRoughness": {"baseColorFactor": [.02, .02, .03, 1] if lens else [.33, .24, .82, 1], "metallicFactor": 0, "roughnessFactor": .2 if lens else .8}})
save("phone_clay.glb", g)
