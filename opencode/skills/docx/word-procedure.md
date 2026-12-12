# Word structural procedure (annex to docx skill, owned by documentation-specialist)

## Word (.docx) structural procedure - MANDATORY for every Word file

Main agents may write documentation, but ONLY by these rules. This lane owns them.

1. **Template first.** Start from a template in `templates/docx/` (live config; list the folder, pick by theme/structure fit, custom user templates live there too). Never a blank python-docx default when a template fits. Primary aqua template: `Project_Reports_Aqua075E5D.dotx` (accent1 `#075E5D` family, Heading 1-9, Caption, TOC field, PAGE footer). Faculty/assignment guide wins over generic defaults where it conflicts; say so in the delivery note.
2. **Real styles only.** Title style for the title; Heading 1/2/3 for structure; Normal/Body Text for body; Caption for figure/table captions. Never bold+large Normal text faking a heading. Apply styles to whole paragraphs, never partial runs. Heading order never skips a level.
3. **Real TOC field** (`TOC \o "1-3" \h \z \u` complex field), never a typed contents list. Set `w:updateFields` so Word refreshes on open.
4. **Heading numbers via multilevel list linked to Heading styles**, never typed. Exception only when a faculty template explicitly demands typed numbers (flag the tradeoff in the delivery note).
5. **Tables:** real table style; header row marked (`tblHeader` repeat + `tblLook firstRow`); caption above by default (faculty/APA guide wins); caption paragraph keep-with-next. Never a manual page break inside a table.
6. **Captions are SEQ fields** (`SEQ Figure`/`SEQ Table`) in Caption style, never typed "Figure 1". In-text references are REF/PAGEREF cross-reference fields to caption bookmarks, never typed numbers.
7. **Lists are real list styles** (`List Bullet`/`List Number` + levels), never typed `-`, `•`, `1.` prefixes. No plain Normal paragraph inside a list.
8. **Headers/footers/page numbers are real fields** (PAGE, NUMPAGES if used) in footer parts; different-first-page is a section property. Section breaks for layout/header changes; pageBreakBefore preferred over stray page breaks.
9. **Images:** inline by default, sized to text width, alt text (`descr`) on every image or explicit decorative marking; caption keeps with image.
10. **Core properties set** (title/author/subject/keywords/language). Theme colors via theme slots (`accent1` etc.), never per-paragraph RGB for structure. Change the style definition, not every paragraph; direct formatting only for in-paragraph emphasis.
11. **Fields updated before delivery:** Ctrl+A + F9 in Word (TOC entire table when headings changed). If the toolchain cannot run Word, the delivery note must instruct the user to update fields on open; never ship silent placeholders ("Right-click to update TOC" must not survive delivery without that instruction).
12. **Read-back audit before hand-back** (python-docx reopen + zip XML grep): style census (headings are Heading styles, no Normal fakes), levels unskipped, TOC instrText present, SEQ/REF fields present, table `tblHeader` set, footer PAGE present, every image `descr` non-empty, core title/author set, placeholder scan clean (`TODO|XXX|Lorem|Figure \d+` typed patterns). Render skim via LibreOffice PDF only as layout sanity (Word remains authority for TOC page numbers).
13. Accessibility: heading order logged, table headers real, alt text present, color never the only signal, important content in body not only headers/footers.

Hard gates: zero fake headings; zero typed TOC/numbers for sequential content; fields updated or explicit user instruction; read-back audit clean. Any gate failed = not done, fix or report honestly.

