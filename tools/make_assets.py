"""Tạo tài nguyên dùng chung cho mọi bên đo: mô hình, ánh sáng, nền, clip. Chạy: python tools/make_assets.py <font> <font_bold>"""
import io, json, math, struct, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
A = Path(__file__).resolve().parent.parent / "assets"
A.mkdir(exist_ok=True)

# ---------- mô hình (Y hướng lên, mặt trước +Z)
def outline(w, h, r, n=16):
    p = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n+1):
            a = math.radians(a0 + 90*k/n); p.append((cx+r*math.cos(a), cy+r*math.sin(a), math.cos(a), math.sin(a)))
    return p
def solid(w, h, r, z0, z1, e, ox=0, oy=0, steps=6):
    O = outline(w, h, r); N = len(O); P, Q, I, rings = [], [], [], []
    for s in range(steps+1): t = math.radians(-90+90*s/steps); rings.append((z0+e+e*math.sin(t), e*(1-math.cos(t)), t))
    for s in range(steps+1): t = math.radians(90*s/steps); rings.append((z1-e+e*math.sin(t), e*(1-math.cos(t)), t))
    for z, ins, t in rings:
        for x, y, nx, ny in O: P.append((ox+x-nx*ins, oy+y-ny*ins, z)); Q.append((nx*math.cos(t), ny*math.cos(t), math.sin(t)))
    for j in range(len(rings)-1):
        for i in range(N):
            a = j*N+i; b = j*N+(i+1) % N; I += [a, b, b+N, a, b+N, a+N]
    for z, sg in ((z0, -1), (z1, 1)):
        c = len(P); P.append((ox, oy, z)); Q.append((0, 0, sg))
        for x, y, nx, ny in O: P.append((ox+x-nx*e, oy+y-ny*e, z)); Q.append((0, 0, sg))
        for i in range(N):
            a = c+1+i; b = c+1+(i+1) % N; I += [c, a, b] if sg > 0 else [c, b, a]
    return P, Q, [(0, 0)]*len(P), I
def flat(w, h, r, z):
    O = outline(w, h, r); N = len(O); P = [(0, 0, z)] + [(x, y, z) for x, y, _, _ in O]
    return P, [(0, 0, 1)]*len(P), [(.5+x/w, .5-y/h) for x, y, _ in P], [v for i in range(N) for v in (0, 1+i, 1+(i+1) % N)]
def phone(kind, clay):
    w, h, t = .7394, 1.5, .08
    ps = [("body", solid(w, h, .12 if kind == "pro" else .108, -t/2, t/2, .014 if kind == "pro" else .024), 0),
          ("glass", flat(w-.03, h-.03, .108 if kind == "pro" else .1, t/2+.0006), 1), ("screen", flat(w-.06, h-.06, .095, t/2+.0012), 2)]
    if kind == "pro":
        ps.append(("bump", solid(.33, .33, .08, -t/2-.02, -t/2+.01, .008, .17, .55), 0))
        lens = ((.10, .62), (.10, .48), (.24, .55))
    else:
        ps.append(("bump", solid(.17, .47, .08, -t/2-.018, -t/2+.01, .008, .24, .47), 0))
        lens = ((.24, .62), (.24, .47), (.24, .32))
    for k, (x, y) in enumerate(lens): ps.append((f"lens{k}", solid(.11, .11, .0549, -t/2-.034, -t/2, .006, x, y), 1))
    ps.append(("key0", solid(.012, .16, .0058, -.014, .014, .003, -w/2-.002, .28), 0)); ps.append(("key1", solid(.012, .22, .0058, -.014, .014, .003, w/2+.002, .22), 0))
    B = bytearray(); V, Ac, M, Nd = [], [], [], []
    def add(d, target):
        while len(B) % 4: B.append(0)
        V.append({"buffer": 0, "byteOffset": len(B), "byteLength": len(d), "target": target}); B.extend(d); return len(V)-1
    for name, (P, Q, U, I), m in ps:
        a = len(Ac); vec = lambda X, n: b"".join(struct.pack(f"<{n}f", *p) for p in X)
        Ac.append({"bufferView": add(vec(P, 3), 34962), "componentType": 5126, "count": len(P), "type": "VEC3", "min": [min(p[i] for p in P) for i in range(3)], "max": [max(p[i] for p in P) for i in range(3)]})
        Ac.append({"bufferView": add(vec(Q, 3), 34962), "componentType": 5126, "count": len(P), "type": "VEC3"})
        Ac.append({"bufferView": add(vec(U, 2), 34962), "componentType": 5126, "count": len(P), "type": "VEC2"})
        Ac.append({"bufferView": add(struct.pack(f"<{len(I)}I", *I), 34963), "componentType": 5125, "count": len(I), "type": "SCALAR"})
        M.append({"name": name, "primitives": [{"attributes": {"POSITION": a, "NORMAL": a+1, "TEXCOORD_0": a+2}, "indices": a+3, "material": m}]}); Nd.append({"mesh": len(M)-1, "name": name})
    mat = lambda n, c, me, ro: {"name": n, "pbrMetallicRoughness": {"baseColorFactor": c+[1], "metallicFactor": me, "roughnessFactor": ro}}
    g = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(Nd)))}], "nodes": Nd, "meshes": M, "accessors": Ac, "bufferViews": V, "buffers": [{"byteLength": len(B)}],
         "materials": [mat("clay", [.33, .24, .82], 0., .8) if clay else mat("metal", [.62, .63, .67], 1., .28), mat("blackglass", [.01, .01, .012], 0., .1), mat("screen", [0, 0, 0], 0., .1)]}
    j = json.dumps(g).encode(); j += b" "*(-len(j) % 4)
    return struct.pack("<III", 0x46546C67, 2, 28+len(j)+len(B)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(B), 0x004E4942) + bytes(B)
