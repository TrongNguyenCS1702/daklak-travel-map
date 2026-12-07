# Cách giao cho Claude Code

1. Giải nén thư mục này, mở terminal ngay trong thư mục đó.
2. `git init && git add -A && git commit -m "docs: spec, plan, research"`
3. Chạy `claude`, rồi dán nguyên đoạn dưới đây làm tin nhắn đầu tiên:

---

Đọc CLAUDE.md, rồi đọc bản thiết kế và kế hoạch trong docs/superpowers. Thực hiện kế hoạch docs/superpowers/plans/2026-12-07-daklak-travel-map.md từ Task 1 tới Task 11, đúng thứ tự, mỗi task test trước rồi mới code, xong task nào commit task đó. Nếu có skill superpowers:subagent-driven-development thì dùng nó; không có thì tự làm tuần tự.

Ở Task 2 (dữ liệu địa điểm), dùng web search để xác minh từng điểm. Điểm nào không chắc thì ghi vào docs/research/owner-review.md rồi làm tiếp, không dừng lại hỏi.

Sau mỗi 3 task, tóm tắt ngắn cho mình đã xong gì và có vấn đề gì không.

---

Gợi ý: bật chế độ tự động chấp nhận chỉnh sửa (Shift+Tab) để Claude Code chạy liền mạch hơn. Khi tới bước deploy (Task 10), nó sẽ cần bạn đăng nhập GitHub hoặc Vercel một lần.
