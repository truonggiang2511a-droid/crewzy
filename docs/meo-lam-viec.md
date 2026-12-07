# claude-kit — Bộ làm dự án của Giang (bản 08/12/2026)

## Cài (1 lần cho cả laptop)
1. Cần có: **Node.js** (nodejs.org, bản LTS) và **Git for Windows** (git-scm.com). Claude Code đã cài.
2. Giải nén zip → bấm đúp **CAI-DAT.bat**. Xong là mọi dự án trên máy đều có sẵn bộ này.
3. Có bản mới → giải nén đè → bấm đúp CAI-DAT.bat lại. Gỡ: **GO-CAI-DAT.bat**.
(Mac/Linux: `node cai-dat.mjs`)

## Quy trình 1 dự án
```
/du-an-moi <ten-thu-muc> <ý tưởng>   → dựng thư mục chuẩn + CLAUDE.md, PLAN.md (NHÁP), PROGRESS.md + soạn PLAN
Giang đọc tóm tắt → nói "chốt"        → PLAN: ĐÃ CHỐT (chưa chốt thì hook chặn viết code)
/giao-viec T1                         → AI chính viết code, subagent tra tài liệu/viết test/soát/chấm → báo cáo
/giao-viec T2 … Tn                    → lần lượt theo PLAN, PROGRESS.md tự cập nhật
"đưa lên"  →  /dua-len                → gác cổng → gộp main → Cloudflare tự deploy → kiểm bản thật
Chat mới: "Đọc CLAUDE.md, PLAN.md, PROGRESS.md rồi làm Việc tiếp theo"
```

## 3 file của mỗi dự án
| File | Vai trò | Ai sửa |
|---|---|---|
| CLAUDE.md | Luật: cách làm việc, cấu trúc, lệnh chạy (ngắn, < 200 dòng) | Ít khi |
| PLAN.md | Bản thiết kế: mục tiêu, tính năng Làm ngay / Để sau / Không làm, A–Z (Claude làm / Giang làm), tiền | AI soạn, Giang chốt |
| PROGRESS.md | Sổ tiến độ: đang làm, việc tiếp theo, đã xong, chưa thử thật | AI tự ghi |

## Thư mục chuẩn
```
D:\Giang-Workspace\
├── _chung\   claude-kit, mẫu, skill
├── apps\     mỗi app 1 thư mục:  CLAUDE.md · PLAN.md · PROGRESS.md · docs\ · src\(worker.js, routes\, lib\) · public\ · migrations\ · scripts\(*test.mjs) · wrangler.jsonc · package.json
├── ea\       các EA MQL5
└── video\    dự án video
```

## 9 lệnh
| Lệnh | Làm gì |
|---|---|
| /du-an-moi | Mở dự án mới đúng chuẩn + soạn PLAN cho Giang chốt |
| /giao-viec | AI chính làm trưởng nhóm: viết code, giao đội, gom, kiểm, ghi PROGRESS, báo cáo |
| /ke-hoach | Lên kế hoạch 1 việc, chưa sửa file |
| /kiem-giao-dien | Playwright mở app, chụp 390px + 1440px, tự sửa ≤3 vòng |
| /sua-loi | Viết test tái hiện lỗi (đỏ) → sửa (xanh) |
| /bat-dan | Bọc tính năng mới bằng cờ, bật 5% → 100%, tắt khẩn không cần deploy |
| /song-song | Nhiều Claude song song, mỗi việc 1 thư mục/nhánh |
| /chot-phien | Chat dài: ghi PROGRESS + đưa câu mở chat mới |
| /dua-len | CHỈ khi Giang nói "đưa lên": test → gác cổng → gộp main → kiểm bản thật |

## Giao diện giống mẫu
Bỏ ảnh app/web mẫu vào `thiet-ke/` (hoặc gửi ảnh trong chat), mỗi ảnh ghi 1 dòng trong `thiet-ke/ghi-chu.md`:
`tên ảnh | màn của app mình | lấy gì (cụ thể) | mức giống Y/G/C | không lấy gì`
Y = y hệt bố cục · G = giống tinh thần · C = chỉ chi tiết đã ghi. `thiet-ke` đo ảnh → vẽ bản mẫu → Giang duyệt → AI chính code → `soi-giao-dien` so lại.
Thư mục thiet-ke/ không lên web (chỉ public/ lên). Repo công khai: cân nhắc để repo Private vì ảnh mẫu của app khác.

## 8 subagent
| Tên | Việc | Sửa code? |
|---|---|---|
| thiet-ke | Đọc ảnh mẫu + ghi chú → vẽ bản HTML mẫu giống nhất trước khi code | Chỉ thư mục thiet-ke/ |
| tra-tai-lieu | Tra tài liệu API thật trước khi dùng (kèm link) | Không |
| do-chi-phi | Chi phí/khách/tháng, có lãi so với gói không | Không |
| viet-test | Viết test (chạy song song lúc AI chính code) | Chỉ file test |
| soat-code | Soát lỗi thật: phiên, credit, KV, cron trùng, lỗi im lặng | Không |
| soi-giao-dien | Chấm ảnh giao diện như khách khó tính | Không |
| gac-cong | Trước khi lên main: quảng cáo, Pixel, thanh toán, dữ liệu | Không |
| tho-code | Viết thêm phần code độc lập khi việc lớn (file riêng) | Chỉ file được giao |

## 4 hook (tự chạy, không cần nhớ)
- Chặn: push thẳng main, deploy tay, force push, xoá dữ liệu D1/KV/R2 thật, rm -rf, reset --hard · không cho đọc .dev.vars
- Chặn sửa src/ public/ migrations/ khi PLAN.md chưa ĐÃ CHỐT (dự án cũ không có PLAN.md: không chặn)
- Sửa .js/.json/.jsonc/.html → kiểm cú pháp ngay
- Trước khi AI báo xong: có code đổi → chạy npm test, đỏ thì phải sửa

## Cờ tính năng (FLAGS_JSON trên Cloudflare)
`{"ten":{"pct":0}}` chỉ admin · `{"ten":{"pct":5}}` 5% khách · `{"ten":{"pct":100}}` tất cả · `{"ten":{"tat":true}}` TẮT KHẨN

## Mẹo nhỏ
Esc = ngắt · Esc Esc = sửa lệnh trước · thêm "nghĩ kỹ" cho bài khó · /context xem ngữ cảnh đầy chưa · kéo thả ảnh lỗi vào thay vì tả.
