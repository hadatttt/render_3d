# render_3d

Thử nghiệm dựng video mockup điện thoại 3D thuần CPU bằng Rust (native ARM64 và WebAssembly SIMD), so với Three.js chạy trên Chromium bằng SwiftShader.

- **Bước 1 (body):** dựng thân máy, phản chiếu kính, rồi nén vào bộ đệm.
- **Bước 2 (comp):** chiếu clip lên vùng màn hình và gửi khung hình sang FFmpeg. Khi thay clip chỉ chạy lại bước này.

## Bài đo

Các bên dùng chung mô hình, camera, ánh sáng, nền, clip và cấu hình H.264 (veryfast, CRF 18). Thời gian tính từ lúc khởi động đến khi có MP4. CPU và RAM (PSS) tính cho cả cây tiến trình.

| Cảnh | Khung hình |
|---|---|
| GS-1 | 1080×1920, 5 giây, vỏ gốc, xoay rồi nghiêng nhẹ |
| GS-2 | 1080×1080, 6 giây, vỏ gốc, xoay 360° |
| GS-2c | Như GS-2, vỏ Clay |
| GS-3 | 1920×1080, 8 giây, vỏ gốc, góc rộng, zoom cận, giữ yên |

Chạy trên GitHub: tab Actions → bench → Run workflow. Máy ARM64 bị giới hạn còn 2 nhân và 8 GB RAM để gần với sandbox.

Chạy trong sandbox: tải `mockup-bench-arm64` từ một lượt chạy, giải nén rồi:

```bash
CHROME=/đường/dẫn/chrome-headless-shell node bench/bench.mjs --pairs 5
node bench/report.mjs results
```

Thêm `--frames 12 --pairs 1` để thử nhanh. Bài đo ghi từng lượt, dừng giữa chừng thì chạy lại đúng lệnh cũ để làm tiếp.

Kết quả đã đo: [ket-qua](ket-qua/README.md).

## Khác biệt cần biết

- Lõi Rust có tính thêm bóng khuất (GTAO), Three.js thì không.
- Three.js khử răng cưa bằng MSAA 4x; lõi Rust dùng FXAA cho thân máy và tính độ phủ cho mép màn hình.

Mô hình điện thoại: "iPhone 15 Pro Max" của Polyman_3D, giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), đã chỉnh bằng `tools/prepare_phone.py` (đổi tỷ lệ, bỏ bớt bộ UV phụ, thêm bản vỏ Clay). Đây không phải tài sản chính thức của Apple.

Lõi dựng thân máy dựa trên [jolteon](https://github.com/ffmad/jolteon) (MIT), xem `vendor/jolteon`.
