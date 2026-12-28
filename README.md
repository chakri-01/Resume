# ResumeHealth — 20 Free Editable Resume Designs for Freshers & Experienced Professionals

**Created & owned by B.chakraphanidhar** — [chakraphanidharbellani@gmail.com](mailto:chakraphanidharbellani@gmail.com).

ResumeHealth is a free, friendly, no-sign-up resume builder with **20 resume designs** — **10 built for freshers** and **10 built for experienced professionals** — with and without a photo. No accounts, no frameworks, no build step, and it works offline.

## Two tracks, twenty designs

- **For freshers (10):** Fresher Clean, Fresher Classic, Fresher Minimal, Fresher Sidebar, Fresher Tech, Fresher Hackathon, Fresher Creative, plus three photo designs — Fresher Photo, Fresher Photo Sidebar, Fresher Photo Executive.
- **For experienced professionals (10):** Modern, Classic, Minimal, Sidebar, Executive, Creative, plus four photo designs — Modern Photo, Classic Photo, Sidebar Photo, Executive Photo.

The form and the resume adapt to the track you pick:

- **Fresher mode** leads with **Internships**, **Hackathons & Achievements**, and **Projects** — placed right after the summary, styled with extra visual weight (highlighted bands and accent bars), and weighted more heavily in the live **Resume health** score. Education, skills and certifications follow or move into the sidebar on sidebar layouts. Work Experience is hidden because you don't need it yet.
- **Experienced mode** leads with **Work Experience**, followed by education, skills and certifications.

## Highlights

- Animated opening splash screen with the ResumeHealth brand, "Build my resume" / "Explore 20 designs" actions, a skip button, Escape support and auto-dismiss.
- Live preview, live **Resume health** meter (mode-aware weighted completeness score), and scroll-reveal animations with reduced-motion support.
- Photo upload with automatic square crop for the "With photo" designs.
- Auto-save to browser local storage, with migration from older saved drafts.
- One-click exports: **Word (.docx)**, **Print / Save as PDF**, **HTML**, and **TXT** — each carrying the chosen design and the fresher weighting into the exported file.
- **About the owner:** an "About" button in the header (and the footer) opens a short panel about B.chakraphanidhar with a direct email link to **chakraphanidharbellani@gmail.com** and a shortcut to send feedback.
- **Feedback before every download:** when you click any download button (Word, PDF, HTML or TXT), a short dialog asks for a star rating and a line of feedback. The file is produced only after the feedback is submitted — closing or cancelling the dialog cancels the download. You can also send feedback any time from the About panel or the footer without downloading anything.
- Realistic example data for both tracks (fresher: Aarav Mehta; experienced: Alex Morgan) so you can see a finished resume instantly.

## What's included

- `index.html` — the website: opening splash, hero, design gallery, adaptive editor, live preview and health meter, templates, FAQ, footer
- `styles.css` — responsive site styling, splash and animation styles, print rules
- `app.js` — all 20 theme definitions, state and local auto-save, live preview, health scoring, exports (DOCX / HTML / TXT), photo cropping, splash and scroll-reveal logic, About / feedback dialogs and feedback delivery
- `assets/fonts/` — self-hosted variable fonts (Inter for body text, Newsreader for headings) so the site renders the same offline
- `assets/templates/*.docx` — blank editable Word templates for all 20 designs (photo designs include a replaceable placeholder photo)
- `assets/Unlimited-Resume-Template.docx` / `.html` / `.txt` — the canonical blank templates linked from the Templates section (the filename is kept for backwards compatibility)
- `scripts/generate_blank_docx.py` — regenerates every blank Word template with the Python standard library only

## How to use

1. Open `index.html` in any browser (double-click it — no server required), or serve the folder locally (for example `python -m http.server 5500` and visit `http://localhost:5500`).
2. Pick one of the **20 designs** in the gallery or the **Design** dropdown in the editor. Selecting a fresher design switches the form to fresher fields; selecting an experienced design brings back Work Experience.
3. Fill in your details on the left, upload a photo if you chose a photo design, or click **Load fresher example** / **Load experienced example**.
4. Watch the live preview and **Resume health** score update as you type. When your resume is ready, download **Word (.docx)**, **Print / Save as PDF**, **.html**, or **.txt** — a quick feedback dialog (star rating + a short note) appears first and is required before the download completes.
5. Prefer offline editing? Every design card links to its own blank `.docx` file.

## Owner & feedback

- **Owner:** B.chakraphanidhar — **chakraphanidharbellani@gmail.com**. The header About button, the footer "About" / email links, the FAQ and the page metadata all point to this address.
- **How feedback is stored:** every submitted note is saved first in the browser (`localStorage` key `resumehealth-feedback-v1`) with its rating, message, optional name, the file format it was given for, the page URL, a timestamp and a `sent` flag.
- **How feedback is delivered:** the site posts it as JSON to [FormSubmit](https://formsubmit.co) at `https://formsubmit.co/ajax/chakraphanidharbellani@gmail.com`, which forwards it to the owner's inbox. The request is fire-and-forget — the download never waits for the network.
- **One-time activation:** FormSubmit requires the owner to click the activation link emailed on the first submission before messages are delivered. Until then (or if the visitor is offline) the entry stays in `resumehealth-feedback-v1` with `sent: false`, and the site retries every unsent entry on the next visit and whenever the browser comes back online.
- **Privacy:** feedback is the only thing this site sends anywhere; resumes, photos and drafts never leave the browser.

## Publishing online

Upload the whole folder (including `assets/`) to any free static host such as GitHub Pages, Netlify, or Cloudflare Pages. There is no build step and no backend.

## Notes

- Everything runs in the browser; form entries and photos are saved only in that browser's local storage (`resumehealth-v1`). The only outbound request the site makes is the feedback POST described above (plus the optional photo/email links when you click them).
- To regenerate the blank Word templates after editing `scripts/generate_blank_docx.py`, run `python scripts/generate_blank_docx.py` from the project root.
- To change the owner email, update `OWNER_EMAIL` in `app.js` (and the matching `mailto:` links and meta `owner` tag in `index.html`).

---

Designed & owned by **B.chakraphanidhar**.
