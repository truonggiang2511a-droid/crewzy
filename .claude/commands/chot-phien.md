---
description: Mẹo 2 · Chốt phiên khi chat đã dài — ghi tóm tắt vào docs, đưa prompt mở chat mới.
---
Phiên này đã dài. Làm theo thứ tự:

1. Ghi 1–3 dòng vào cuối docs/nhat-ky.md: Giang yêu cầu gì, đã làm gì, cái gì CHƯA thử thật, đang dở ở đâu (nhánh nào, file nào).
2. Nếu có điều mới học được (lỗi hay gặp, lệnh đúng, quyết định của Giang) → thêm ngắn vào CLAUDE.md đúng mục. Giữ CLAUDE.md gọn.
3. `git status` → commit phần đã xong lên nhánh hiện tại (KHÔNG push main).
4. Trả lời Giang ngắn (Giang dùng điện thoại) kèm 1 khối code để chép sang chat mới:

```
Repo: <owner/repo> · nhánh <tên nhánh>
Đọc CLAUDE.md (mục …) và docs/nhat-ky.md (dòng cuối).
Link thật: <url> · File chính: <…>
Việc lần này: <việc còn dở / việc tiếp theo>
Cách làm: nhánh mới → test → ảnh duyệt → "đưa lên" mới gộp main. Trả lời ngắn.
```

Rồi nhắc: gõ /clear hoặc mở chat mới, dán khối trên.
