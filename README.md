# Vietnam Culture — bilingual knowledge library

A static, dependency-free website about Vietnamese culture, built from the six books in the parent folder (`E:/Văn Hóa`). Content is presented in Vietnamese and English with a language switcher.

## Run locally

```bash
cd "E:/Văn Hóa/vietnam-culture-site"
python -m http.server 8080
```

Then open <http://localhost:8080>.

You can also open `index.html` directly in a browser; the site uses relative paths and no build step.

## Structure

```
index.html          Home — themes and featured books
books.html          The six source books with bibliographic notes
about.html          About the project and how sources were used
topics/*.html       One page per cultural theme
assets/css/        Styles
assets/js/main.js   Language switcher, mobile nav, search filter
sources/           Source notes and reading log
```

## Content principles

- Each topic page summarises ideas from the books in the author's voice, with short attributed excerpts rather than long reproduction.
- Vietnamese and English versions sit side by side in the markup and are toggled with `data-lang`.
- The original PDFs remain in the parent folder and are deliberately not copied into this repo.

## Books used

1. *Văn hóa Bách Việt, Lĩnh Nam và mối quan hệ với văn hóa Việt Nam truyền thống*
2. *Các nền văn hóa cổ ở Việt Nam*
3. *Cơ sở văn hóa Việt Nam* — Trần Ngọc Thêm
4. *Hà Nội nghìn xưa* — Trần Quốc Vượng, Vũ Tuấn Sán
5. *Mười tôn giáo lớn trên thế giới* — Hoàng Tâm Xuyên
6. *Phong tục thờ cúng của người Việt* — Song Mai, Quỳnh Trang (tuyển chọn)
