/* Unlimited Resume — 10 free designs (with & without photo), local-only editor and exports */
(function () {
  'use strict';

  const STORAGE_KEY = 'unlimited-resume-v3';
  const TEXT_FIELDS = ['fullName', 'jobTitle', 'email', 'phone', 'location', 'website', 'summary', 'skills', 'extras'];

  const BASE_THEMES = {
    modern: {
      name: 'Modern', font: 'Calibri', accent: '#2563EB', heading: '#2563EB',
      nameColor: '#162033', titleColor: '#2563EB', muted: '#546276', body: '#243044',
      rule: '#D6E1F0', divider: '#2563EB', align: 'left',
      nameSize: 44, titleSize: 24, headingSize: 22, layout: 'standard'
    },
    classic: {
      name: 'Classic', font: 'Georgia', accent: '#1F2937', heading: '#1F2937',
      nameColor: '#111827', titleColor: '#374151', muted: '#4B5563', body: '#1F2937',
      rule: '#374151', divider: '#1F2937', align: 'center',
      nameSize: 48, titleSize: 22, headingSize: 22, layout: 'standard'
    },
    minimal: {
      name: 'Minimal', font: 'Calibri', accent: '#334155', heading: '#475569',
      nameColor: '#0F172A', titleColor: '#64748B', muted: '#64748B', body: '#334155',
      rule: '#E2E8F0', divider: '#CBD5E1', align: 'left',
      nameSize: 42, titleSize: 20, headingSize: 18, layout: 'standard'
    },
    sidebar: {
      name: 'Sidebar', font: 'Calibri', accent: '#1E40AF', heading: '#1E40AF',
      nameColor: '#162033', titleColor: '#1E40AF', muted: '#475569', body: '#243044',
      rule: '#CBD5E1', divider: '#1E40AF', align: 'left',
      nameSize: 40, titleSize: 22, headingSize: 20, layout: 'sidebar'
    },
    executive: {
      name: 'Executive', font: 'Georgia', accent: '#B48A3E', heading: '#8A6526',
      nameColor: '#FFFFFF', titleColor: '#E5C992', muted: '#D7E0EC', body: '#243044',
      rule: '#E3D3B3', divider: '#B48A3E', align: 'left', band: '#16233A',
      nameSize: 46, titleSize: 22, headingSize: 22, layout: 'standard'
    },
    creative: {
      name: 'Creative', font: 'Calibri', accent: '#0F766E', heading: '#0F766E',
      nameColor: '#134E4A', titleColor: '#EA580C', muted: '#546276', body: '#243044',
      rule: '#FED7AA', divider: '#F97316', align: 'left', accentBar: true,
      nameSize: 44, titleSize: 24, headingSize: 22, layout: 'standard'
    }
  };

  const THEMES = Object.assign({}, BASE_THEMES, {
    'modern-photo': Object.assign({}, BASE_THEMES.modern, { name: 'Modern Photo', tag: 'With photo', photoPos: 'header' }),
    'classic-photo': Object.assign({}, BASE_THEMES.classic, { name: 'Classic Photo', tag: 'With photo', photoPos: 'header' }),
    'sidebar-photo': Object.assign({}, BASE_THEMES.sidebar, { name: 'Sidebar Photo', tag: 'With photo', photoPos: 'sidebar' }),
    'executive-photo': Object.assign({}, BASE_THEMES.executive, { name: 'Executive Photo', tag: 'With photo', photoPos: 'header' })
  });

  function themeClasses(key) {
    const theme = THEMES[key] || THEMES.modern;
    const base = key.replace(/-photo$/, '');
    return 'resume-sheet theme-' + base + (theme.photoPos ? ' theme-photo theme-photo-' + theme.photoPos : '');
  }

  /* All resume-sheet styling lives here so preview, print and downloaded HTML match. */
  const RESUME_CSS = `
.resume-sheet {
  --rs-font: Calibri, "Segoe UI", Arial, sans-serif;
  --rs-accent: #2563EB; --rs-heading: #2563EB; --rs-name: #162033;
  --rs-title: #2563EB; --rs-muted: #546276; --rs-body: #243044;
  --rs-rule: #D6E1F0; --rs-divider: #2563EB; --rs-align: left;
  --rs-track: .09em;
  background: #fff; border: 1px solid #e6eaf1;
  box-shadow: 0 4px 18px rgba(22, 32, 51, 0.07);
  padding: 40px 44px; min-height: 660px;
  color: var(--rs-body); font-family: var(--rs-font);
  font-size: 12.5px; line-height: 1.5; text-align: var(--rs-align);
}
.theme-classic { --rs-font: Georgia, "Times New Roman", serif; --rs-accent: #1F2937; --rs-heading: #1F2937; --rs-name: #111827; --rs-title: #374151; --rs-muted: #4B5563; --rs-body: #1F2937; --rs-rule: #374151; --rs-divider: #1F2937; --rs-align: center; }
.theme-minimal { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #334155; --rs-heading: #475569; --rs-name: #0F172A; --rs-title: #64748B; --rs-muted: #64748B; --rs-body: #334155; --rs-rule: #E2E8F0; --rs-divider: #CBD5E1; --rs-track: .16em; }
.theme-sidebar { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #1E40AF; --rs-heading: #1E40AF; --rs-name: #162033; --rs-title: #1E40AF; --rs-muted: #475569; --rs-body: #243044; --rs-rule: #CBD5E1; --rs-divider: #1E40AF; --rs-align: left; }
.theme-executive { --rs-font: Georgia, "Times New Roman", serif; --rs-accent: #B48A3E; --rs-heading: #8A6526; --rs-name: #FFFFFF; --rs-title: #E5C992; --rs-muted: #D7E0EC; --rs-body: #243044; --rs-rule: #E3D3B3; --rs-divider: #B48A3E; --rs-align: left; }
.theme-creative { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #0F766E; --rs-heading: #0F766E; --rs-name: #134E4A; --rs-title: #EA580C; --rs-muted: #546276; --rs-body: #243044; --rs-rule: #FED7AA; --rs-divider: #F97316; --rs-align: left; }

.resume-header { margin-bottom: 18px; }
.resume-name { font-size: 27px; font-weight: 750; letter-spacing: -0.02em; color: var(--rs-name); line-height: 1.15; margin: 0 0 3px; }
.resume-title { font-size: 13.5px; font-weight: 600; color: var(--rs-title); margin: 0 0 10px; }
.resume-contact { font-size: 11px; color: var(--rs-muted); margin: 0; word-break: break-word; }
.resume-contact span + span::before { content: "  •  "; color: #b5bfce; }
.resume-divider { height: 0; border: none; border-top: 2px solid var(--rs-divider); margin: 0 0 20px; }
.resume-section { margin-bottom: 18px; }
.resume-section:last-child { margin-bottom: 0; }
.resume-section h4 {
  font-size: 11px; font-weight: 750; letter-spacing: var(--rs-track);
  text-transform: uppercase; color: var(--rs-heading);
  border-bottom: 1px solid var(--rs-rule); padding-bottom: 5px; margin: 0 0 10px;
}
.resume-summary { margin: 0; }
.resume-item { margin-bottom: 12px; }
.resume-item:last-child { margin-bottom: 0; }
.resume-item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.resume-item-title { font-weight: 700; color: var(--rs-name); }
.resume-item-meta { font-size: 11px; color: var(--rs-muted); white-space: nowrap; }
.resume-bullets { margin: 6px 0 0; padding-left: 17px; }
.resume-bullets li { margin: 2px 0; }
.resume-skills { margin: 0; }
.resume-empty { color: #9aa5b6; font-style: italic; }

/* Theme-specific details */
.theme-classic .resume-contact span + span::before { color: #9ca3af; }
.theme-minimal .resume-divider { border-top-width: 1px; }
.theme-executive .resume-header { background: #16233A; margin: -40px -44px 22px; padding: 34px 44px; }
.theme-executive .resume-contact { color: #D7E0EC; }
.theme-executive .resume-contact span + span::before { color: #7c8ba3; }
.theme-executive .resume-item-title { color: #16233A; }
.theme-creative { border-left: 6px solid #0F766E; }
.theme-creative .resume-section h4 { border-left: 3px solid #0F766E; padding-left: 8px; border-bottom-color: #FED7AA; }
.theme-creative .resume-item-title { color: #134E4A; }
.theme-sidebar .rs-two-col { display: grid; grid-template-columns: 32% 1fr; gap: 24px; text-align: left; }
.theme-sidebar .rs-side { background: #F1F5FB; border-radius: 8px; padding: 18px 16px; }
.theme-sidebar .rs-side .resume-section h4 { font-size: 10px; }
.theme-sidebar .rs-side .resume-contact span { display: block; margin-bottom: 4px; }
.theme-sidebar .rs-side .resume-contact span + span::before { content: none; }
.theme-sidebar .rs-side .resume-bullets { list-style: none; padding-left: 0; margin: 0; }
.theme-sidebar .rs-side .resume-bullets li { margin-bottom: 5px; }

/* Photo designs */
.resume-photo { width: 84px; height: 84px; object-fit: cover; border-radius: 12px; flex-shrink: 0; display: block; }
.resume-photo-placeholder {
  width: 84px; height: 84px; flex-shrink: 0; display: grid; place-items: center;
  border: 2px dashed #b9c5d6; border-radius: 12px; background: #f5f8fc;
  color: #8392a7; font-size: 10px; font-weight: 650; letter-spacing: .04em; text-align: center;
}
.theme-photo-header .resume-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; text-align: left; }
.theme-photo-header .resume-header-text { flex: 1; min-width: 0; }
.theme-classic.theme-photo-header .resume-header { align-items: center; }
.theme-classic.theme-photo-header .resume-photo { border-radius: 2px; border: 2px solid #1F2937; }
.theme-classic.theme-photo-header .resume-photo-placeholder { border-radius: 2px; }
.theme-executive.theme-photo-header .resume-photo { border-radius: 8px; border: 2px solid #B48A3E; }
.theme-executive.theme-photo-header .resume-photo-placeholder { border-radius: 8px; border-color: #8A6526; color: #d7e0ec; background: #233350; }
.theme-photo-sidebar .rs-side { text-align: center; }
.theme-photo-sidebar .rs-side .resume-photo,
.theme-photo-sidebar .rs-side .resume-photo-placeholder {
  width: 100px; height: 100px; margin: 0 auto 16px; border-radius: 50%;
}
.theme-photo-sidebar .rs-side .resume-photo { border: 3px solid #1E40AF; }
.theme-photo-sidebar .rs-side .resume-section h4 { text-align: left; }
.theme-photo-sidebar .rs-side .resume-contact span { text-align: left; }

@media (max-width: 640px) {
  .resume-sheet { padding: 24px 20px; min-height: 0; }
  .theme-executive .resume-header { margin: -24px -20px 20px; padding: 24px 20px; }
  .theme-sidebar .rs-two-col { grid-template-columns: 1fr; }
  .resume-item-head { flex-direction: column; gap: 0; }
  .resume-item-meta { white-space: normal; }
  .resume-photo, .resume-photo-placeholder { width: 64px; height: 64px; }
}

@page { size: A4; margin: 14mm 15mm; }
@media print {
  .resume-sheet { border: none !important; box-shadow: none !important; padding: 0 !important; min-height: 0 !important; font-size: 10.5pt !important; line-height: 1.45 !important; }
  .theme-executive .resume-header { margin: 0 0 20px !important; padding: 22px 24px !important; }
  .theme-creative { border-left: none !important; }
  .resume-name { font-size: 22pt !important; }
  .resume-title { font-size: 11.5pt !important; }
  .resume-contact, .resume-item-meta { font-size: 9pt !important; }
  .resume-section h4 { font-size: 9.5pt !important; }
  .resume-photo, .resume-photo-placeholder { width: 62pt !important; height: 62pt !important; }
  .resume-section, .resume-item { break-inside: avoid; }
}
`;

  const styleEl = document.createElement('style');
  styleEl.id = 'resume-theme-styles';
  styleEl.textContent = RESUME_CSS;
  document.head.appendChild(styleEl);

  const emptyState = () => ({
    design: 'modern', photo: '',
    fullName: '', jobTitle: '', email: '', phone: '', location: '', website: '',
    summary: '', skills: '', extras: '',
    experience: [{ title: '', company: '', dates: '', details: '' }],
    education: [{ degree: '', school: '', dates: '', details: '' }]
  });

  const sampleState = () => ({
    design: 'modern', photo: '',
    fullName: 'Alex Morgan',
    jobTitle: 'Product Designer',
    email: 'alex.morgan@email.com',
    phone: '+1 (555) 234-5678',
    location: 'Austin, TX',
    website: 'linkedin.com/in/alexmorgan',
    summary: 'Product designer with 5+ years of experience turning complex workflows into simple, accessible interfaces. Comfortable working closely with engineering and product teams from discovery through launch.',
    skills: 'UI design, Figma, Design systems, User research, Prototyping, HTML & CSS, Accessibility',
    extras: 'Google UX Design Certificate (2023)\nFluent in English and Spanish',
    experience: [
      {
        title: 'Senior Product Designer',
        company: 'Northstar Software',
        dates: '2022 – Present',
        details: 'Led the redesign of the core dashboard, cutting onboarding time by 35%.\nBuilt and maintained a reusable component library used by four product teams.\nRan weekly usability sessions with customers to guide roadmap priorities.'
      },
      {
        title: 'Product Designer',
        company: 'Bright Studio',
        dates: '2019 – 2022',
        details: 'Designed web and mobile experiences for small business clients.\nCollaborated with developers to ship accessible, responsive interfaces.'
      }
    ],
    education: [
      {
        degree: 'B.A. in Interaction Design',
        school: 'University of Texas at Austin',
        dates: '2015 – 2019',
        details: 'Graduated with honors'
      }
    ]
  });

  let state = loadState();
  let saveTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const old = localStorage.getItem('unlimited-resume-v2') || localStorage.getItem('unlimited-resume-v1');
        if (old) {
          const prev = JSON.parse(old);
          prev.design = prev.design === 'modern' || THEMES[prev.design] ? prev.design : 'modern';
          return normalize(prev);
        }
        return emptyState();
      }
      return normalize(JSON.parse(raw));
    } catch (e) {
      return emptyState();
    }
  }

  function normalize(saved) {
    const base = emptyState();
    if (THEMES[saved.design]) base.design = saved.design;
    if (typeof saved.photo === 'string' && /^data:image\/png;base64,/.test(saved.photo)) base.photo = saved.photo;
    TEXT_FIELDS.forEach(k => { if (typeof saved[k] === 'string') base[k] = saved[k]; });
    ['experience', 'education'].forEach(group => {
      if (Array.isArray(saved[group]) && saved[group].length) {
        base[group] = saved[group].map(item => ({
          title: str(item.title), company: str(item.company),
          degree: str(item.degree), school: str(item.school),
          dates: str(item.dates), details: str(item.details)
        }));
      }
    });
    return base;
  }

  function str(v) { return typeof v === 'string' ? v : ''; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function lines(text) {
    return String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  }
  function bulletLines(text) {
    return lines(text).map(s => s.replace(/^[-*•]\s*/, ''));
  }
  function isBlank() {
    return !state.photo && TEXT_FIELDS.every(k => !state[k].trim()) &&
      state.experience.every(x => !x.title.trim() && !x.company.trim() && !x.dates.trim() && !x.details.trim()) &&
      state.education.every(x => !x.degree.trim() && !x.school.trim() && !x.dates.trim() && !x.details.trim());
  }

  function scheduleSave() {
    const status = document.getElementById('save-status');
    status.textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        status.textContent = 'Auto-saved';
      } catch (e) {
        status.textContent = 'Not saved (photo may be too large)';
      }
    }, 250);
  }

  /* ---------- Form rendering ---------- */

  function setStaticInputs() {
    TEXT_FIELDS.forEach(key => {
      const el = document.getElementById(key);
      if (el) el.value = state[key];
    });
    document.getElementById('design-select').value = state.design;
  }

  function renderRepeatList(group) {
    const container = document.getElementById(group === 'experience' ? 'experience-list' : 'education-list');
    const isExp = group === 'experience';
    const label = isExp ? 'Job' : 'Education';
    container.innerHTML = state[group].map((item, i) => `
      <div class="repeat-card" data-group="${group}" data-index="${i}">
        <div class="repeat-card-head">
          <span class="repeat-card-title">${label} ${i + 1}</span>
          <button type="button" class="btn-danger" data-remove="${group}" data-index="${i}" aria-label="Remove ${label.toLowerCase()} ${i + 1}">Remove</button>
        </div>
        <div class="field">
          <label for="${group}-${i}-primary">${isExp ? 'Job title' : 'Degree / qualification'}</label>
          <input id="${group}-${i}-primary" type="text" data-field="${isExp ? 'title' : 'degree'}" value="${esc(item[isExp ? 'title' : 'degree'])}" placeholder="${isExp ? 'Product Designer' : 'B.A. in Design'}">
        </div>
        <div class="field">
          <label for="${group}-${i}-secondary">${isExp ? 'Company' : 'School / university'}</label>
          <input id="${group}-${i}-secondary" type="text" data-field="${isExp ? 'company' : 'school'}" value="${esc(item[isExp ? 'company' : 'school'])}" placeholder="${isExp ? 'Northstar Software' : 'University of Example'}">
        </div>
        <div class="field">
          <label for="${group}-${i}-dates">Dates</label>
          <input id="${group}-${i}-dates" type="text" data-field="dates" value="${esc(item.dates)}" placeholder="2022 – Present">
        </div>
        <div class="field">
          <label for="${group}-${i}-details">${isExp ? 'What you did (one item per line)' : 'Notes (one item per line)'}</label>
          <textarea id="${group}-${i}-details" rows="3" data-field="details" placeholder="${isExp ? 'Led a team of 3 designers.\nImproved checkout conversion by 20%.' : 'Graduated with honors'}">${esc(item.details)}</textarea>
        </div>
      </div>`).join('');
  }

  function renderPhotoField() {
    const thumb = document.getElementById('photo-thumb');
    const remove = document.getElementById('remove-photo');
    if (state.photo) {
      thumb.src = state.photo;
      thumb.hidden = false;
      remove.hidden = false;
    } else {
      thumb.removeAttribute('src');
      thumb.hidden = true;
      remove.hidden = true;
    }
    const notice = document.getElementById('photo-notice');
    notice.hidden = !(state.photo && !THEMES[state.design].photoPos);
  }

  function renderForm() {
    setStaticInputs();
    renderRepeatList('experience');
    renderRepeatList('education');
    renderPhotoField();
  }

  /* ---------- Shared content model ---------- */

  function resumeContent() {
    const contact = [state.email, state.phone, state.location, state.website].map(s => s.trim()).filter(Boolean);
    const summary = state.summary.trim();
    const skills = state.skills.split(',').map(s => s.trim()).filter(Boolean);
    const extras = bulletLines(state.extras);

    const experience = state.experience.map(item => ({
      heading: [item.title.trim(), item.company.trim()].filter(Boolean).join(' — '),
      dates: item.dates.trim(),
      bullets: bulletLines(item.details)
    })).filter(x => x.heading || x.dates || x.bullets.length);

    const education = state.education.map(item => ({
      heading: [item.degree.trim(), item.school.trim()].filter(Boolean).join(' — '),
      dates: item.dates.trim(),
      bullets: bulletLines(item.details)
    })).filter(x => x.heading || x.dates || x.bullets.length);

    const sections = [];
    if (summary) sections.push({ key: 'summary', title: 'Professional Summary', type: 'summary', text: summary });
    if (experience.length) sections.push({ key: 'experience', title: 'Work Experience', type: 'items', items: experience });
    if (education.length) sections.push({ key: 'education', title: 'Education', type: 'items', items: education });
    if (skills.length) sections.push({ key: 'skills', title: 'Skills', type: 'skills', items: skills });
    if (extras.length) sections.push({ key: 'extras', title: 'Certifications & Extras', type: 'bullets', items: extras });

    return { name: state.fullName.trim(), jobTitle: state.jobTitle.trim(), contact, sections };
  }

  /* ---------- Shared HTML markup for preview and HTML export ---------- */

  function sectionHtml(sec) {
    let html = `<section class="resume-section"><h4>${esc(sec.title)}</h4>`;
    if (sec.type === 'summary') {
      html += `<p class="resume-summary">${esc(sec.text)}</p>`;
    } else if (sec.type === 'skills') {
      html += `<p class="resume-skills">${sec.items.map(esc).join(' &bull; ')}</p>`;
    } else if (sec.type === 'bullets') {
      html += `<ul class="resume-bullets">${sec.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    } else {
      sec.items.forEach(item => {
        html += '<div class="resume-item"><div class="resume-item-head">';
        if (item.heading) html += `<span class="resume-item-title">${esc(item.heading)}</span>`;
        if (item.dates) html += `<span class="resume-item-meta">${esc(item.dates)}</span>`;
        html += '</div>';
        if (item.bullets.length) {
          html += `<ul class="resume-bullets">${item.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
        }
        html += '</div>';
      });
    }
    return html + '</section>';
  }

  function photoHtml(showPlaceholder) {
    if (state.photo) return `<img class="resume-photo" src="${esc(state.photo)}" alt="Profile photo">`;
    if (showPlaceholder) return '<div class="resume-photo-placeholder" aria-label="Photo placeholder">Add<br>photo</div>';
    return '';
  }

  function headerHtml(c, theme, showPlaceholder) {
    let inner = '';
    if (c.name) inner += `<h1 class="resume-name">${esc(c.name)}</h1>`;
    if (c.jobTitle) inner += `<p class="resume-title">${esc(c.jobTitle)}</p>`;
    if (c.contact.length) inner += `<p class="resume-contact">${c.contact.map(x => `<span>${esc(x)}</span>`).join('')}</p>`;
    if (theme.photoPos === 'header') {
      return `<div class="resume-header"><div class="resume-header-text">${inner}</div>${photoHtml(showPlaceholder)}</div><hr class="resume-divider">`;
    }
    return `<div class="resume-header">${inner}</div><hr class="resume-divider">`;
  }

  function resumeMarkup(theme, c, showPlaceholder) {
    if (theme.layout === 'sidebar') {
      const sideKeys = ['skills', 'extras'];
      const side = c.sections.filter(s => sideKeys.includes(s.key));
      const main = c.sections.filter(s => !sideKeys.includes(s.key));
      const contactHtml = c.contact.length
        ? `<section class="resume-section"><h4>Contact</h4><p class="resume-contact">${c.contact.map(x => `<span>${esc(x)}</span>`).join('')}</p></section>`
        : '';
      const sidePhoto = theme.photoPos === 'sidebar' ? photoHtml(showPlaceholder) : '';
      return `<div class="rs-two-col"><aside class="rs-side">${sidePhoto}${contactHtml}${side.map(sectionHtml).join('')}</aside>` +
        `<div class="rs-main">${headerHtml(c, theme, showPlaceholder)}${main.map(sectionHtml).join('')}</div></div>`;
    }
    return headerHtml(c, theme, showPlaceholder) + c.sections.map(sectionHtml).join('');
  }

  function renderPreview() {
    const target = document.getElementById('resume-preview');
    const theme = THEMES[state.design] || THEMES.modern;
    target.className = themeClasses(state.design);
    if (isBlank() && !(theme.photoPos && !state.photo)) {
      target.innerHTML = '<p class="resume-empty" style="text-align:center;margin-top:120px;">Your resume preview will appear here as you type.<br><br>Or click <strong>Load example</strong> to see a finished resume.</p>';
      return;
    }
    target.innerHTML = resumeMarkup(theme, resumeContent(), true);
  }

  function updateDesignUi() {
    document.querySelectorAll('.design-card').forEach(card => {
      const active = card.dataset.design === state.design;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
      card.querySelector('.design-choose').textContent = active ? '✓ Selected design' : 'Use this design';
    });
    document.getElementById('design-select').value = state.design;
    document.getElementById('current-design-name').textContent = THEMES[state.design].name;
    document.getElementById('current-design-blank').href = 'assets/templates/' + state.design + '-resume-template.docx';
    renderPhotoField();
  }

  function selectDesign(design) {
    if (!THEMES[design]) return;
    state.design = design;
    updateDesignUi();
    renderPreview();
    scheduleSave();
  }

  function updateAll() { renderPreview(); scheduleSave(); }

  /* ---------- ZIP + DOCX export (no libraries needed) ---------- */

  const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function zipStore(files) {
    const enc = new TextEncoder();
    const local = [];
    const central = [];
    let offset = 0;
    files.forEach(f => {
      const nameBytes = enc.encode(f.name);
      const dataBytes = typeof f.content === 'string' ? enc.encode(f.content) : f.content;
      const crc = crc32(dataBytes);
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      local.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);
      offset += lh.length + dataBytes.length;
    });
    const centralSize = central.reduce((s, part) => s + part.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    return new Blob([...local, ...central, eocd], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  function dataUrlBytes(dataUrl) {
    const bin = atob(dataUrl.split(',')[1]);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function wP(text, opts) {
    opts = opts || {};
    const sz = opts.size || 21;
    let rpr = '<w:rPr>';
    if (opts.font) rpr += `<w:rFonts w:ascii="${opts.font}" w:hAnsi="${opts.font}" w:cs="${opts.font}"/>`;
    if (opts.bold) rpr += '<w:b/>';
    if (opts.color) rpr += `<w:color w:val="${opts.color}"/>`;
    rpr += `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
    let ppr = '<w:pPr>';
    if (opts.align) ppr += `<w:jc w:val="${opts.align}"/>`;
    if (opts.shd) ppr += `<w:shd w:val="clear" w:fill="${opts.shd}"/>`;
    if (opts.spacing) ppr += `<w:spacing ${opts.spacing}/>`;
    if (opts.border) ppr += `<w:pBdr><w:bottom w:val="single" w:sz="${opts.border.sz || 6}" w:space="4" w:color="${opts.border.color}"/></w:pBdr>`;
    if (opts.leftBar) ppr += `<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="${opts.leftBar}"/></w:pBdr>`;
    if (opts.indent) ppr += `<w:ind w:left="${opts.indent}" w:hanging="${opts.indent}"/>`;
    ppr += '</w:pPr>';
    return `<w:p>${ppr}<w:r>${rpr}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
  }

  function wImageP(align) {
    const cx = 960120; // ~1.05 inch square
    return `<w:p><w:pPr><w:jc w:val="${align || 'center'}"/></w:pPr><w:r><w:drawing>` +
      `<wp:inline distT="0" distB="0" distL="0" distR="0">` +
      `<wp:extent cx="${cx}" cy="${cx}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>` +
      `<wp:docPr id="1" name="Profile photo"/><wp:cNvGraphicFramePr/>` +
      `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
      `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<pic:nvPicPr><pic:cNvPr id="0" name="photo.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
      `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cx}"/></a:xfrm>` +
      `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
      `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }

  function wDualP(left, right, theme) {
    const dateRpr = `<w:rPr><w:color w:val="${hex(theme.muted)}"/><w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr>`;
    const nameColor = theme.nameColor === '#FFFFFF' ? '#162033' : theme.nameColor;
    const leftRpr = `<w:rPr><w:b/><w:color w:val="${hex(nameColor)}"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr>`;
    return `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs><w:spacing after="40"/></w:pPr>` +
      `<w:r>${leftRpr}<w:t xml:space="preserve">${esc(left)}</w:t></w:r>` +
      (right ? `<w:r>${dateRpr}<w:tab/><w:t xml:space="preserve">${esc(right)}</w:t></w:r>` : '') + '</w:p>';
  }

  function hex(c) { return String(c || '243044').replace('#', '').toUpperCase(); }

  function docxHeaderParagraphs(c, theme) {
    const out = [];
    const common = { font: theme.font, align: theme.align };
    const band = theme.band ? { shd: hex(theme.band) } : {};
    if (c.name) out.push(wP(c.name, {
      ...common, ...band, bold: true, color: hex(theme.nameColor),
      size: theme.nameSize, spacing: 'before="100" after="60"'
    }));
    if (c.jobTitle) out.push(wP(c.jobTitle, {
      ...common, ...band, bold: true, color: hex(theme.titleColor),
      size: theme.titleSize, spacing: 'after="120"'
    }));
    if (c.contact.length) out.push(wP(c.contact.join('  •  '), {
      ...common, ...band, color: hex(theme.muted), size: 19, spacing: 'after="160"',
      border: { color: hex(theme.divider), sz: 10 }
    }));
    return out.join('');
  }

  function docxHeader(c, theme, withPhoto) {
    const inner = docxHeaderParagraphs(c, theme);
    if (!(theme.photoPos === 'header' && withPhoto)) return inner;
    const bandShd = theme.band ? `<w:shd w:val="clear" w:fill="${hex(theme.band)}"/>` : '';
    return `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
      `<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>` +
      `<w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>` +
      `<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/>` +
      `<w:bottom w:w="0" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
      `<w:tblGrid><w:gridCol w:w="8138"/><w:gridCol w:w="1500"/></w:tblGrid>` +
      `<w:tr><w:tc><w:tcPr><w:tcW w:w="8138" w:type="dxa"/>${bandShd}</w:tcPr>${inner}</w:tc>` +
      `<w:tc><w:tcPr><w:tcW w:w="1500" w:type="dxa"/>${bandShd}</w:tcPr>${wImageP('center')}</w:tc></w:tr></w:tbl>`;
  }

  function docxSectionBody(sec, theme, inSidebar) {
    const out = [];
    const headOpts = {
      font: theme.font, bold: true, color: hex(theme.heading), size: theme.headingSize,
      spacing: 'before="220" after="100"', border: { color: hex(theme.rule), sz: 6 }
    };
    if (theme.accentBar && !inSidebar) headOpts.leftBar = hex(theme.accent);
    out.push(wP(sec.title.toUpperCase(), headOpts));

    if (sec.type === 'summary') {
      out.push(wP(sec.text, { font: theme.font, color: hex(theme.body), spacing: 'after="100"' }));
    } else if (sec.type === 'skills') {
      out.push(wP(sec.items.join('  •  '), { font: theme.font, color: hex(theme.body), spacing: 'after="100"' }));
    } else if (sec.type === 'bullets') {
      sec.items.forEach(item => out.push(wP('•  ' + item, {
        font: theme.font, color: hex(theme.body), indent: 240, spacing: 'after="40"'
      })));
    } else if (sec.type === 'items') {
      sec.items.forEach(item => {
        if (inSidebar) {
          const dark = theme.nameColor === '#FFFFFF' ? '162033' : hex(theme.nameColor);
          if (item.heading) out.push(wP(item.heading, { font: theme.font, bold: true, size: 21, color: dark, spacing: 'after="40"' }));
          if (item.dates) out.push(wP(item.dates, { font: theme.font, size: 19, color: hex(theme.muted), spacing: 'after="40"' }));
        } else if (item.heading || item.dates) {
          out.push(wDualP(item.heading, item.dates, theme));
        }
        item.bullets.forEach(b => out.push(wP('•  ' + b, {
          font: theme.font, color: hex(theme.body), indent: 240, spacing: 'after="40"'
        })));
        out.push(wP('', { spacing: 'after="60"' }));
      });
    }
    return out.join('');
  }

  function buildDocx(c, theme, photoBytes) {
    const withPhoto = Boolean(photoBytes && theme.photoPos);
    let body = '';
    if (theme.layout === 'sidebar') {
      const sideKeys = ['skills', 'extras'];
      const sideSections = c.sections.filter(s => sideKeys.includes(s.key));
      const mainSections = c.sections.filter(s => !sideKeys.includes(s.key));
      let left = withPhoto && theme.photoPos === 'sidebar' ? wImageP('center') : '';
      if (c.contact.length) {
        left += wP('CONTACT', { font: theme.font, bold: true, color: hex(theme.heading), size: 20, spacing: 'before="100" after="80"', border: { color: hex(theme.rule), sz: 6 } });
        c.contact.forEach(line => left += wP(line, { font: theme.font, color: hex(theme.muted), size: 19, spacing: 'after="60"' }));
      }
      sideSections.forEach(sec => { left += docxSectionBody(sec, theme, true); });
      let right = docxHeader(c, theme, false);
      mainSections.forEach(sec => { right += docxSectionBody(sec, theme, false); });
      body = `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
        `<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>` +
        `<w:tblCellMar><w:top w:w="160" w:type="dxa"/><w:left w:w="180" w:type="dxa"/><w:bottom w:w="160" w:type="dxa"/><w:right w:w="180" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
        `<w:tblGrid><w:gridCol w:w="2700"/><w:gridCol w:w="6938"/></w:tblGrid>` +
        `<w:tr><w:tc><w:tcPr><w:tcW w:w="2700" w:type="dxa"/><w:shd w:val="clear" w:fill="F1F5FB"/></w:tcPr>${left}</w:tc>` +
        `<w:tc><w:tcPr><w:tcW w:w="6938" w:type="dxa"/></w:tcPr>${right}</w:tc></w:tr></w:tbl>`;
    } else {
      body += docxHeader(c, theme, withPhoto);
      c.sections.forEach(sec => { body += docxSectionBody(sec, theme, false); });
    }

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>
</w:body></w:document>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${theme.font}" w:hAnsi="${theme.font}" w:cs="${theme.font}"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:color w:val="243044"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
</w:styles>`;

    const pngDefault = withPhoto ? '<Default Extension="png" ContentType="image/png"/>' : '';
    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>${pngDefault}
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const imageRel = withPhoto ? '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>' : '';
    const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${imageRel}
</Relationships>`;

    const files = [
      { name: '[Content_Types].xml', content: contentTypes },
      { name: '_rels/.rels', content: rootRels },
      { name: 'word/document.xml', content: documentXml },
      { name: 'word/_rels/document.xml.rels', content: docRels },
      { name: 'word/styles.xml', content: stylesXml }
    ];
    if (withPhoto) files.push({ name: 'word/media/image1.png', content: photoBytes });
    return zipStore(files);
  }

  /* ---------- HTML and text exports ---------- */

  function buildHtml(c, theme) {
    const body = isBlank() ? '<p>[Fill in your details to create your resume.]</p>' : resumeMarkup(theme, c, false);
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(c.name || 'My Resume')} — Resume (${esc(theme.name)} design)</title>
<style>
body{margin:0;background:#eef2f7;font-family:Arial,sans-serif;color:#243044;padding:32px 16px}
.resume-sheet{max-width:820px;margin:0 auto}
@media print{body{background:#fff;padding:0}.resume-sheet{max-width:none}}
${RESUME_CSS}
</style></head><body><article class="${themeClasses(state.design)}">${body}</article></body></html>`;
  }

  function buildTxt(c) {
    const out = [];
    if (c.name) out.push(c.name);
    if (c.jobTitle) out.push(c.jobTitle);
    if (c.contact.length) out.push(c.contact.join('  |  '));
    if (out.length) out.push('');
    c.sections.forEach(sec => {
      out.push(sec.title.toUpperCase());
      out.push('-'.repeat(sec.title.length));
      if (sec.type === 'summary' || sec.type === 'skills') {
        out.push(sec.type === 'summary' ? sec.text : sec.items.join(' | '));
      } else if (sec.type === 'bullets') {
        sec.items.forEach(x => out.push('- ' + x));
      } else {
        sec.items.forEach(item => {
          if (item.heading || item.dates) out.push([item.heading, item.dates].filter(Boolean).join('  |  '));
          item.bullets.forEach(b => out.push('  - ' + b));
        });
      }
      out.push('');
    });
    return out.join('\n').trim() + '\n';
  }

  function saveFile(blobOrText, filename, type) {
    const blob = typeof blobOrText === 'string' ? new Blob([blobOrText], { type: type || 'text/plain;charset=utf-8' }) : blobOrText;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function filenameBase() {
    const name = state.fullName.trim().replace(/[^a-zA-Z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
    return (name || 'My') + '-Resume-' + THEMES[state.design].name.replace(/\s+/g, '-');
  }

  /* ---------- Events ---------- */

  const form = document.getElementById('resume-form');
  form.addEventListener('input', e => {
    const el = e.target;
    if (TEXT_FIELDS.includes(el.name)) {
      state[el.name] = el.value;
      updateAll();
      return;
    }
    const card = el.closest('.repeat-card');
    if (card && el.dataset.field) {
      state[card.dataset.group][Number(card.dataset.index)][el.dataset.field] = el.value;
      updateAll();
    }
  });

  form.addEventListener('click', e => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    const group = btn.dataset.remove;
    const index = Number(btn.dataset.index);
    state[group].splice(index, 1);
    if (!state[group].length) state[group].push(group === 'experience'
      ? { title: '', company: '', dates: '', details: '' }
      : { degree: '', school: '', dates: '', details: '' });
    renderRepeatList(group);
    updateAll();
  });

  document.getElementById('photo-input').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please choose an image file (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 360;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        state.photo = canvas.toDataURL('image/png');
        renderPhotoField();
        updateAll();
      };
      img.onerror = () => alert('That image could not be opened. Please try another file.');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  document.getElementById('remove-photo').addEventListener('click', () => {
    state.photo = '';
    renderPhotoField();
    updateAll();
  });

  document.getElementById('add-experience').addEventListener('click', () => {
    state.experience.push({ title: '', company: '', dates: '', details: '' });
    renderRepeatList('experience');
    const inputs = document.querySelectorAll('#experience-list .repeat-card:last-child input');
    if (inputs[0]) inputs[0].focus();
  });

  document.getElementById('add-education').addEventListener('click', () => {
    state.education.push({ degree: '', school: '', dates: '', details: '' });
    renderRepeatList('education');
    const inputs = document.querySelectorAll('#education-list .repeat-card:last-child input');
    if (inputs[0]) inputs[0].focus();
  });

  document.querySelectorAll('.design-card').forEach(card => {
    card.addEventListener('click', () => {
      selectDesign(card.dataset.design);
      document.getElementById('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.getElementById('design-select').addEventListener('change', e => selectDesign(e.target.value));

  document.getElementById('load-sample').addEventListener('click', () => {
    const design = state.design;
    const photo = state.photo;
    state = sampleState();
    state.design = design;
    state.photo = photo;
    renderForm();
    updateDesignUi();
    updateAll();
  });

  document.getElementById('clear-all').addEventListener('click', () => {
    if (window.confirm('Clear all your resume details? Your chosen design and photo will stay.')) {
      const design = state.design;
      const photo = state.photo;
      state = emptyState();
      state.design = design;
      state.photo = photo;
      renderForm();
      updateAll();
    }
  });

  function checkFilled() {
    if (isBlank()) {
      alert('Please fill in some details first, or click "Load example".');
      return false;
    }
    return true;
  }

  document.getElementById('download-docx').addEventListener('click', () => {
    if (!checkFilled()) return;
    const theme = THEMES[state.design];
    const photoBytes = state.photo ? dataUrlBytes(state.photo) : null;
    saveFile(buildDocx(resumeContent(), theme, photoBytes), filenameBase() + '.docx');
  });

  document.getElementById('download-html').addEventListener('click', () => {
    if (!checkFilled()) return;
    saveFile(buildHtml(resumeContent(), THEMES[state.design]), filenameBase() + '.html', 'text/html;charset=utf-8');
  });

  document.getElementById('download-txt').addEventListener('click', () => {
    if (!checkFilled()) return;
    saveFile(buildTxt(resumeContent()), filenameBase() + '.txt');
  });

  document.getElementById('print-pdf').addEventListener('click', () => {
    if (!checkFilled()) return;
    window.print();
  });

  renderForm();
  updateDesignUi();
  renderPreview();
})();
