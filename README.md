# Vietnam Culture — bilingual knowledge library

A static, dependency-free website about Vietnamese culture, built from twenty-seven titles: six in `E:/Văn Hóa`, two in `E:/Văn học`, three histories in `E:/Ebooks/Vietnam/Lich su/Sach`, one 42-volume anthology, five titles introduced in the press, and eleven from the Tiếu Lùn shelves. Content is presented in Vietnamese and English with a language switcher.

## Run locally

```bash
cd "E:/Văn Hóa/vietnam-culture-site"
python -m http.server 8080
```

Then open <http://localhost:8080>.

You can also open `index.html` directly in a browser; the site uses relative paths and no build step.

## Structure

```
index.html          Home — 12 gateways, featured books and a 9-video source-checked shelf (#video)
history.html        Lịch Sử section — three history sources
library.html        Curated research index with links to relevant books, plus the folded Bộ Sách downloadable collections (anchor #bo-sach)
music.html          Music library — 94-part song survey, albums, 78 rpm sides, Trang Mỹ Dung discography, 44 composer records, Thúy Nga Paris TNCD catalogue, voices of the north, 19 audiophile streams, 11 official YouTube and 30 SoundCloud picks, plus section 10: 10 performances from the television wave (Rap Việt, Anh Trai Say Hi, Anh Trai Vượt Ngàn Chông Gai, Ca Sĩ Mặt Nạ, Giọng Ải Giọng Ai)
audiophile.html     Audiophile-only category — 19 self-hosted playlist tracks, 20 FLAC/Lossless SoundCloud picks, 3 official lossless YouTube channels, 1,887-disc lossless index, and an archive.org-served shelf of FLAC/WAV releases with covers and players
audiobooks.html     Audiobooks — 28 complete readings: Daoist and Buddhist works (archive.org) plus literature, history and folk tales (dilib.vn)
collections.html    Redirect only — the three collections now live in library.html#bo-sach
books.html          The twenty-seven source titles, grouped by subject; each PDF title opens the site reader
reader.html         The PDF reader — continuous scroll, one or two pages, zoom, keyboard; one book per load (?book=<slug>&page=<n>)
about.html          About the project and how sources were used
topics/*.html       One page per cultural theme
assets/css/        Styles
assets/js/main.js   Language switcher, mobile nav, search filter
assets/js/books-manifest.js Book manifest for reader.html: 21 titles, page counts, sizes, pdfs/ paths
assets/vendor/pdfjs/       Vendored pdf.js 3.11.174 (pdf.min.js + pdf.worker.min.js)
pdfs/              21 book PDFs served from this repo (~309 MB) — the reader's source files
assets/js/library-data.js  Book-list data for library.html (edit to update)
assets/js/library.js       Renders book cards from library-data.js
sources/           Source notes and reading log
```

## Content principles

- Each topic page summarises ideas from the books in the author's voice, with short attributed excerpts rather than long reproduction.
- The Library page is original research prose only: it does not reproduce book text. Its six sections cover culture, literature/literacy, music, poetry, customs and pre-modern history. Book lists hold titles, authors, the source library and external reading links; politics, modern warfare, dissident memoirs and other sensitive topics are excluded.
- The library draws on four open collections: Tiếu Lùn (tieulun.hd.free.fr), Dân Tộc King (dantocking.com), Việt Nam Thư Quán (vietnamthuquan.eu) and dilib.vn (antiquarian scans with downloadable PDF/EPUB). Each card names its source.
- Book PDFs are different: all 21 downloadable titles sit in `pdfs/` inside this repo, because the reader (`reader.html`, pdf.js) needs same-origin or CORS-enabled files with range support, which GitHub Pages provides and release assets do not. Keep each file under 100 MB. The 945-page Thanh Lãng scan is read from a 75 MB compressed copy while its 267 MB original stays on Release `tieulun-pdfs` as the download target. Every title also has a release fallback recorded in `assets/js/books-manifest.js`.
- The Music and Audiobooks pages link to audio hosted on archive.org, Dân Tộc King and dilib.vn, plus embedded YouTube and SoundCloud players for official-channel recordings. No audio is stored in this repo. Album and archive.org audiobook cards use archive.org's embedded player; the dilib.vn readings stream through the browser's native audio player; track lists link to the files directly. The 19 audiophile discs are an exception: their MP3s live in GitHub Release `audiophile-mp3s` so the custom playlist player on `audiophile.html` (and the native players on `music.html`) work reliably. The archive.org shelf on `audiophile.html` streams FLAC/WAV rips uploaded from the user's collection; `assets/js/archive-audiophile-data.js` lists only items whose files are already live there, and the section between `ARCHIVE_SECTION_START/END` can be rebuilt as more uploads land.
- Audiobooks were split out of the Music section into their own page.
- Vietnamese and English versions sit side by side in the markup and are toggled with `data-lang`.
- The original PDFs remain in their source folders and are deliberately not copied into this repo.
- Large PDFs and archive files are distributed through GitHub Releases, not committed to Git. The Bộ Sách shelves in `library.html` use those asset URLs; read-online links use Google Docs Viewer for PDFs. `collections.html` is only a redirect for old links.

## Books used

1. *Văn hóa Bách Việt, Lĩnh Nam và mối quan hệ với văn hóa Việt Nam truyền thống*
2. *Các nền văn hóa cổ ở Việt Nam*
3. *Cơ sở văn hóa Việt Nam* — Trần Ngọc Thêm
4. *Hà Nội nghìn xưa* — Trần Quốc Vượng, Vũ Tuấn Sán
5. *Mười tôn giáo lớn trên thế giới* — Hoàng Tâm Xuyên
6. *Phong tục thờ cúng của người Việt* — Song Mai, Quỳnh Trang (tuyển chọn)
7. *An Nam Chí Lược* — Lê Tắc (1335)
8. *Đại Việt Sử Ký Toàn Thư* — Lê Văn Hưu, Phan Phu Tiên, Ngô Sĩ Liên và các sử giả (1697)
9. *Việt Nam Sử Lược* — Trần Trọng Kim

## Tục ngữ · Ca dao · Dân ca data

Section page: `topics/tuc-ngu-ca-dao.html`; database: `topics/tuc-ngu-ca-dao-data.json`
(72 entries: 42 tục ngữ/ca dao + 30 dân ca ba miền). Each entry:
`id, type (tuc_ngu|ca_dao|dan_ca), region (Bắc|Trung|Nam|toàn quốc), sub_region,
melody, themes[], title, lyrics/content_text, content_en, artist, youtube_id,
audio_embed{platform,youtube_id,credit}|null, source_book`.
Sources: Vũ Ngọc Phan (NXB Văn Học, 1956) and *Dân ca Việt Nam: Những làn điệu
dân ca phổ biến* (NXB Âm nhạc, 2006, archive.org). Audio is embedded YouTube
only (youtube-nocookie), credited per recording; nothing self-hosted.

Contribute: add an entry to the JSON, then validate before pushing:
`python3 scripts/validate-tuc-ngu-ca-dao.py --check-youtube topics/tuc-ngu-ca-dao-data.json`
CI (`.github/workflows/validate-tuc-ngu-ca-dao.yml`) runs the same strict
validation on push/PR touching the data. It is validation-only — deployment
stays on the existing GitHub Pages branch deploy; do not switch Pages to Actions.
