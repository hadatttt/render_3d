# Kết quả đo ngày 23/12/2026

Lượt chạy: https://github.com/hadatttt/render_3d/actions/runs/51242741816 (5 cặp mỗi cảnh, 95 lượt, không lỗi). Mỗi cặp chạy trọn trên một máy, thứ tự đảo giữa các cặp. Số là trung vị, trong ngoặc là khoảng dao động.

![So sánh](so-sanh.jpg)

Từ trái sang, mỗi mốc thời gian: GS-1 gồm Three.js, Rust native, Rust WASM, Remotion; GS-2 gồm Three.js, native, WASM; GS-3 gồm Three.js, native.

## Giới hạn

- Máy là runner ARM64 của GitHub (Neoverse N2 hoặc V3), giới hạn 2 nhân và 8 GB RAM, không phải sandbox thật. Nên dùng tỷ lệ, không dùng số giây.
- GS-2 mới đo một mẫu máy với vỏ Clay.
- Bước comp của bản WASM mới chạy một luồng.

Máy: arm64, Neoverse-N2, 4 nhân, giới hạn: taskset -c 0,1; arm64, Neoverse-V3, 4 nhân, giới hạn: taskset -c 0,1

### GS1

| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |
|---|---|---|---|---|---|---|---|
| Three.js + SwiftShader, video đầu | 5 | 127.8 (125.8–128.8) | 1 | 245.7 (242.4–248.3) | 944.0 (933.0–1030.0) | 9 | render 127.7 |
| Three.js có lưu thân máy, video đầu | 5 | 130.8 (129.1–131.9) | 1.0x (1.0–1.0) | 251.7 (249.4–254.2) | 1661.0 (1658.0–1671.0) | 82 | body 116.9, comp 13.8 |
| Rust native ARM64, video đầu | 5 | 77.2 (68.1–77.6) | 1.7x (1.7–1.8) | 138.8 (124.7–139.3) | 405.0 (404.0–411.0) | 114 | body 62.9, comp 13.9 |
| Rust native ARM64, thay clip | 5 | 13.9 (12.6–14.0) | 9.2x (9.1–10.0) | 24.6 (22.4–24.9) | 408.0 (405.0–412.0) | 114 | comp 13.8 |
| Rust WASM SIMD, video đầu | 5 | 132.1 (101.8–133.0) | 1.0x (1.0–1.2) | 228.1 (174.2–229.3) | 480.0 (472.0–482.0) | 114 | body 91.5, comp 40.5 |
| Rust WASM SIMD, thay clip | 5 | 40.5 (32.4–41.1) | 3.2x (3.1–3.9) | 45.5 (36.2–45.9) | 455.0 (453.0–456.0) | 114 | comp 40.5 |
| Three.js qua Remotion, video đầu | 5 | 140.3 (136.6–142.0) | 0.9x (0.9–0.9) | 263.5 (258.1–267.1) | 1441.0 (1427.0–1448.0) | 0 | render 140.2 |

### GS2

| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |
|---|---|---|---|---|---|---|---|
| Three.js + SwiftShader, video đầu | 5 | 41.6 (39.1–42.9) | 1 | 75.1 (70.7–76.2) | 799.0 (789.0–805.0) | 9 | render 41.6 |
| Three.js có lưu thân máy, video đầu | 5 | 36.3 (34.2–36.8) | 1.1x (1.1–1.2) | 68.9 (65.3–69.9) | 1225.0 (1224.0–1228.0) | 34 | body 32.6, comp 3.6 |
| Rust native ARM64, video đầu | 5 | 30.2 (25.4–31.0) | 1.4x (1.3–1.5) | 51.7 (44.5–52.3) | 315.0 (311.0–318.0) | 34 | body 26.3, comp 3.8 |
| Rust native ARM64, thay clip | 5 | 3.8 (3.2–3.8) | 11.2x (11.0–12.3) | 6.6 (5.5–6.8) | 314.0 (310.0–326.0) | 34 | comp 3.7 |
| Rust WASM SIMD, video đầu | 5 | 40.0 (30.9–40.2) | 1.1x (1.0–1.3) | 75.4 (58.0–76.0) | 365.0 (362.0–366.0) | 34 | body 33.0, comp 7.0 |
| Rust WASM SIMD, thay clip | 5 | 7.2 (5.6–7.3) | 5.9x (5.8–7.1) | 9.8 (7.6–10.0) | 367.0 (363.0–370.0) | 34 | comp 7.1 |

### GS3

| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |
|---|---|---|---|---|---|---|---|
| Three.js + SwiftShader, video đầu | 5 | 143.2 (139.9–144.5) | 1 | 273.4 (267.4–276.2) | 1020.0 (1003.0–1032.0) | 9 | render 143.1 |
| Three.js có lưu thân máy, video đầu | 5 | 140.2 (137.5–141.8) | 1.0x (1.0–1.0) | 270.2 (265.9–273.4) | 2381.0 (2376.0–2386.0) | 77 | body 128.5, comp 11.6 |
| Rust native ARM64, video đầu | 5 | 91.5 (80.7–93.7) | 1.6x (1.5–1.7) | 162.8 (145.3–165.7) | 406.0 (403.0–409.0) | 109 | body 79.7, comp 11.8 |
| Rust native ARM64, thay clip | 5 | 11.8 (10.9–11.9) | 12.1x (12.0–12.9) | 21.2 (19.2–21.4) | 406.0 (403.0–407.0) | 109 | comp 11.8 |
| Rust WASM SIMD, video đầu | 5 | 142.3 (109.8–142.8) | 1.0x (1.0–1.3) | 257.7 (197.3–258.8) | 480.0 (472.0–486.0) | 109 | body 110.0, comp 32.3 |
| Rust WASM SIMD, thay clip | 5 | 32.4 (26.5–32.7) | 4.4x (4.4–5.3) | 38.5 (31.6–39.0) | 454.0 (452.0–454.0) | 109 | comp 32.3 |

Không có lượt lỗi.
Trình vẽ: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) · MSAA 4x
