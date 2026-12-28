# Unlimited Resume — 10 Free Editable Resume Designs

A simple, user-friendly, completely free website with ten professional resume designs — with and without a photo. No accounts, no libraries, no paywalls, and it works offline.

## Ten designs

- **Without photo (6):** Modern, Classic, Minimal, Sidebar (two-column), Executive, Creative
- **With photo (4):** Modern Photo, Classic Photo, Sidebar Photo, Executive Photo

Type your details once, upload a photo if you like, switch designs anytime, and export in the chosen style.

## What's included

- `index.html` — the website (design gallery, photo upload, editor, live preview, blank downloads, FAQ)
- `styles.css` — responsive site styling and print/PDF chrome
- `app.js` — ten theme styles, photo cropping/embedding, live editing, browser auto-save, and instant Word (.docx), HTML, and text exports
- `assets/templates/*.docx` — blank Word files for all ten designs, with a replaceable photo placeholder in the photo designs
- `assets/Unlimited-Resume-Template.docx` / `.html` / `.txt` — canonical blank templates
- `scripts/generate_blank_docx.py` — regenerates all blank Word templates with no third-party packages

## How to use

1. Open `index.html` in any browser (double-click it — no server required).
2. Pick one of the **10 designs** in the gallery, or choose a design in the editor dropdown.
3. Fill in your details on the left, upload a photo (for photo designs), or click **Load example**.
4. Download **Word (.docx)**, **Print / Save as PDF**, **.html**, or **.txt** on the right in your chosen design.
5. Prefer offline editing? Each design card links to its own blank `.docx` file.

## Publishing online

Upload the whole folder (including `assets/`) to any free static host such as GitHub Pages, Netlify, or Cloudflare Pages. There is no build step and no backend.

## Notes

- Everything runs in the browser; form entries are saved only in that browser's local storage.
- To regenerate the blank Word file after editing `scripts/generate_blank_docx.py`, run `python scripts/generate_blank_docx.py`.
