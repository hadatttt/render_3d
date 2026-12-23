# Kết quả đo ngày 23/12/2026 với iPhone 15 Pro Max

Lượt chạy: https://github.com/hadatttt/render_3d/actions/runs/51296343647 (5 cặp mỗi cảnh, 125 lượt, không lỗi). Mỗi cặp chạy trọn trên một máy, thứ tự đảo giữa các cặp. Số là trung vị, trong ngoặc là khoảng dao động.

![So sánh](so-sanh.jpg)

Mỗi cặp ảnh: bên trái Three.js, bên phải Rust. Hàng trên GS-1 và GS-2, hàng dưới GS-2c (Clay) và GS-3.

## Giới hạn

- Máy là runner ARM64 của GitHub (Neoverse N2 hoặc V3), giới hạn 2 nhân và 8 GB RAM, không phải sandbox thật. Nên dùng tỷ lệ, không dùng số giây.
- Mới đo một mẫu máy.
- Bước comp của bản WASM mới chạy một luồng.
- Kết quả với mô hình tự tạo trước đó nằm trong lịch sử git của thư mục này.

Máy: arm64, Neoverse-N2, 4 nhân, giới hạn: taskset -c 0,1; arm64, Neoverse-V3, 4 nhân, giới hạn: taskset -c 0,1

### GS1

| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |
|---|---|---|---|---|---|---|---|
| Three.js + SwiftShader, video đầu | 5 | 142.0 (135.7–143.4) | 1 | 272.7 (261.4–275.4) | 992.0 (984.0–995.0) | 13 | render 141.8 |
| Three.js có lưu thân máy, video đầu | 5 | 145.6 (138.6–147.0) | 1.0x (1.0–1.0) | 279.8 (268.2–282.1) | 1731.0 (1703.0–1735.0) | 79 | body 131.6, comp 14.0 |
| Rust native ARM64, video đầu | 5 | 65.0 (56.2–65.4) | 2.2x (2.2–2.4) | 116.6 (102.5–116.8) | 409.0 (407.0–413.0) | 105 | body 51.1, comp 13.9 |
| Rust native ARM64, thay clip | 5 | 13.9 (12.6–14.0) | 10.3x (10.2–10.8) | 25.3 (22.9–25.5) | 410.0 (406.0–410.0) | 105 | comp 13.8 |
| Rust WASM SIMD, video đầu | 5 | 110.2 (87.1–110.5) | 1.3x (1.3–1.6) | 183.2 (144.7–184.0) | 506.0 (494.0–515.0) | 105 | body 68.8, comp 41.4 |
| Rust WASM SIMD, thay clip | 5 | 41.3 (32.8–41.4) | 3.5x (3.4–4.1) | 46.2 (36.7–46.4) | 444.0 (443.0–456.0) | 105 | comp 41.3 |
| Three.js qua Remotion, video đầu | 5 | 154.2 (145.7–155.8) | 0.9x (0.9–0.9) | 290.7 (276.1–293.2) | 1531.0 (1520.0–1541.0) | 0 | render 154.1 |

### GS2

| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |
|---|---|---|---|---|---|---|---|
| Three.js + SwiftShader, video đầu | 5 | 70.7 (70.0–71.9) | 1 | 129.2 (128.0–130.8) | 853.0 (842.0–856.0) | 13 | render 70.6 |
| Three.js có lưu thân máy, video đầu | 5 | 65.0 (64.8–66.2) | 1.1x (1.1–1.1) | 121.9 (121.4–124.2) | 1277.0 (1276.0–1283.0) | 40 | body 61.2, comp 3.8 |
| Rust native ARM64, video đầu | 5 | 29.4 (29.2–29.9) | 2.4x (2.4–2.4) | 50.4 (49.9–51.4) | 317.0 (316.0–320.0) | 35 | body 25.5, comp 3.8 |
| Rust native ARM64, thay clip | 5 | 3.8 (3.7–3.9) | 18.6x (18.5–19.2) | 6.6 (6.5–6.7) | 319.0 (315.0–322.0) | 35 | comp 3.7 |
| Rust WASM SIMD, video đầu | 5 | 38.5 (38.3–38.7) | 1.8x (1.8–1.9) | 72.4 (71.9–72.6) | 382.0 (372.0–387.0) | 35 | body 31.5, comp 7.0 |
| Rust WASM SIMD, thay clip | 5 | 7.1 (7.0–7.3) | 9.9x (9.8–10.0) | 9.8 (9.7–9.9) | 369.0 (366.0–375.0) | 35 | comp 7.1 |

### GS2C

| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |
|---|---|---|---|---|---|---|---|
| Three.js + SwiftShader, video đầu | 5 | 66.4 (65.7–67.7) | 1 | 122.5 (120.9–124.8) | 808.0 (801.0–818.0) | 11 | render 66.3 |
| Three.js có lưu thân máy, video đầu | 5 | 61.0 (60.1–62.1) | 1.1x (1.1–1.1) | 116.1 (114.5–117.9) | 1187.0 (1183.0–1193.0) | 38 | body 57.2, comp 3.8 |
| Rust native ARM64, video đầu | 5 | 29.5 (29.0–30.0) | 2.2x (2.2–2.3) | 50.3 (49.8–51.0) | 320.0 (316.0–325.0) | 33 | body 25.5, comp 3.9 |
| Rust native ARM64, thay clip | 5 | 3.8 (3.7–4.0) | 17.6x (17.0–17.7) | 6.7 (6.6–7.0) | 318.0 (315.0–322.0) | 33 | comp 3.7 |
| Rust WASM SIMD, video đầu | 5 | 38.1 (38.0–38.3) | 1.7x (1.7–1.8) | 71.6 (71.3–72.0) | 367.0 (363.0–367.0) | 33 | body 31.0, comp 7.0 |
| Rust WASM SIMD, thay clip | 5 | 7.1 (7.0–7.2) | 9.4x (9.2–9.5) | 9.8 (9.6–10.0) | 369.0 (356.0–375.0) | 33 | comp 7.1 |

### GS3

| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |
|---|---|---|---|---|---|---|---|
| Three.js + SwiftShader, video đầu | 5 | 158.1 (149.8–158.6) | 1 | 300.1 (285.1–301.6) | 1026.0 (1024.0–1039.0) | 13 | render 158.0 |
| Three.js có lưu thân máy, video đầu | 5 | 155.9 (147.3–156.7) | 1.0x (1.0–1.0) | 299.4 (284.2–299.9) | 2376.0 (1780.0–2426.0) | 73 | body 144.0, comp 11.8 |
| Rust native ARM64, video đầu | 5 | 80.8 (68.7–81.4) | 2.0x (1.9–2.2) | 141.2 (123.0–142.1) | 407.0 (404.0–408.0) | 100 | body 68.5, comp 11.9 |
| Rust native ARM64, thay clip | 5 | 11.8 (10.8–12.0) | 13.4x (13.2–13.9) | 21.1 (19.2–21.4) | 408.0 (406.0–412.0) | 100 | comp 11.8 |
| Rust WASM SIMD, video đầu | 5 | 119.8 (95.1–120.2) | 1.3x (1.3–1.6) | 213.5 (168.4–213.9) | 504.0 (501.0–516.0) | 100 | body 87.9, comp 31.8 |
| Rust WASM SIMD, thay clip | 5 | 31.9 (26.2–32.2) | 5.0x (4.9–5.7) | 38.2 (31.1–38.4) | 443.0 (442.0–456.0) | 100 | comp 31.8 |

Không có lượt lỗi.
Trình vẽ: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) · MSAA 4x