for s, k, c in (("gs1", "pro", False), ("gs2", "flat", True), ("gs3", "pro", False)): (A/f"blank_{s}.glb").write_bytes(phone(k, c))

# ---------- ánh sáng studio: cùng một hàm theo hướng, ghi theo quy ước của từng bên
W, H = 512, 256
def light(th, ph):
    v = np.stack([.30+.12*np.sin(ph)]*3, -1)
    for t0, p0, tw, pw, i, col in ((150, 30, 26, 34, 3.4, (1, .97, .93)), (12, 18, 9, 48, 3.0, (.93, .96, 1)), (90, 78, 80, 10, 2.2, (1, 1, 1)), (-90, 35, 40, 26, 2.4, (1, .98, 1)), (90, -35, 60, 14, .5, (.9, .85, 1))):
        d = (np.degrees(th)-t0+180) % 360-180; e = lambda x, w: 1/(1+np.exp((np.abs(x)-w)/2.5))
        v = v + i*(e(d, tw)*e(np.degrees(ph)-p0, pw))[..., None]*np.array(col)
    return v
def hdr(path, theta):
    ph = (.5-(np.arange(H)+.5)/H)*math.pi; th, ph = np.meshgrid(theta, ph); v = light(th, ph)
    m = v.max(-1); e = np.ceil(np.log2(m)).astype(int); s = 256/2.0**e
    px = np.concatenate([np.clip(v*s[..., None], 0, 255).astype(np.uint8), (e+128).astype(np.uint8)[..., None]], -1)
    path.write_bytes(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n" + f"-Y {H} +X {W}\n".encode() + px.tobytes())
u = (np.arange(W)+.5)/W
hdr(A/"env_z.hdr", -u*2*math.pi)          # lõi Rust: u = atan2(y, x) với y = -z
hdr(A/"env_y.hdr", (u-.5)*2*math.pi)      # Three.js: u = atan2(z, x)/2pi + 0.5

# ---------- nền kèm bóng mềm tĩnh
for s, w, h, a, b, sy in (("gs1", 1080, 1920, (236, 226, 255), (150, 128, 232), .93), ("gs2", 1080, 1080, (255, 238, 226), (246, 178, 150), .93), ("gs3", 1920, 1080, (222, 240, 252), (120, 168, 226), .97)):
    y, x = np.mgrid[0:h, 0:w]; t = (y/h*.8+x/w*.2)[..., None]; c = np.array(a)*(1-t)+np.array(b)*t
    r = np.sqrt(((x-w/2)/(min(w, h)*.36))**2+((y-h*sy)/(h*.035))**2); c = c*(1-.38*np.exp(-r**2*1.2))[..., None]
    Image.fromarray((c+.5).astype(np.uint8)).save(A/f"bg_{s}.png")

# ---------- hai clip giao diện tiếng Việt, 720x1526, 30 fps, 8 giây
CW, CH = 720, 1526
F = lambda s, b=False: ImageFont.truetype(sys.argv[2 if b else 1], s)
def page(col, title, sub, rows, cta):
    im = Image.new("RGB", (CW, 2300), (247, 248, 252)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, CW, 300), fill=col); d.text((44, 110), title, font=F(52, 1), fill="white"); d.text((44, 190), sub, font=F(30), fill=(238, 236, 255))
    pal = [(255, 140, 80), (60, 190, 140), (80, 150, 250), (240, 90, 140), (150, 110, 240)]
    for i, (t, s) in enumerate(rows):
        y = 340+i*200; d.rounded_rectangle((36, y, CW-36, y+172), 28, fill="white", outline=(222, 224, 235), width=2); d.ellipse((60, y+40, 152, y+132), fill=pal[i % 5])
        d.text((180, y+36), t, font=F(34, 1), fill=(30, 30, 50)); d.text((180, y+90), s, font=F(22), fill=(105, 108, 128)); d.line((180, y+136, 180+300, y+136), fill=(228, 230, 240), width=8); d.line((180, y+136, 180+60+(i*73) % 230, y+136), fill=pal[i % 5], width=8)
    return im, cta
def frame(p, scroll, col, press):
    im = p[0].crop((0, int(scroll), CW, int(scroll)+CH)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, CW, 58), fill=col); d.text((40, 12), "9:41", font=F(26, 1), fill="white"); d.rounded_rectangle((CW-92, 20, CW-44, 42), 6, outline="white", width=2); d.rectangle((CW-88, 24, CW-58, 38), fill="white")
    c = tuple(int(v*(.78 if press else 1)) for v in col); d.rounded_rectangle((44, CH-150, CW-44, CH-46), 52, fill=c); d.text((CW/2, CH-98), p[1], font=F(36, 1), fill="white", anchor="mm"); return im
ease = lambda x: (lambda x: x*x*(3-2*x))(min(max(x, 0), 1))
def clip(name, col, p1, p2, t_scroll, t_tap):
    a, b = page(col, *p1), page(col, *p2)
    ff = subprocess.Popen([*FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{CW}x{CH}", "-r", "30", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", OUT+f"/{name}.mp4"], stdin=subprocess.PIPE)
    for f in range(240):
        t = f/30; im = frame(a, 420*ease((t-t_scroll)/1.1), col, t_tap-.1 < t < t_tap+.12); k = ease((t-t_tap-.1)/.4)
        if k > 0: im.paste(frame(b, 300*ease((t-t_tap-1.6)/1.2), col, False), (int(CW*(1-k)), 0))
        q = (t-t_tap+.25)/.6
        if 0 < q < 1: o = Image.new("L", (CW, CH), 0); r = 30+50*q; ImageDraw.Draw(o).ellipse((CW/2-r, CH-98-r, CW/2+r, CH-98+r), fill=int(120*(1-q))); im.paste((255, 255, 255), (0, 0), o)
        ff.stdin.write(im.tobytes())
    ff.stdin.close(); assert ff.wait() == 0
import os
FF = os.environ.get("FFMPEG", "ffmpeg").split("|"); OUT = os.environ.get("CLIP_OUT", str(A))
clip("clip_a", (91, 60, 230), ("Xin chào, bạn mới!", "Hôm nay bạn muốn học gì?", [("Từ vựng tiếng Việt", "Đã thuộc 128 từ · còn 72 từ"), ("Luyện phát âm", "Dấu hỏi, dấu ngã, dấu nặng"), ("Bài kiểm tra tuần", "Kết thúc lúc 21:30 Chủ nhật"), ("Bảng xếp hạng", "Bạn đứng thứ 5 trong nhóm"), ("Ngữ pháp cơ bản", "Thì hiện tại, quá khứ, tương lai"), ("Truyện ngắn mỗi ngày", "Những người bạn ở phố nhỏ"), ("Ôn lại lỗi sai", "Còn 9 câu cần xem lại")], "Bắt đầu học ngay"),
     ("Kết quả của bạn", "Tuyệt vời, tiếp tục nhé!", [("Độ chính xác", "Đúng 18 trên 20 câu hỏi"), ("Chuỗi ngày học", "Đã giữ được 12 ngày liên tiếp"), ("Điểm kinh nghiệm", "Thêm 240 điểm hôm nay"), ("Từ khó nhất", "Khuếch đại · nghiêng ngả"), ("Mục tiêu tiếp theo", "Hoàn thành chủ đề Ẩm thực"), ("Nhắc học", "Mỗi ngày lúc 20:00")], "Học bài tiếp theo"), .9, 2.6)
clip("clip_b", (222, 84, 60), ("Bếp nhà hôm nay", "Gợi ý món ngon dưới 30 phút", [("Bún chả Hà Nội", "Thịt nướng, nước chấm chua ngọt"), ("Canh chua cá lóc", "Me, cà chua, dọc mùng"), ("Gỏi cuốn tôm thịt", "Bánh tráng, rau sống, bún tươi"), ("Phở gà ta", "Nước dùng ninh trong hai giờ"), ("Đậu hũ sốt nấm", "Món chay nhẹ bụng buổi tối"), ("Chè đậu xanh", "Nước cốt dừa, lá dứa"), ("Bánh xèo giòn", "Bột gạo, nghệ, giá đỗ")], "Thêm vào giỏ hàng"),
     ("Giỏ hàng", "Giao trong 45 phút", [("Thịt ba chỉ 500 g", "Đã giảm 15% cho hội viên"), ("Rau thơm các loại", "Tía tô, kinh giới, húng quế"), ("Nước mắm cốt", "Chai thủy tinh 500 ml"), ("Bún tươi 1 kg", "Làm mới mỗi buổi sáng"), ("Phí giao hàng", "Miễn phí đơn từ 199.000 đ"), ("Ghi chú", "Gọi trước khi giao")], "Đặt hàng"), 1.7, 3.8)
