/* ResumeHealth — 20 free resume designs (10 fresher + 10 experienced), local-only editor and exports.
   Created & owned by B.chakraphanidhar. */
(function () {
  'use strict';

  const STORAGE_KEY = 'resumehealth-v1';
  const LEGACY_KEYS = ['unlimited-resume-v3', 'unlimited-resume-v2', 'unlimited-resume-v1'];
  const TEXT_FIELDS = ['fullName', 'jobTitle', 'email', 'phone', 'location', 'website', 'summary', 'skills', 'extras', 'languages'];
  const BASE_SECTION_KEYS = ['summary', 'experience', 'internships', 'hackathons', 'projects', 'education', 'skills', 'languages', 'extras'];
  const SECTION_KEY_RE = /^(summary|experience|internships|hackathons|projects|education|skills|languages|extras|custom:[a-z0-9-]{1,40})$/;
  const MAX_CUSTOM_SECTIONS = 8;

  /* Visual tokens shared by preview, print, HTML export and DOCX export. */
  const STYLE_THEMES = {
    modern: {
      font: 'Calibri', accent: '#2563EB', heading: '#2563EB',
      nameColor: '#162033', titleColor: '#2563EB', muted: '#546276', body: '#243044',
      rule: '#D6E1F0', divider: '#2563EB', align: 'left',
      nameSize: 44, titleSize: 24, headingSize: 22, layout: 'standard'
    },
    classic: {
      font: 'Georgia', accent: '#1F2937', heading: '#1F2937',
      nameColor: '#111827', titleColor: '#374151', muted: '#4B5563', body: '#1F2937',
      rule: '#374151', divider: '#1F2937', align: 'center',
      nameSize: 48, titleSize: 22, headingSize: 22, layout: 'standard'
    },
    minimal: {
      font: 'Calibri', accent: '#334155', heading: '#475569',
      nameColor: '#0F172A', titleColor: '#64748B', muted: '#64748B', body: '#334155',
      rule: '#E2E8F0', divider: '#CBD5E1', align: 'left',
      nameSize: 42, titleSize: 20, headingSize: 18, layout: 'standard'
    },
    sidebar: {
      font: 'Calibri', accent: '#1E40AF', heading: '#1E40AF',
      nameColor: '#162033', titleColor: '#1E40AF', muted: '#475569', body: '#243044',
      rule: '#CBD5E1', divider: '#1E40AF', align: 'left',
      nameSize: 40, titleSize: 22, headingSize: 20, layout: 'sidebar'
    },
    executive: {
      font: 'Georgia', accent: '#B48A3E', heading: '#8A6526',
      nameColor: '#FFFFFF', titleColor: '#E5C992', muted: '#D7E0EC', body: '#243044',
      rule: '#E3D3B3', divider: '#B48A3E', align: 'left', band: '#16233A',
      nameSize: 46, titleSize: 22, headingSize: 22, layout: 'standard'
    },
    creative: {
      font: 'Calibri', accent: '#0F766E', heading: '#0F766E',
      nameColor: '#134E4A', titleColor: '#EA580C', muted: '#546276', body: '#243044',
      rule: '#FED7AA', divider: '#F97316', align: 'left', accentBar: true,
      nameSize: 44, titleSize: 24, headingSize: 22, layout: 'standard'
    },

    /* ---------- Fresher-only visual styles ---------- */
    'fresher-clean': {
      font: 'Calibri', accent: '#0284C7', heading: '#0369A1',
      nameColor: '#0C1B2A', titleColor: '#0284C7', muted: '#526377', body: '#1E293B',
      rule: '#D6E8F5', divider: '#0284C7', align: 'left',
      nameSize: 44, titleSize: 24, headingSize: 21, layout: 'standard',
      highlight: '#0284C7', highlightBg: 'EAF6FD'
    },
    'fresher-classic': {
      font: 'Georgia', accent: '#1E3A5F', heading: '#1E3A5F',
      nameColor: '#101B2D', titleColor: '#475569', muted: '#526071', body: '#1F2937',
      rule: '#CBD5E1', divider: '#1E3A5F', align: 'center',
      nameSize: 46, titleSize: 22, headingSize: 21, layout: 'standard',
      highlight: '#1E3A5F', highlightBg: 'EDF2F8'
    },
    'fresher-minimal': {
      font: 'Calibri', accent: '#57534E', heading: '#3F3F46',
      nameColor: '#18181B', titleColor: '#71717A', muted: '#71717A', body: '#27272A',
      rule: '#E4E4E7', divider: '#A1A1AA', align: 'left',
      nameSize: 42, titleSize: 20, headingSize: 18, layout: 'standard',
      highlight: '#57534E', highlightBg: 'F4F4F5'
    },
    'fresher-sidebar': {
      font: 'Calibri', accent: '#4338CA', heading: '#4338CA',
      nameColor: '#1E1B4B', titleColor: '#4338CA', muted: '#4B5563', body: '#1F2937',
      rule: '#D6DBF5', divider: '#4338CA', align: 'left',
      nameSize: 40, titleSize: 22, headingSize: 20, layout: 'sidebar',
      highlight: '#4338CA', highlightBg: 'EEF0FF', sideBg: 'EEF2FF'
    },
    'fresher-tech': {
      font: 'Calibri', accent: '#059669', heading: '#047857',
      nameColor: '#0B1220', titleColor: '#059669', muted: '#4B5563', body: '#1F2937',
      rule: '#CDE9DF', divider: '#059669', align: 'left',
      nameSize: 42, titleSize: 23, headingSize: 20, layout: 'standard',
      highlight: '#059669', highlightBg: 'E8FAF4', mono: true
    },
    'fresher-hackathon': {
      font: 'Calibri', accent: '#7C3AED', heading: '#6D28D9',
      nameColor: '#2E1065', titleColor: '#D97706', muted: '#5B5570', body: '#1F2937',
      rule: '#E4D9FF', divider: '#7C3AED', align: 'left',
      nameSize: 46, titleSize: 24, headingSize: 21, layout: 'standard',
      highlight: '#7C3AED', highlightBg: 'F3EEFF'
    },
    'fresher-creative': {
      font: 'Calibri', accent: '#0D9488', heading: '#0F766E',
      nameColor: '#134E4A', titleColor: '#EA580C', muted: '#546276', body: '#243044',
      rule: '#FED7AA', divider: '#F97316', align: 'left', accentBar: true,
      nameSize: 44, titleSize: 24, headingSize: 21, layout: 'standard',
      highlight: '#0D9488', highlightBg: 'E6FFFA'
    },
    'fresher-exec': {
      font: 'Georgia', accent: '#F59E0B', heading: '#B45309',
      nameColor: '#FFFFFF', titleColor: '#FCD34D', muted: '#D7E0EC', body: '#243044',
      rule: '#E7D8B6', divider: '#F59E0B', align: 'left', band: '#172554',
      nameSize: 46, titleSize: 22, headingSize: 22, layout: 'standard',
      highlight: '#F59E0B', highlightBg: 'FEF3C7'
    }
  };

  /* 20 designs: 10 weighted for freshers + 10 for experienced professionals. */
  const THEMES = {
    modern: Object.assign({}, STYLE_THEMES.modern, { name: 'Modern', mode: 'experienced' }),
    classic: Object.assign({}, STYLE_THEMES.classic, { name: 'Classic', mode: 'experienced' }),
    minimal: Object.assign({}, STYLE_THEMES.minimal, { name: 'Minimal', mode: 'experienced' }),
    sidebar: Object.assign({}, STYLE_THEMES.sidebar, { name: 'Sidebar', mode: 'experienced' }),
    executive: Object.assign({}, STYLE_THEMES.executive, { name: 'Executive', mode: 'experienced' }),
    creative: Object.assign({}, STYLE_THEMES.creative, { name: 'Creative', mode: 'experienced' }),
    'modern-photo': Object.assign({}, STYLE_THEMES.modern, { name: 'Modern Photo', mode: 'experienced', tag: 'With photo', photoPos: 'header', cssTheme: 'modern' }),
    'classic-photo': Object.assign({}, STYLE_THEMES.classic, { name: 'Classic Photo', mode: 'experienced', tag: 'With photo', photoPos: 'header', cssTheme: 'classic' }),
    'sidebar-photo': Object.assign({}, STYLE_THEMES.sidebar, { name: 'Sidebar Photo', mode: 'experienced', tag: 'With photo', photoPos: 'sidebar', cssTheme: 'sidebar' }),
    'executive-photo': Object.assign({}, STYLE_THEMES.executive, { name: 'Executive Photo', mode: 'experienced', tag: 'With photo', photoPos: 'header', cssTheme: 'executive' }),

    'fresher-clean': Object.assign({}, STYLE_THEMES['fresher-clean'], { name: 'Fresher Clean', mode: 'fresher', cssTheme: 'fresher-clean' }),
    'fresher-classic': Object.assign({}, STYLE_THEMES['fresher-classic'], { name: 'Fresher Classic', mode: 'fresher', cssTheme: 'fresher-classic' }),
    'fresher-minimal': Object.assign({}, STYLE_THEMES['fresher-minimal'], { name: 'Fresher Minimal', mode: 'fresher', cssTheme: 'fresher-minimal' }),
    'fresher-sidebar': Object.assign({}, STYLE_THEMES['fresher-sidebar'], { name: 'Fresher Sidebar', mode: 'fresher', cssTheme: 'fresher-sidebar' }),
    'fresher-tech': Object.assign({}, STYLE_THEMES['fresher-tech'], { name: 'Fresher Tech', mode: 'fresher', cssTheme: 'fresher-tech' }),
    'fresher-hackathon': Object.assign({}, STYLE_THEMES['fresher-hackathon'], { name: 'Fresher Hackathon', mode: 'fresher', cssTheme: 'fresher-hackathon' }),
    'fresher-creative': Object.assign({}, STYLE_THEMES['fresher-creative'], { name: 'Fresher Creative', mode: 'fresher', cssTheme: 'fresher-creative' }),
    'fresher-photo-modern': Object.assign({}, STYLE_THEMES['fresher-clean'], { name: 'Fresher Photo', mode: 'fresher', tag: 'With photo', photoPos: 'header', cssTheme: 'fresher-clean' }),
    'fresher-photo-sidebar': Object.assign({}, STYLE_THEMES['fresher-sidebar'], { name: 'Fresher Photo Sidebar', mode: 'fresher', tag: 'With photo', photoPos: 'sidebar', cssTheme: 'fresher-sidebar' }),
    'fresher-photo-executive': Object.assign({}, STYLE_THEMES['fresher-exec'], { name: 'Fresher Photo Executive', mode: 'fresher', tag: 'With photo', photoPos: 'header', cssTheme: 'fresher-exec' })
  };

  /* Repeatable entry groups and their field labels. */
  const GROUP_FIELDS = {
    experience: ['title', 'company', 'dates', 'details'],
    internships: ['title', 'company', 'dates', 'details'],
    hackathons: ['title', 'company', 'dates', 'details'],
    projects: ['title', 'company', 'dates', 'details'],
    education: ['degree', 'school', 'dates', 'details']
  };
  const ALL_GROUPS = Object.keys(GROUP_FIELDS);
  const REPEAT_CONFIG = {
    experience: {
      listId: 'experience-list', singular: 'Job', titleField: 'title', orgField: 'company',
      primaryLabel: 'Job title', secondaryLabel: 'Company',
      primaryPlaceholder: 'Product Designer', secondaryPlaceholder: 'Northstar Software',
      datesPlaceholder: '2022 – Present',
      detailsLabel: 'What you did (one item per line)',
      detailsPlaceholder: 'Led a team of 3 designers.\nImproved checkout conversion by 20%.'
    },
    internships: {
      listId: 'internships-list', singular: 'Internship', titleField: 'title', orgField: 'company',
      primaryLabel: 'Role / domain', secondaryLabel: 'Company / organisation',
      primaryPlaceholder: 'Software Engineering Intern', secondaryPlaceholder: 'Zoho Corporation',
      datesPlaceholder: 'May 2025 – Jul 2025',
      detailsLabel: 'What you did (one item per line)',
      detailsPlaceholder: 'Built reusable React components.\nImproved test coverage from 62% to 88%.'
    },
    hackathons: {
      listId: 'hackathons-list', singular: 'Hackathon', titleField: 'title', orgField: 'company',
      primaryLabel: 'Hackathon / event', secondaryLabel: 'Result / role',
      primaryPlaceholder: 'HackNova 2025', secondaryPlaceholder: 'Winner — Best AI Project',
      datesPlaceholder: '2025',
      detailsLabel: 'What you built (one item per line)',
      detailsPlaceholder: 'Built a RAG assistant with a team of 4.\nWon Best AI Project among 120 teams.'
    },
    projects: {
      listId: 'projects-list', singular: 'Project', titleField: 'title', orgField: 'company',
      primaryLabel: 'Project name', secondaryLabel: 'Tech stack / tools',
      primaryPlaceholder: 'CampusConnect', secondaryPlaceholder: 'React, Node.js, MongoDB',
      datesPlaceholder: '2024 – Present',
      detailsLabel: 'What it does (one item per line)',
      detailsPlaceholder: 'Built a privacy-first resume builder.\nUsed by 500+ students.'
    },
    education: {
      listId: 'education-list', singular: 'Education', titleField: 'degree', orgField: 'school',
      primaryLabel: 'Degree / qualification', secondaryLabel: 'School / university',
      primaryPlaceholder: 'B.Tech in Computer Science', secondaryPlaceholder: 'Vellore Institute of Technology',
      datesPlaceholder: '2021 – 2025',
      detailsLabel: 'Notes (one item per line)',
      detailsPlaceholder: 'CGPA 8.9/10\nRelevant coursework: DBMS, OS, ML'
    }
  };

  function themeClasses(key) {
    const theme = THEMES[key] || THEMES['fresher-clean'];
    const base = theme.cssTheme || key.replace(/-photo$/, '');
    return 'resume-sheet theme-' + base + (theme.mode === 'fresher' ? ' is-fresher' : '') +
      (theme.photoPos ? ' theme-photo theme-photo-' + theme.photoPos : '');
  }

  /* ---------- Template customisation overrides (font / accent / alignment) ----------
     Used by the V2 template marketplace previews and when a template is applied to
     the builder. Overrides are stored in state.styleOverrides and affect the live
     preview, HTML export and DOCX export. */
  const OVERRIDE_FONTS = {
    'Calibri': 'Calibri, "Segoe UI", Arial, sans-serif',
    'Georgia': 'Georgia, "Times New Roman", serif',
    'Arial': 'Arial, Helvetica, sans-serif',
    'Cambria': 'Cambria, Georgia, serif',
    'Garamond': 'Garamond, Georgia, serif',
    'Segoe UI': '"Segoe UI", Calibri, Arial, sans-serif',
    'Trebuchet MS': '"Trebuchet MS", "Segoe UI", sans-serif'
  };

  function normalizeOverrides(o) {
    if (!o || typeof o !== 'object') return null;
    const out = {};
    if (typeof o.font === 'string' && OVERRIDE_FONTS[o.font]) out.font = o.font;
    if (typeof o.accent === 'string' && /^#[0-9a-f]{6}$/i.test(o.accent)) out.accent = o.accent.toLowerCase();
    if (o.align === 'left' || o.align === 'center') out.align = o.align;
    return Object.keys(out).length ? out : null;
  }

  function mixHex(hexA, hexB, weight) {
    const a = hex(hexA), b = hex(hexB), w = Math.max(0, Math.min(1, weight));
    let out = '';
    for (let i = 0; i < 3; i++) {
      const x = parseInt(a.slice(i * 2, i * 2 + 2), 16), y = parseInt(b.slice(i * 2, i * 2 + 2), 16);
      out += Math.round(x + (y - x) * w).toString(16).padStart(2, '0');
    }
    return out.toUpperCase();
  }

  function mergedTheme(design, overrides) {
    const base = THEMES[design] || THEMES['fresher-clean'];
    const o = normalizeOverrides(overrides);
    if (!o) return base;
    const theme = Object.assign({}, base);
    if (o.font) theme.font = o.font;
    if (o.accent) {
      theme.accent = o.accent;
      theme.heading = o.accent;
      theme.divider = o.accent;
      theme.highlight = o.accent;
      theme.highlightBg = mixHex(o.accent, '#ffffff', 0.9);
      if (String(base.titleColor).toLowerCase() === String(base.accent).toLowerCase()) theme.titleColor = o.accent;
    }
    if (o.align) theme.align = o.align;
    return theme;
  }

  /* Inline CSS custom properties for the .resume-sheet element (preview + template cards). */
  function overrideStyle(design, overrides) {
    const base = THEMES[design] || THEMES['fresher-clean'];
    const o = normalizeOverrides(overrides);
    if (!o) return '';
    const theme = mergedTheme(design, o);
    const decls = [];
    if (o.font) decls.push('--rs-font: ' + OVERRIDE_FONTS[o.font]);
    if (o.accent) {
      decls.push('--rs-accent: ' + o.accent, '--rs-heading: ' + o.accent, '--rs-divider: ' + o.accent, '--rs-highlight: ' + o.accent, '--rs-highlight-bg: #' + theme.highlightBg);
      if (String(base.titleColor).toLowerCase() === String(base.accent).toLowerCase()) decls.push('--rs-title: ' + o.accent);
    }
    if (o.align) decls.push('--rs-align: ' + o.align);
    return decls.join(';') + (decls.length ? ';' : '');
  }

  /* All resume-sheet styling lives here so preview, print and downloaded HTML match. */
  const RESUME_CSS = `
.resume-sheet {
  --rs-font: Calibri, "Segoe UI", Arial, sans-serif;
  --rs-accent: #2563EB; --rs-heading: #2563EB; --rs-name: #162033;
  --rs-title: #2563EB; --rs-muted: #546276; --rs-body: #243044;
  --rs-rule: #D6E1F0; --rs-divider: #2563EB; --rs-align: left;
  --rs-track: .09em; --rs-highlight: #2563EB; --rs-highlight-bg: #EFF6FF;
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

/* Fresher-track palettes */
.theme-fresher-clean { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #0284C7; --rs-heading: #0369A1; --rs-name: #0C1B2A; --rs-title: #0284C7; --rs-muted: #526377; --rs-body: #1E293B; --rs-rule: #D6E8F5; --rs-divider: #0284C7; --rs-align: left; --rs-highlight: #0284C7; --rs-highlight-bg: #EAF6FD; }
.theme-fresher-classic { --rs-font: Georgia, "Times New Roman", serif; --rs-accent: #1E3A5F; --rs-heading: #1E3A5F; --rs-name: #101B2D; --rs-title: #475569; --rs-muted: #526071; --rs-body: #1F2937; --rs-rule: #CBD5E1; --rs-divider: #1E3A5F; --rs-align: center; --rs-highlight: #1E3A5F; --rs-highlight-bg: #EDF2F8; }
.theme-fresher-minimal { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #57534E; --rs-heading: #3F3F46; --rs-name: #18181B; --rs-title: #71717A; --rs-muted: #71717A; --rs-body: #27272A; --rs-rule: #E4E4E7; --rs-divider: #A1A1AA; --rs-align: left; --rs-track: .15em; --rs-highlight: #57534E; --rs-highlight-bg: #F4F4F5; }
.theme-fresher-sidebar { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #4338CA; --rs-heading: #4338CA; --rs-name: #1E1B4B; --rs-title: #4338CA; --rs-muted: #4B5563; --rs-body: #1F2937; --rs-rule: #D6DBF5; --rs-divider: #4338CA; --rs-align: left; --rs-highlight: #4338CA; --rs-highlight-bg: #EEF0FF; }
.theme-fresher-tech { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #059669; --rs-heading: #047857; --rs-name: #0B1220; --rs-title: #059669; --rs-muted: #4B5563; --rs-body: #1F2937; --rs-rule: #CDE9DF; --rs-divider: #059669; --rs-align: left; --rs-highlight: #059669; --rs-highlight-bg: #E8FAF4; }
.theme-fresher-hackathon { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #7C3AED; --rs-heading: #6D28D9; --rs-name: #2E1065; --rs-title: #D97706; --rs-muted: #5B5570; --rs-body: #1F2937; --rs-rule: #E4D9FF; --rs-divider: #7C3AED; --rs-align: left; --rs-highlight: #7C3AED; --rs-highlight-bg: #F3EEFF; }
.theme-fresher-creative { --rs-font: Calibri, "Segoe UI", Arial, sans-serif; --rs-accent: #0D9488; --rs-heading: #0F766E; --rs-name: #134E4A; --rs-title: #EA580C; --rs-muted: #546276; --rs-body: #243044; --rs-rule: #FED7AA; --rs-divider: #F97316; --rs-align: left; --rs-highlight: #0D9488; --rs-highlight-bg: #E6FFFA; }
.theme-fresher-exec { --rs-font: Georgia, "Times New Roman", serif; --rs-accent: #F59E0B; --rs-heading: #B45309; --rs-name: #FFFFFF; --rs-title: #FCD34D; --rs-muted: #D7E0EC; --rs-body: #243044; --rs-rule: #E7D8B6; --rs-divider: #F59E0B; --rs-align: left; --rs-highlight: #F59E0B; --rs-highlight-bg: #FEF3C7; }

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

/* Fresher weighting: internships, hackathons and projects stand out */
.resume-section.sec-weight-high {
  background: var(--rs-highlight-bg);
  border-left: 3px solid var(--rs-highlight);
  border-radius: 6px;
  padding: 10px 13px 11px;
}
.resume-section.sec-weight-high h4 { color: var(--rs-highlight); border-bottom-color: transparent; padding-bottom: 3px; margin-bottom: 8px; }
.resume-section.sec-weight-medium { border-left: 3px solid var(--rs-rule); padding-left: 11px; }
.resume-section.sec-weight-medium h4 { padding-bottom: 4px; }
.is-fresher .resume-skills { display: flex; flex-wrap: wrap; gap: 5px 6px; }
.resume-skill {
  display: inline-block; font-size: 10.5px; font-weight: 600; line-height: 1.45;
  color: var(--rs-heading); background: var(--rs-highlight-bg);
  border: 1px solid var(--rs-rule); border-radius: 999px; padding: 1px 9px;
}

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

/* Fresher theme details */
.theme-fresher-classic .resume-contact span + span::before { color: #9ca3af; }
.theme-fresher-minimal .resume-divider { border-top-width: 1px; }
.theme-fresher-tech { border-top: 6px solid #059669; padding-top: 32px; }
.theme-fresher-tech .resume-section h4 { font-family: Consolas, "Courier New", monospace; letter-spacing: .08em; }
.theme-fresher-tech .resume-skill { border-radius: 4px; font-family: Consolas, "Courier New", monospace; font-size: 10px; }
.theme-fresher-tech .resume-item-title { color: #0B1220; }
.theme-fresher-hackathon .resume-header { border-bottom: 3px solid #7C3AED; padding-bottom: 10px; }
.theme-fresher-hackathon .resume-header { margin-bottom: 16px; }
.theme-fresher-hackathon .resume-divider { display: none; }
.theme-fresher-sidebar .rs-side { background: #EEF2FF; }
.theme-fresher-creative { border-left: 6px solid #0D9488; }
.theme-fresher-creative .resume-section h4 { border-left: 3px solid #0D9488; padding-left: 8px; border-bottom-color: #FED7AA; }
.theme-fresher-creative .resume-item-title { color: #134E4A; }
.theme-fresher-exec .resume-header { background: #172554; margin: -40px -44px 22px; padding: 34px 44px; }
.theme-fresher-exec .resume-contact { color: #D7E0EC; }
.theme-fresher-exec .resume-contact span + span::before { color: #7c8ba3; }
.theme-fresher-exec .resume-item-title { color: #172554; }
.theme-fresher-exec.theme-photo-header .resume-photo { border-radius: 8px; border: 2px solid #FCD34D; }
.theme-fresher-exec.theme-photo-header .resume-photo-placeholder { border-radius: 8px; border-color: #FCD34D; color: #d7e0ec; background: #23306b; }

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
.theme-fresher-sidebar.theme-photo-sidebar .rs-side .resume-photo { border-color: #4338CA; }
.theme-fresher-sidebar.theme-photo-sidebar .rs-side .resume-photo-placeholder { border-color: #4338CA; }
.theme-photo-sidebar .rs-side .resume-section h4 { text-align: left; }
.theme-photo-sidebar .rs-side .resume-contact span { text-align: left; }

@media (max-width: 640px) {
  .resume-sheet { padding: 24px 20px; min-height: 0; }
  .theme-executive .resume-header { margin: -24px -20px 20px; padding: 24px 20px; }
  .theme-fresher-exec .resume-header { margin: -24px -20px 20px; padding: 24px 20px; }
  .theme-fresher-tech { padding-top: 22px; }
  .theme-sidebar .rs-two-col { grid-template-columns: 1fr; }
  .resume-item-head { flex-direction: column; gap: 0; }
  .resume-item-meta { white-space: normal; }
  .resume-photo, .resume-photo-placeholder { width: 64px; height: 64px; }
}

@page { size: A4; margin: 14mm 15mm; }
@media print {
  .resume-sheet { border: none !important; box-shadow: none !important; padding: 0 !important; min-height: 0 !important; font-size: 10.5pt !important; line-height: 1.45 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .theme-executive .resume-header { margin: 0 0 20px !important; padding: 22px 24px !important; }
  .theme-fresher-exec .resume-header { margin: 0 0 20px !important; padding: 22px 24px !important; }
  .theme-creative, .theme-fresher-creative { border-left: none !important; }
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

  function emptyItem(group) {
    return group === 'education'
      ? { degree: '', school: '', dates: '', details: '' }
      : { title: '', company: '', dates: '', details: '' };
  }

  const emptyState = () => {
    const s = {
      design: 'fresher-clean', photo: '',
      fullName: '', jobTitle: '', email: '', phone: '', location: '', website: '',
      summary: '', skills: '', extras: '', languages: '',
      styleOverrides: null, customSections: [], sectionOrder: []
    };
    ALL_GROUPS.forEach(group => { s[group] = [emptyItem(group)]; });
    return s;
  };

  /* Custom sections: user-defined blocks (title + one bullet per line). */
  function newCustomSection(title, content) {
    return {
      id: 'cs-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      title: str(title).slice(0, 80),
      content: str(content).slice(0, 1500)
    };
  }

  function sanitizeSectionOrder(order, customSections) {
    if (!Array.isArray(order)) return [];
    const customKeys = (customSections || []).map(c => 'custom:' + c.id);
    const seen = {};
    const out = [];
    order.slice(0, 40).forEach(k => {
      if (typeof k !== 'string' || !SECTION_KEY_RE.test(k) || seen[k]) return;
      if (k.indexOf('custom:') === 0 && customKeys.indexOf(k) === -1) return;
      seen[k] = true;
      out.push(k);
    });
    return out;
  }

  /* Realistic fresher example: internships, hackathons and projects carry the page. */
  const sampleFresherState = () => ({
    design: 'fresher-clean', photo: '',
    fullName: 'Aarav Mehta',
    jobTitle: 'Computer Science Graduate · Aspiring Software Engineer',
    email: 'aarav.mehta@email.com',
    phone: '+91 98765 43210',
    location: 'Bengaluru, India',
    website: 'github.com/aaravmehta',
    summary: 'Final-year Computer Science graduate with two internships and a national hackathon win. I build accessible web applications with React and Node.js, and enjoy turning rough ideas into working prototypes with cross-functional teams.',
    skills: 'JavaScript, React, Node.js, Python, SQL, Git, REST APIs, Docker, Problem solving',
    extras: 'Google Cloud Associate Cloud Engineer (2025)\nMeta Front-End Developer Professional Certificate (2024)\nSmart India Hackathon — National Winner (2024)',
    languages: 'English, Hindi, Telugu',
    experience: [emptyItem('experience')],
    internships: [
      {
        title: 'Software Engineering Intern',
        company: 'Zoho Corporation',
        dates: 'May 2025 – Jul 2025',
        details: 'Built reusable React components for an internal analytics dashboard used by 300+ support agents.\nWrote API integration tests and raised coverage from 62% to 88%.\nCut initial dashboard load time by 28% with code-splitting and lazy loading.'
      },
      {
        title: 'Web Development Intern',
        company: 'Nexa Labs',
        dates: 'Dec 2024 – Feb 2025',
        details: 'Developed responsive marketing pages with HTML, CSS and JavaScript for three product launches.\nPartnered with designers to improve accessibility to WCAG AA across the marketing site.'
      }
    ],
    hackathons: [
      {
        title: 'Smart India Hackathon 2024',
        company: 'National Winner — Best Civic Tech Solution',
        dates: 'Dec 2024',
        details: 'Led a team of 4 to build a multilingual grievance portal for municipal services.\nWon first place among 180+ teams for usability and offline-first design.'
      },
      {
        title: 'HackNova 2025',
        company: 'Runner-up — Best AI Project',
        dates: 'Mar 2025',
        details: 'Built a retrieval-augmented study assistant with Python and a vector database in 36 hours.'
      }
    ],
    projects: [
      {
        title: 'CampusConnect',
        company: 'React, Node.js, MongoDB',
        dates: '2024 – Present',
        details: 'Built a student club and event platform with role-based access and real-time notifications.\nAdopted by 6 campus clubs and 500+ active student users.'
      },
      {
        title: 'SpendWise',
        company: 'Python, Flask, SQLite, Chart.js',
        dates: '2024',
        details: 'Created a personal finance tracker that categorises expenses and visualises monthly spending.\nOpen-sourced on GitHub with setup docs and unit tests.'
      }
    ],
    education: [
      {
        degree: 'B.Tech in Computer Science and Engineering',
        school: 'Vellore Institute of Technology',
        dates: '2021 – 2025',
        details: 'CGPA 8.9/10\nRelevant coursework: Data Structures, DBMS, Operating Systems, Machine Learning'
      }
    ]
  });

  const sampleState = () => ({
    design: 'modern', photo: '',
    internships: [emptyItem('internships')],
    hackathons: [emptyItem('hackathons')],
    projects: [emptyItem('projects')],
    fullName: 'Alex Morgan',
    jobTitle: 'Product Designer',
    email: 'alex.morgan@email.com',
    phone: '+1 (555) 234-5678',
    location: 'Austin, TX',
    website: 'linkedin.com/in/alexmorgan',
    summary: 'Product designer with 5+ years of experience turning complex workflows into simple, accessible interfaces. Comfortable working closely with engineering and product teams from discovery through launch.',
    skills: 'UI design, Figma, Design systems, User research, Prototyping, HTML & CSS, Accessibility',
    extras: 'Google UX Design Certificate (2023)\nFigma Advanced Prototyping — certified (2022)',
    languages: 'English, Spanish',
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
      if (raw) return normalize(JSON.parse(raw));
      for (let i = 0; i < LEGACY_KEYS.length; i++) {
        const old = localStorage.getItem(LEGACY_KEYS[i]);
        if (old) return normalize(JSON.parse(old));
      }
      return emptyState();
    } catch (e) {
      return emptyState();
    }
  }

  function normalize(saved) {
    const base = emptyState();
    if (!saved || typeof saved !== 'object') return base;
    if (THEMES[saved.design]) base.design = saved.design;
    base.styleOverrides = normalizeOverrides(saved.styleOverrides);
    if (typeof saved.photo === 'string' && /^data:image\/png;base64,/.test(saved.photo)) base.photo = saved.photo;
    TEXT_FIELDS.forEach(k => { if (typeof saved[k] === 'string') base[k] = saved[k]; });
    ALL_GROUPS.forEach(group => {
      if (Array.isArray(saved[group]) && saved[group].length) {
        base[group] = saved[group].slice(0, 20).map(item => {
          const out = emptyItem(group);
          GROUP_FIELDS[group].forEach(f => { out[f] = str(item && item[f]); });
          return out;
        });
      }
    });
    if (Array.isArray(saved.customSections)) {
      const usedIds = {};
      base.customSections = saved.customSections.slice(0, MAX_CUSTOM_SECTIONS).map((item, i) => {
        const src = item && typeof item === 'object' ? item : {};
        let id = (typeof src.id === 'string' && /^[a-z0-9-]{1,40}$/.test(src.id)) ? src.id : 'cs-' + (i + 1);
        while (usedIds[id]) id = id + '-' + i;
        usedIds[id] = true;
        return { id: id, title: str(src.title).slice(0, 80), content: str(src.content).slice(0, 1500) };
      });
    }
    base.sectionOrder = sanitizeSectionOrder(saved.sectionOrder, base.customSections);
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
    if (state.photo) return false;
    if (!TEXT_FIELDS.every(k => !state[k].trim())) return false;
    if (state.customSections.some(c => c.title.trim() || c.content.trim())) return false;
    return ALL_GROUPS.every(group => state[group].every(item => GROUP_FIELDS[group].every(f => !item[f].trim())));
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
    const cfg = REPEAT_CONFIG[group];
    const container = document.getElementById(cfg.listId);
    if (!container) return;
    container.innerHTML = state[group].map((item, i) => `
      <div class="repeat-card" data-group="${group}" data-index="${i}">
        <div class="repeat-card-head">
          <span class="repeat-card-title">${cfg.singular} ${i + 1}</span>
          <button type="button" class="btn-danger" data-remove="${group}" data-index="${i}" aria-label="Remove ${cfg.singular.toLowerCase()} ${i + 1}">Remove</button>
        </div>
        <div class="field">
          <label for="${group}-${i}-primary">${esc(cfg.primaryLabel)}</label>
          <input id="${group}-${i}-primary" type="text" data-field="${cfg.titleField}" value="${esc(item[cfg.titleField])}" placeholder="${esc(cfg.primaryPlaceholder)}">
        </div>
        <div class="field">
          <label for="${group}-${i}-secondary">${esc(cfg.secondaryLabel)}</label>
          <input id="${group}-${i}-secondary" type="text" data-field="${cfg.orgField}" value="${esc(item[cfg.orgField])}" placeholder="${esc(cfg.secondaryPlaceholder)}">
        </div>
        <div class="field">
          <label for="${group}-${i}-dates">Dates</label>
          <input id="${group}-${i}-dates" type="text" data-field="dates" value="${esc(item.dates)}" placeholder="${esc(cfg.datesPlaceholder || '2024 – Present')}">
        </div>
        <div class="field">
          <label for="${group}-${i}-details">${esc(cfg.detailsLabel)}</label>
          <textarea id="${group}-${i}-details" rows="3" data-field="details" placeholder="${esc(cfg.detailsPlaceholder)}">${esc(item.details)}</textarea>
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

  const SECTION_LABELS = {
    summary: 'Professional summary', experience: 'Work experience', internships: 'Internships',
    hackathons: 'Hackathons & achievements', projects: 'Projects', education: 'Education',
    skills: 'Skills', languages: 'Languages', extras: 'Certifications & extras'
  };

  function sectionLabel(key) {
    if (SECTION_LABELS[key]) return SECTION_LABELS[key];
    if (key.indexOf('custom:') === 0) {
      const id = key.slice(7);
      const cs = state.customSections.filter(c => c.id === id)[0];
      return (cs && cs.title.trim()) || 'Custom section';
    }
    return key;
  }

  function renderCustomSections() {
    const container = document.getElementById('custom-sections-list');
    if (!container) return;
    if (!state.customSections.length) {
      container.innerHTML = '<p class="hint custom-empty">No custom sections yet. Add one for publications, volunteering, patents, coursework or anything else.</p>';
      return;
    }
    container.innerHTML = state.customSections.map((cs, i) => `
      <div class="repeat-card custom-section-card" data-custom-id="${esc(cs.id)}">
        <div class="repeat-card-head">
          <span class="repeat-card-title">Custom section ${i + 1}</span>
          <button type="button" class="btn-danger" data-remove-custom="${esc(cs.id)}" aria-label="Remove custom section ${i + 1}">Remove</button>
        </div>
        <div class="field">
          <label for="cs-${esc(cs.id)}-title">Section title</label>
          <input id="cs-${esc(cs.id)}-title" type="text" data-cs-field="title" maxlength="80" value="${esc(cs.title)}" placeholder="Publications">
        </div>
        <div class="field">
          <label for="cs-${esc(cs.id)}-content">Items (one per line)</label>
          <textarea id="cs-${esc(cs.id)}-content" rows="3" data-cs-field="content" maxlength="1500" placeholder="Paper title — Journal / Conference, Year">${esc(cs.content)}</textarea>
        </div>
      </div>`).join('');
  }

  function renderSectionOrder() {
    const list = document.getElementById('section-order-list');
    if (!list) return;
    const keys = effectiveSectionOrder();
    list.innerHTML = keys.map((key, i) => `
      <li class="section-order-row" draggable="true" data-section-key="${esc(key)}">
        <span class="section-drag" aria-hidden="true">⋮⋮</span>
        <span class="section-order-label">${esc(sectionLabel(key))}</span>
        <span class="section-order-actions">
          <button type="button" class="section-move" data-move-section="${esc(key)}" data-dir="-1" aria-label="Move ${esc(sectionLabel(key))} up" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="section-move" data-move-section="${esc(key)}" data-dir="1" aria-label="Move ${esc(sectionLabel(key))} down" ${i === keys.length - 1 ? 'disabled' : ''}>↓</button>
        </span>
      </li>`).join('');
    list.dataset.order = keys.join('|');
  }

  function moveSection(key, dir) {
    const keys = effectiveSectionOrder();
    const i = keys.indexOf(key);
    const j = i + dir;
    if (i === -1 || j < 0 || j >= keys.length) return;
    keys[i] = keys[j];
    keys[j] = key;
    state.sectionOrder = keys;
    renderSectionOrder();
    renderPreview();
    scheduleSave();
  }

  function reorderSection(dragKey, targetKey, after) {
    if (!dragKey || !targetKey || dragKey === targetKey) return;
    const keys = effectiveSectionOrder().filter(k => k !== dragKey);
    let idx = keys.indexOf(targetKey);
    if (idx === -1) return;
    if (after) idx += 1;
    keys.splice(idx, 0, dragKey);
    state.sectionOrder = keys;
    renderSectionOrder();
    renderPreview();
    scheduleSave();
  }

  function initSectionOrderDnD() {
    const list = document.getElementById('section-order-list');
    if (!list) return;
    let dragKey = null;
    const clearMarks = () => {
      Array.prototype.forEach.call(list.querySelectorAll('.section-order-row'), row => {
        row.classList.remove('is-dragging', 'is-drop-before', 'is-drop-after');
      });
    };
    list.addEventListener('dragstart', e => {
      const row = e.target.closest && e.target.closest('.section-order-row');
      if (!row) return;
      dragKey = row.dataset.sectionKey;
      row.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragKey); } catch (err) { /* ignore */ }
      }
    });
    list.addEventListener('dragover', e => {
      const row = e.target.closest && e.target.closest('.section-order-row');
      if (!row || !dragKey) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      const rect = row.getBoundingClientRect();
      const after = e.clientY > rect.top + rect.height / 2;
      Array.prototype.forEach.call(list.querySelectorAll('.section-order-row'), r => {
        if (r !== row) r.classList.remove('is-drop-before', 'is-drop-after');
      });
      if (row.dataset.sectionKey !== dragKey) {
        row.classList.toggle('is-drop-after', after);
        row.classList.toggle('is-drop-before', !after);
      }
    });
    list.addEventListener('drop', e => {
      const row = e.target.closest && e.target.closest('.section-order-row');
      if (!row || !dragKey) return;
      e.preventDefault();
      const rect = row.getBoundingClientRect();
      const after = e.clientY > rect.top + rect.height / 2;
      const target = row.dataset.sectionKey;
      const dragged = dragKey;
      dragKey = null;
      clearMarks();
      reorderSection(dragged, target, after);
    });
    list.addEventListener('dragend', () => { dragKey = null; clearMarks(); });
  }

  function renderStyleControls() {
    const fontSel = document.getElementById('style-font');
    const accentInput = document.getElementById('style-accent');
    const alignSel = document.getElementById('style-align');
    const resetBtn = document.getElementById('style-reset');
    const base = THEMES[state.design] || THEMES['fresher-clean'];
    const o = normalizeOverrides(state.styleOverrides) || {};
    if (fontSel) fontSel.value = o.font || '';
    if (accentInput) accentInput.value = (o.accent || base.accent || '#2563eb').toLowerCase();
    if (alignSel) alignSel.value = o.align || '';
    if (resetBtn) resetBtn.disabled = !normalizeOverrides(state.styleOverrides);
  }

  function renderForm() {
    setStaticInputs();
    ALL_GROUPS.forEach(renderRepeatList);
    renderCustomSections();
    renderSectionOrder();
    renderStyleControls();
    renderPhotoField();
  }

  /* Show the fields that matter for the selected track (fresher vs experienced). */
  function updateModeUi() {
    const theme = THEMES[state.design] || THEMES['fresher-clean'];
    const fresher = theme.mode === 'fresher';
    const fresherFields = document.getElementById('fresher-fields');
    const expSection = document.getElementById('experience-section');
    if (fresherFields) fresherFields.hidden = !fresher;
    if (expSection) expSection.hidden = fresher;
    const banner = document.getElementById('mode-banner');
    if (banner) {
      banner.dataset.mode = fresher ? 'fresher' : 'experienced';
      const icon = document.getElementById('mode-banner-icon');
      const title = document.getElementById('mode-banner-title');
      const text = document.getElementById('mode-banner-text');
      if (icon) icon.textContent = fresher ? '🌱' : '💼';
      if (title) title.textContent = fresher ? 'Fresher mode' : 'Experienced mode';
      if (text) text.textContent = fresher
        ? 'Internships, hackathons and projects are weighted as high-impact sections and placed above the rest.'
        : 'Work experience leads the page and carries the most weight in your Resume health score.';
    }
    const sampleBtn = document.getElementById('load-sample');
    if (sampleBtn) sampleBtn.textContent = fresher ? 'Load fresher example' : 'Load experienced example';
    const photoNotice = document.getElementById('photo-notice');
    if (photoNotice) photoNotice.hidden = !(state.photo && !theme.photoPos);
    renderSectionOrder();
  }

  /* ---------- Shared content model ---------- */

  function titleItems(group) {
    return state[group].map(item => ({
      heading: [item.title.trim(), item.company.trim()].filter(Boolean).join(' — '),
      dates: item.dates.trim(),
      bullets: bulletLines(item.details)
    })).filter(x => x.heading || x.dates || x.bullets.length);
  }

  function resumeContent(themeOverride) {
    const theme = themeOverride || THEMES[state.design] || THEMES['fresher-clean'];
    const fresher = theme.mode === 'fresher';
    const contact = [state.email, state.phone, state.location, state.website].map(s => s.trim()).filter(Boolean);
    const summary = state.summary.trim();
    const skills = state.skills.split(',').map(s => s.trim()).filter(Boolean);
    const extras = bulletLines(state.extras);

    const education = state.education.map(item => ({
      heading: [item.degree.trim(), item.school.trim()].filter(Boolean).join(' — '),
      dates: item.dates.trim(),
      bullets: bulletLines(item.details)
    })).filter(x => x.heading || x.dates || x.bullets.length);

    const sections = [];
    if (summary) sections.push({ key: 'summary', title: 'Professional Summary', type: 'summary', text: summary });

    if (fresher) {
      /* High-weightage fresher sections: internships and hackathons first, then projects. */
      const internships = titleItems('internships');
      const hackathons = titleItems('hackathons');
      const projects = titleItems('projects');
      if (internships.length) sections.push({ key: 'internships', title: 'Internships', type: 'items', items: internships, weight: 'high' });
      if (hackathons.length) sections.push({ key: 'hackathons', title: 'Hackathons & Achievements', type: 'items', items: hackathons, weight: 'high' });
      if (projects.length) sections.push({ key: 'projects', title: 'Projects', type: 'items', items: projects, weight: 'medium' });
    } else {
      const experience = titleItems('experience');
      if (experience.length) sections.push({ key: 'experience', title: 'Work Experience', type: 'items', items: experience });
    }

    if (education.length) sections.push({ key: 'education', title: 'Education', type: 'items', items: education });
    if (skills.length) sections.push({ key: 'skills', title: 'Skills', type: 'skills', items: skills });
    const languages = state.languages.split(',').map(s => s.trim()).filter(Boolean);
    if (languages.length) sections.push({ key: 'languages', title: 'Languages', type: 'skills', items: languages });
    if (extras.length) sections.push({
      key: 'extras',
      title: fresher ? 'Certifications & Achievements' : 'Certifications & Extras',
      type: 'bullets', items: extras
    });
    /* User-defined sections: kept only when they have a title and at least one line. */
    state.customSections.forEach(cs => {
      const title = cs.title.trim();
      const items = bulletLines(cs.content);
      if (!title || !items.length) return;
      sections.push({ key: 'custom:' + cs.id, title: title.slice(0, 80), type: 'bullets', items: items, custom: true });
    });

    const ordered = applySectionOrder(sections, state.sectionOrder);
    return { name: state.fullName.trim(), jobTitle: state.jobTitle.trim(), contact, sections: ordered, fresher };
  }

  /* Sort visible sections by the user's saved order. Sections without a position keep
     their natural order, after the ones that have one. */
  function applySectionOrder(sections, order) {
    if (!Array.isArray(order) || !order.length) return sections;
    const pos = key => { const i = order.indexOf(key); return i === -1 ? 100000 : i; };
    return sections.map((sec, i) => ({ sec, i }))
      .sort((a, b) => (pos(a.sec.key) - pos(b.sec.key)) || (a.i - b.i))
      .map(x => x.sec);
  }

  /* The order shown in the editor: the user's saved order first, then any section
     that applies to the current track but has not been positioned yet. */
  function defaultSectionKeys() {
    const fresher = (THEMES[state.design] || THEMES['fresher-clean']).mode === 'fresher';
    return fresher
      ? ['summary', 'internships', 'hackathons', 'projects', 'education', 'skills', 'languages', 'extras']
      : ['summary', 'experience', 'education', 'skills', 'languages', 'extras'];
  }

  function effectiveSectionOrder() {
    const all = defaultSectionKeys().concat(state.customSections.map(cs => 'custom:' + cs.id));
    const stored = (state.sectionOrder || []).filter(k => all.indexOf(k) !== -1);
    return stored.concat(all.filter(k => stored.indexOf(k) === -1));
  }

  /* ---------- Shared HTML markup for preview and HTML export ---------- */

  function sectionHtml(sec, fresher) {
    const cls = ['resume-section', 'sec-' + sec.key];
    if (sec.weight) cls.push('sec-weight-' + sec.weight);
    let html = `<section class="${cls.join(' ')}"><h4>${esc(sec.title)}</h4>`;
    if (sec.type === 'summary') {
      html += `<p class="resume-summary">${esc(sec.text)}</p>`;
    } else if (sec.type === 'skills') {
      if (fresher) {
        html += `<div class="resume-skills">${sec.items.map(x => `<span class="resume-skill">${esc(x)}</span>`).join('')}</div>`;
      } else {
        html += `<p class="resume-skills">${sec.items.map(esc).join(' &bull; ')}</p>`;
      }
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
    const fresher = theme.mode === 'fresher';
    const render = sec => sectionHtml(sec, fresher);
    if (theme.layout === 'sidebar') {
      const sideKeys = fresher ? ['education', 'skills', 'extras'] : ['skills', 'extras'];
      const side = c.sections.filter(s => sideKeys.includes(s.key));
      const main = c.sections.filter(s => !sideKeys.includes(s.key));
      const contactHtml = c.contact.length
        ? `<section class="resume-section"><h4>Contact</h4><p class="resume-contact">${c.contact.map(x => `<span>${esc(x)}</span>`).join('')}</p></section>`
        : '';
      const sidePhoto = theme.photoPos === 'sidebar' ? photoHtml(showPlaceholder) : '';
      return `<div class="rs-two-col"><aside class="rs-side">${sidePhoto}${contactHtml}${side.map(render).join('')}</aside>` +
        `<div class="rs-main">${headerHtml(c, theme, showPlaceholder)}${main.map(render).join('')}</div></div>`;
    }
    return headerHtml(c, theme, showPlaceholder) + c.sections.map(render).join('');
  }

  /* Live Resume health score. Fresher resumes are weighted toward internships, hackathons and projects. */
  function updateHealth() {
    const theme = THEMES[state.design] || THEMES['fresher-clean'];
    const fresher = theme.mode === 'fresher';
    const weights = fresher
      ? { fullName: 10, jobTitle: 7, email: 8, phone: 4, location: 4, website: 3, summary: 10, skills: 8, extras: 5, education: 8, internships: 12, hackathons: 12, projects: 9 }
      : { fullName: 10, jobTitle: 7, email: 8, phone: 4, location: 4, website: 3, summary: 10, skills: 8, extras: 5, education: 8, experience: 27 };
    let earned = 0;
    let total = 0;
    Object.keys(weights).forEach(key => {
      total += weights[key];
      if (GROUP_FIELDS[key]) {
        const filled = state[key].some(item => GROUP_FIELDS[key].some(f => item[f].trim()));
        if (filled) earned += weights[key];
      } else if (state[key].trim()) {
        earned += weights[key];
      }
    });
    if (theme.photoPos) {
      total += 6;
      if (state.photo) earned += 6;
    }
    const score = total ? Math.round((earned / total) * 100) : 0;
    const meter = document.getElementById('health-meter');
    if (!meter) return;
    const level = score >= 85 ? 'high' : score >= 60 ? 'good' : score >= 30 ? 'mid' : 'low';
    meter.dataset.level = level;
    meter.title = 'Resume health ' + score + '% — weighted toward ' +
      (fresher ? 'internships, hackathons, projects and other essentials for freshers.' : 'work experience and other essentials for experienced professionals.');
    const fill = document.getElementById('health-fill');
    if (fill) fill.style.width = score + '%';
    const scoreEl = document.getElementById('health-score');
    if (scoreEl) scoreEl.textContent = score + '%';
    const labelEl = document.getElementById('health-label');
    if (labelEl) {
      labelEl.textContent = score >= 85 ? 'Strong resume' : score >= 60 ? 'Good progress' : score >= 30 ? 'Getting there' : 'Resume health';
    }
  }

  function renderPreview() {
    const target = document.getElementById('resume-preview');
    const theme = mergedTheme(state.design, state.styleOverrides);
    target.className = themeClasses(state.design);
    target.setAttribute('style', overrideStyle(state.design, state.styleOverrides));
    updateHealth();
    if (isBlank() && !(theme.photoPos && !state.photo)) {
      target.innerHTML = '<p class="resume-empty" style="text-align:center;margin-top:120px;">Your resume preview will appear here as you type.<br><br>Or click <strong>Load ' +
        (theme.mode === 'fresher' ? 'fresher' : 'experienced') + ' example</strong> to see a finished resume.</p>';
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
    renderStyleControls();
    updateModeUi();
    renderPhotoField();
  }

  function selectDesign(design, overrides) {
    if (!THEMES[design]) return false;
    const prevDesign = state.design;
    state.design = design;
    if (overrides !== undefined) state.styleOverrides = normalizeOverrides(overrides);
    else if (prevDesign !== design) state.styleOverrides = null;
    updateDesignUi();
    renderPreview();
    scheduleSave();
    return true;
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
    /* OOXML requires a fixed child order inside w:pPr: pBdr, shd, spacing, ind, jc. */
    let ppr = '<w:pPr>';
    if (opts.border || opts.leftBar) {
      ppr += '<w:pBdr>';
      if (opts.border) ppr += `<w:bottom w:val="single" w:sz="${opts.border.sz || 6}" w:space="4" w:color="${opts.border.color}"/>`;
      if (opts.leftBar) ppr += `<w:left w:val="single" w:sz="18" w:space="8" w:color="${opts.leftBar}"/>`;
      ppr += '</w:pBdr>';
    }
    if (opts.shd) ppr += `<w:shd w:val="clear" w:fill="${opts.shd}"/>`;
    if (opts.spacing) ppr += `<w:spacing ${opts.spacing}/>`;
    if (opts.indent) ppr += `<w:ind w:left="${opts.indent}" w:hanging="${opts.indent}"/>`;
    if (opts.align) ppr += `<w:jc w:val="${opts.align}"/>`;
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
    /* Fresher weighting carries into Word: highlighted high-impact headings with an accent bar. */
    if (!inSidebar && sec.weight === 'high') {
      headOpts.shd = hex(theme.highlightBg || 'EAF6FD');
      headOpts.color = hex(theme.highlight || theme.accent);
      headOpts.leftBar = hex(theme.highlight || theme.accent);
      headOpts.spacing = 'before="120" after="140"';
    } else if (!inSidebar && sec.weight === 'medium') {
      headOpts.leftBar = hex(theme.accent);
    }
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
      const sideKeys = theme.mode === 'fresher' ? ['education', 'skills', 'extras'] : ['skills', 'extras'];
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
        `<w:tr><w:tc><w:tcPr><w:tcW w:w="2700" w:type="dxa"/><w:shd w:val="clear" w:fill="${hex(theme.sideBg || 'F1F5FB')}"/></w:tcPr>${left}</w:tc>` +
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
    const overrides = overrideStyle(state.design, state.styleOverrides);
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(c.name || 'My Resume')} — Resume (${esc(theme.name)} design)</title>
<style>
body{margin:0;background:#eef2f7;font-family:Arial,sans-serif;color:#243044;padding:32px 16px}
.resume-sheet{max-width:820px;margin:0 auto}
@media print{body{background:#fff;padding:0}.resume-sheet{max-width:none}}
${RESUME_CSS}
${overrides ? '.resume-sheet{' + overrides + '}' : ''}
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
    const csCard = el.closest('.custom-section-card');
    if (csCard && el.dataset.csField) {
      const item = state.customSections.filter(c => c.id === csCard.dataset.customId)[0];
      if (item) {
        item[el.dataset.csField] = el.value;
        renderSectionOrder();
        updateAll();
      }
      return;
    }
    const card = el.closest('.repeat-card');
    if (card && el.dataset.field) {
      state[card.dataset.group][Number(card.dataset.index)][el.dataset.field] = el.value;
      updateAll();
    }
  });

  form.addEventListener('click', e => {
    const removeCustom = e.target.closest('[data-remove-custom]');
    if (removeCustom) {
      const id = removeCustom.dataset.removeCustom;
      state.customSections = state.customSections.filter(c => c.id !== id);
      state.sectionOrder = (state.sectionOrder || []).filter(k => k !== 'custom:' + id);
      renderCustomSections();
      renderSectionOrder();
      updateAll();
      return;
    }
    const moveBtn = e.target.closest('[data-move-section]');
    if (moveBtn) {
      moveSection(moveBtn.dataset.moveSection, Number(moveBtn.dataset.dir));
      return;
    }
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    const group = btn.dataset.remove;
    if (!state[group]) return;
    const index = Number(btn.dataset.index);
    state[group].splice(index, 1);
    if (!state[group].length) state[group].push(emptyItem(group));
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

  function addRepeatItem(group) {
    const cfg = REPEAT_CONFIG[group];
    if (!cfg) return;
    state[group].push(emptyItem(group));
    renderRepeatList(group);
    const inputs = document.querySelectorAll('#' + cfg.listId + ' .repeat-card:last-child input');
    if (inputs[0]) inputs[0].focus();
    scheduleSave();
  }

  [
    ['add-experience', 'experience'],
    ['add-internship', 'internships'],
    ['add-hackathon', 'hackathons'],
    ['add-project', 'projects'],
    ['add-education', 'education']
  ].forEach(pair => {
    const btn = document.getElementById(pair[0]);
    if (btn) btn.addEventListener('click', () => addRepeatItem(pair[1]));
  });

  const addCustomBtn = document.getElementById('add-custom-section');
  if (addCustomBtn) {
    addCustomBtn.addEventListener('click', () => {
      if (state.customSections.length >= MAX_CUSTOM_SECTIONS) {
        showToast('You can add up to ' + MAX_CUSTOM_SECTIONS + ' custom sections.', 3600);
        return;
      }
      state.customSections.push(newCustomSection('', ''));
      renderCustomSections();
      renderSectionOrder();
      const inputs = document.querySelectorAll('#custom-sections-list .custom-section-card:last-child input');
      if (inputs[0]) inputs[0].focus();
      scheduleSave();
    });
  }

  /* Style customisation: font, accent colour and header alignment are saved as
     state.styleOverrides and applied to preview, HTML and DOCX exports. */
  function setStyleOverride(patch) {
    const next = Object.assign({}, normalizeOverrides(state.styleOverrides) || {}, patch);
    state.styleOverrides = normalizeOverrides(next);
    renderStyleControls();
    renderPreview();
    scheduleSave();
  }

  const styleFontSel = document.getElementById('style-font');
  if (styleFontSel) styleFontSel.addEventListener('change', e => setStyleOverride({ font: e.target.value }));
  const styleAccentInput = document.getElementById('style-accent');
  if (styleAccentInput) styleAccentInput.addEventListener('input', e => setStyleOverride({ accent: e.target.value }));
  const styleAlignSel = document.getElementById('style-align');
  if (styleAlignSel) styleAlignSel.addEventListener('change', e => setStyleOverride({ align: e.target.value }));
  const styleResetBtn = document.getElementById('style-reset');
  if (styleResetBtn) styleResetBtn.addEventListener('click', () => {
    state.styleOverrides = null;
    renderStyleControls();
    renderPreview();
    scheduleSave();
  });
  initSectionOrderDnD();

  document.querySelectorAll('.design-card').forEach(card => {
    card.addEventListener('click', () => {
      selectDesign(card.dataset.design);
      document.getElementById('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ---------- Gallery filter (All / Fresher / Experienced / With photo) ----------
     Track and photo are derived from each card's data-design id, so the filter
     never drifts out of sync with the 20 designs. Runs before initIntro() so the
     gallery cards can join the scroll-reveal pass. */
  function initGalleryFilter() {
    const buttons = Array.prototype.slice.call(document.querySelectorAll('.filter-btn'));
    const items = Array.prototype.slice.call(document.querySelectorAll('.design-item'));
    const groups = Array.prototype.slice.call(document.querySelectorAll('.design-grid'));
    const titles = Array.prototype.slice.call(document.querySelectorAll('.design-group-title'));
    const status = document.getElementById('filter-count');
    if (!buttons.length || !items.length) return;

    items.forEach(item => item.classList.add('reveal'));

    const matches = (item, filter) => {
      const card = item.querySelector('.design-card');
      const id = (card && card.dataset.design) || '';
      if (filter === 'fresher') return id.indexOf('fresher-') === 0;
      if (filter === 'experienced') return id.indexOf('fresher-') !== 0;
      if (filter === 'photo') return id.indexOf('photo') !== -1;
      return true;
    };

    const countLabel = (filter, shown) => {
      if (filter === 'all') return 'Showing all ' + shown + ' designs';
      if (filter === 'fresher') return 'Showing ' + shown + ' fresher designs';
      if (filter === 'experienced') return 'Showing ' + shown + ' experienced designs';
      return 'Showing ' + shown + ' designs with photo support';
    };

    function applyFilter(filter) {
      let shown = 0;
      items.forEach(item => {
        const show = matches(item, filter);
        item.hidden = !show;
        if (show) {
          shown += 1;
          /* Cards revealed by a filter click appear immediately instead of waiting for a scroll event. */
          item.classList.add('is-visible');
        }
      });
      groups.forEach(grid => { grid.hidden = !grid.querySelector('.design-item:not([hidden])'); });
      titles.forEach(title => { title.hidden = filter === 'photo'; });
      buttons.forEach(btn => {
        const active = btn.dataset.filter === filter;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (status) status.textContent = countLabel(filter, shown);
    }

    buttons.forEach(btn => {
      btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
    });

    /* Nav / footer links jump to a hidden group heading when a filter is active
       (e.g. "Fresher" while "With photo" is selected), so switch the filter to
       match the destination before the browser follows the anchor. */
    const linkFilters = { '#designs': 'all', '#fresher-designs': 'fresher', '#experienced-designs': 'experienced' };
    Object.keys(linkFilters).forEach(selector => {
      document.querySelectorAll('a[href="' + selector + '"]').forEach(link => {
        link.addEventListener('click', () => applyFilter(linkFilters[selector]));
      });
    });
  }
  initGalleryFilter();

  document.getElementById('design-select').addEventListener('change', e => selectDesign(e.target.value));

  document.getElementById('load-sample').addEventListener('click', () => {
    const design = state.design;
    const photo = state.photo;
    const fresher = (THEMES[design] || THEMES['fresher-clean']).mode === 'fresher';
    state = normalize(Object.assign(fresher ? sampleFresherState() : sampleState(), { design, photo }));
    renderForm();
    updateDesignUi();
    updateAll();
  });

  document.getElementById('clear-all').addEventListener('click', () => {
    if (window.confirm('Clear all your resume details? Your chosen design and photo will stay.')) {
      const design = state.design;
      const photo = state.photo;
      state = normalize(Object.assign(emptyState(), { design, photo }));
      renderForm();
      updateDesignUi();
      updateAll();
    }
  });

  /* ---------- About the owner, feedback + toast ----------
     Downloads are always free and never depend on feedback. Feedback is optional:
     the footer / About dialog can open this note form at any time. Entries are
     kept in localStorage first (never lost) and sent to the owner's inbox through
     FormSubmit; unsent entries are retried later. */

  const OWNER_EMAIL = 'chakraphanidharbellani@gmail.com';
  const FEEDBACK_STORAGE_KEY = 'resumehealth-feedback-v1';
  const FEEDBACK_ENDPOINT = 'https://formsubmit.co/ajax/' + OWNER_EMAIL;
  const FEEDBACK_MIN_CHARS = 3;
  const RATING_WORDS = { 5: 'Excellent', 4: 'Good', 3: 'Okay', 2: 'Needs work', 1: 'Poor' };

  const aboutModal = document.getElementById('about-modal');
  const feedbackModal = document.getElementById('feedback-modal');
  const feedbackForm = document.getElementById('feedback-form');
  const feedbackError = document.getElementById('feedback-error');
  const feedbackEyebrow = document.getElementById('feedback-eyebrow');
  const feedbackTitle = document.getElementById('feedback-title');
  const feedbackIntro = document.getElementById('feedback-intro');
  const feedbackSubmit = document.getElementById('feedback-submit');
  const feedbackCancel = document.getElementById('feedback-cancel');
  const feedbackRatingLabel = document.getElementById('feedback-rating-label');
  const feedbackMessage = document.getElementById('feedback-message');
  const feedbackName = document.getElementById('feedback-name');
  const toastEl = document.getElementById('toast');

  let lastFocus = null;         /* element focus returns to when a dialog closes */
  let toastTimer = null;
  let toastHideTimer = null;

  function loadFeedback() {
    try {
      const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) { return []; }
  }

  function persistFeedback(list) {
    try { localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(list)); } catch (err) { /* storage blocked or full */ }
  }

  function sendFeedback(entry) {
    if (!entry || !entry.id) return;
    if (window.navigator && window.navigator.onLine === false) return;
    if (typeof fetch !== 'function') return;
    let settled = false;
    const finish = success => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!success) return;
      entry.sent = true;
      const list = loadFeedback();
      const stored = list.filter(item => item && item.id === entry.id)[0];
      if (stored) { stored.sent = true; persistFeedback(list); }
    };
    const timer = setTimeout(() => finish(false), 12000);
    try {
      fetch(FEEDBACK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: 'ResumeHealth feedback — ' + entry.rating + '/5',
          Rating: entry.rating + ' / 5',
          Feedback: entry.message,
          Name: entry.name || 'Anonymous',
          Format: entry.format || 'Website',
          Page: entry.page || location.href,
          _template: 'table',
          _captcha: 'false'
        })
      }).then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json().catch(() => ({}));
      }).then(() => finish(true)).catch(() => finish(false));
    } catch (err) { finish(false); }
  }

  function flushUnsentFeedback() {
    loadFeedback().forEach(entry => {
      if (entry && entry.sent !== true && entry.id) sendFeedback(entry);
    });
  }

  function showToast(message, ms) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    toastEl.textContent = message;
    toastEl.hidden = false;
    void toastEl.offsetWidth; /* restart the fade-in transition */
    toastEl.classList.add('is-visible');
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      toastHideTimer = setTimeout(() => { toastEl.hidden = true; }, 320);
    }, ms || 4400);
  }

  function anyModalOpen() {
    return Boolean((aboutModal && !aboutModal.hidden) || (feedbackModal && !feedbackModal.hidden));
  }

  function openDialog(modal, trigger) {
    if (!modal) return;
    lastFocus = trigger || document.activeElement;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    const card = modal.querySelector('.modal-card');
    if (card) card.focus({ preventScroll: true });
  }

  function closeDialog(modal, opts) {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    const target = lastFocus;
    lastFocus = null;
    if (anyModalOpen()) return;
    document.body.classList.remove('modal-open');
    if (opts && opts.keepFocus) return;
    if (target && typeof target.focus === 'function' && document.contains(target)) {
      target.focus({ preventScroll: true });
    }
  }

  function setFeedbackCopy() {
    if (feedbackEyebrow) feedbackEyebrow.textContent = 'Feedback';
    if (feedbackTitle) feedbackTitle.textContent = 'Tell me how ResumeHealth is doing';
    if (feedbackIntro) {
      feedbackIntro.innerHTML = 'Found a bug, have an idea, or just want to say thanks? Your note about <strong id="feedback-format">ResumeHealth</strong> goes straight to the person who built it.';
    }
    if (feedbackSubmit) feedbackSubmit.textContent = 'Send feedback';
    if (feedbackCancel) feedbackCancel.textContent = 'Close';
  }

  function resetFeedbackForm() {
    if (!feedbackForm) return;
    feedbackForm.reset();
    Array.prototype.forEach.call(feedbackForm.querySelectorAll('.is-invalid'), el => el.classList.remove('is-invalid'));
    if (feedbackError) { feedbackError.hidden = true; feedbackError.textContent = ''; }
    if (feedbackRatingLabel) feedbackRatingLabel.textContent = 'Tap a star to rate';
  }

  function openFeedback(opts) {
    if (!feedbackModal) return;
    opts = opts || {};
    setFeedbackCopy();
    resetFeedbackForm();
    openDialog(feedbackModal, opts.trigger || document.activeElement);
  }

  function closeFeedback(opts) {
    if (!feedbackModal || feedbackModal.hidden) return;
    closeDialog(feedbackModal, opts);
  }

  function openAbout(trigger) {
    if (!aboutModal) return;
    openDialog(aboutModal, trigger || document.getElementById('about-open'));
  }

  function closeAbout(opts) {
    closeDialog(aboutModal, opts);
  }

  function setFieldInvalid(fieldEl, invalid) {
    if (fieldEl) fieldEl.classList.toggle('is-invalid', Boolean(invalid));
  }

  function showFeedbackError(msg) {
    if (!feedbackError) return;
    feedbackError.textContent = msg;
    feedbackError.hidden = false;
  }

  if (feedbackForm) {
    feedbackForm.addEventListener('change', e => {
      const el = e.target;
      if (!el || el.name !== 'feedback-rating') return;
      if (feedbackRatingLabel) feedbackRatingLabel.textContent = el.value + ' of 5 — ' + (RATING_WORDS[el.value] || '');
      setFieldInvalid(el.closest('.feedback-field'), false);
    });

    feedbackForm.addEventListener('input', e => {
      const el = e.target;
      if (!el) return;
      if (el.id === 'feedback-message' || el.id === 'feedback-name') {
        setFieldInvalid(el.closest('.feedback-field'), false);
      }
    });

    feedbackForm.addEventListener('submit', e => {
      e.preventDefault();
      const checked = feedbackForm.querySelector('input[name="feedback-rating"]:checked');
      const firstStar = document.getElementById('fb-star-5');
      const starField = firstStar ? firstStar.closest('.feedback-field') : null;
      const messageField = feedbackMessage ? feedbackMessage.closest('.feedback-field') : null;
      const message = ((feedbackMessage && feedbackMessage.value) || '').trim();
      const missingRating = !checked;
      const missingText = message.length < FEEDBACK_MIN_CHARS;
      setFieldInvalid(starField, missingRating);
      setFieldInvalid(messageField, missingText);
      if (missingRating || missingText) {
        let msg;
        if (missingRating && missingText) msg = 'Please choose a star rating and write a short note before continuing.';
        else if (missingRating) msg = 'Please choose a star rating before continuing.';
        else msg = 'Please write a short note (at least ' + FEEDBACK_MIN_CHARS + ' characters) before continuing.';
        showFeedbackError(msg);
        if (missingRating) { if (firstStar) firstStar.focus(); }
        else if (feedbackMessage) feedbackMessage.focus();
        return;
      }
      if (feedbackError) { feedbackError.hidden = true; feedbackError.textContent = ''; }

      const entry = {
        id: 'fb-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        rating: Number(checked.value),
        message: message.slice(0, 600),
        name: ((feedbackName && feedbackName.value) || '').trim().slice(0, 80),
        format: 'Website',
        page: location.href,
        date: new Date().toISOString(),
        sent: false
      };
      const list = loadFeedback();
      list.push(entry);
      persistFeedback(list);
      try {
        window.dispatchEvent(new CustomEvent('resumehealth:feedback', { detail: entry }));
      } catch (err) { /* very old browsers */ }

      const offline = Boolean(window.navigator && window.navigator.onLine === false);
      closeDialog(feedbackModal, { keepFocus: true });
      sendFeedback(entry);
      if (offline) showToast('Thanks — your feedback is saved in this browser and will send when you are online.', 5200);
      else showToast('Thanks for the feedback — it is much appreciated.', 4600);
    });
  }

  const aboutOpeners = document.querySelectorAll('#about-open, [data-open-about]');
  Array.prototype.forEach.call(aboutOpeners, btn => {
    btn.addEventListener('click', () => openAbout(btn));
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-open-feedback]'), btn => {
    btn.addEventListener('click', () => {
      if (aboutModal && !aboutModal.hidden) {
        const returnTo = lastFocus || document.getElementById('about-open');
        closeDialog(aboutModal, { keepFocus: true });
        openFeedback({ trigger: returnTo });
      } else {
        openFeedback({ trigger: btn });
      }
    });
  });

  [aboutModal, feedbackModal].forEach(modal => {
    if (!modal) return;
    modal.addEventListener('click', e => {
      const closer = e.target.closest('[data-close-modal]');
      if (!closer) return;
      if (modal === feedbackModal) closeFeedback(); else closeAbout();
    });
  });

  /* Escape closes the top dialog (feedback first if somehow both are open);
     Tab stays inside the dialog while it is open. */
  function topDialog() {
    if (feedbackModal && !feedbackModal.hidden) return feedbackModal;
    if (aboutModal && !aboutModal.hidden) return aboutModal;
    return null;
  }

  document.addEventListener('keydown', e => {
    const modal = topDialog();
    if (!modal) return;
    if (e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      if (modal === feedbackModal) closeFeedback(); else closeAbout();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = Array.prototype.slice.call(modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.getClientRects().length > 0);
    if (!focusables.length) { e.preventDefault(); return; }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (!modal.contains(active)) { e.preventDefault(); first.focus(); return; }
    if (e.shiftKey && (active === first || active.classList.contains('modal-card'))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });

  window.addEventListener('online', flushUnsentFeedback);

  function checkFilled() {
    if (isBlank()) {
      alert('Please fill in some details first, or click "Load example".');
      return false;
    }
    return true;
  }

  /* Downloads are always free: no sign-up, no feedback gate. Feedback is optional
     and lives behind the footer / About "Send feedback" buttons. */
  document.getElementById('download-docx').addEventListener('click', () => {
    if (!checkFilled()) return;
    const theme = mergedTheme(state.design, state.styleOverrides);
    const photoBytes = state.photo ? dataUrlBytes(state.photo) : null;
    saveFile(buildDocx(resumeContent(theme), theme, photoBytes), filenameBase() + '.docx');
    showToast('Your Word (.docx) resume has been downloaded.', 3200);
  });

  document.getElementById('download-html').addEventListener('click', () => {
    if (!checkFilled()) return;
    const theme = mergedTheme(state.design, state.styleOverrides);
    saveFile(buildHtml(resumeContent(theme), theme), filenameBase() + '.html', 'text/html;charset=utf-8');
    showToast('Your HTML resume has been downloaded.', 3200);
  });

  document.getElementById('download-txt').addEventListener('click', () => {
    if (!checkFilled()) return;
    saveFile(buildTxt(resumeContent()), filenameBase() + '.txt');
    showToast('Your plain-text resume has been downloaded.', 3200);
  });

  document.getElementById('print-pdf').addEventListener('click', () => {
    if (!checkFilled()) return;
    window.print();
  });

  /* ---------- Opening splash + scroll-reveal animations ---------- */

  function initIntro() {
    const overlay = document.getElementById('intro-overlay');
    const body = document.body;
    const revealEls = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let closed = false;
    let autoTimer = null;

    function revealAll() {
      revealEls.forEach(el => el.classList.add('is-visible'));
    }

    function enableReveal() {
      if (reduced || typeof IntersectionObserver === 'undefined') { revealAll(); return; }
      body.classList.add('animate-ready');
      /* First screenful fades in with a gentle stagger; the rest reveals on scroll. */
      let order = 0;
      const later = [];
      revealEls.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < window.innerHeight * 0.96) {
          const delay = 70 + order * 80;
          order += 1;
          setTimeout(() => el.classList.add('is-visible'), delay);
        } else {
          later.push(el);
        }
      });
      if (!later.length) return;
      let ticking = false;
      const revealInView = () => {
        ticking = false;
        const vh = window.innerHeight || document.documentElement.clientHeight;
        later.forEach(el => {
          if (el.classList.contains('is-visible')) return;
          const rect = el.getBoundingClientRect();
          if (rect.top < vh * 0.94 && rect.bottom > 0) el.classList.add('is-visible');
        });
      };
      const onScroll = () => {
        if (ticking) return;
        ticking = true;
        setTimeout(revealInView, 50);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', revealInView);
      /* Catch deep links, restored scroll positions or very tall viewports. */
      setTimeout(revealInView, 900);
    }

    if (!overlay) {
      body.classList.remove('intro-open');
      if (reduced) revealAll(); else body.classList.add('animate-ready');
      return;
    }

    function closeIntro(targetHash) {
      if (closed) return;
      closed = true;
      clearTimeout(autoTimer);
      document.removeEventListener('keydown', onKey);
      overlay.classList.add('is-leaving');
      body.classList.remove('intro-open');
      if (reduced) {
        enableReveal();
      } else {
        body.classList.add('animate-ready');
        setTimeout(enableReveal, 380);
      }
      /* The page is scroll-locked while the intro is open, so the browser cannot
         follow #anchor links on its own. Scroll to the requested section now. */
      if (targetHash) {
        setTimeout(() => {
          const target = document.getElementById(targetHash.slice(1));
          if (!target) return;
          if (history.replaceState) history.replaceState(null, '', targetHash);
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        }, reduced ? 0 : 40);
      }
      setTimeout(() => {
        overlay.hidden = true;
        overlay.classList.remove('is-leaving');
      }, reduced ? 0 : 720);
    }

    function onKey(e) { if (e.key === 'Escape') closeIntro(); }

    Array.prototype.forEach.call(overlay.querySelectorAll('.intro-action, #intro-skip'), el => {
      el.addEventListener('click', ev => {
        let hash = '';
        if (el.classList.contains('intro-action')) {
          const href = el.getAttribute('href') || '';
          if (href.charAt(0) === '#') { hash = href; ev.preventDefault(); }
        }
        closeIntro(hash);
      });
    });
    document.addEventListener('keydown', onKey);
    /* Opening sequence timeline: the CSS build plays out over ~5 s (title shimmer
       lands around 4.4–5.9 s), then the splash holds and auto-dismisses at 9.2 s.
       With the 0.65 s fade that makes the full opening animation ≈ 9.9 s — inside
       the 5–10 s window. Reduced-motion users get a static splash for 5.2 s.
       Skip, Esc and the action buttons still close it immediately. */
    const introDuration = reduced ? 5200 : 9200;
    autoTimer = setTimeout(() => closeIntro(), introDuration);
  }

  /* ---------- Public bridge for ResumeHealth V2 tools (v2/*.js) ---------- */
  function cloneState() { return JSON.parse(JSON.stringify(state)); }

  function previewMarkup(id, overrides) {
    const design = THEMES[id] ? id : state.design;
    const o = normalizeOverrides(overrides);
    const theme = mergedTheme(design, o);
    let html = '';
    if (!isBlank()) html = resumeMarkup(theme, resumeContent(theme), false);
    return { className: themeClasses(design), style: overrideStyle(design, o), html: html };
  }

  function applyState(next) {
    if (!next || typeof next !== 'object') return false;
    try {
      state = normalize(next);
      clearTimeout(saveTimer);
      renderForm();
      updateDesignUi();
      renderPreview();
      scheduleSave();
      return true;
    } catch (e) {
      return false;
    }
  }

  window.ResumeHealthApp = {
    getState: cloneState,
    applyState: applyState,
    selectDesign: selectDesign,
    getDesigns: function () {
      return Object.keys(THEMES).map(function (id) {
        const t = THEMES[id];
        return { id: id, name: t.name, mode: t.mode, tag: t.tag || '', layout: t.layout, photoPos: t.photoPos || '' };
      });
    },
    previewMarkup: previewMarkup,
    getResumeText: function () { return buildTxt(resumeContent(mergedTheme(state.design, state.styleOverrides))); },
    getContent: function () { return resumeContent(mergedTheme(state.design, state.styleOverrides)); },
    setStyleOverrides: function (overrides) {
      state.styleOverrides = normalizeOverrides(overrides);
      renderStyleControls();
      renderPreview();
      scheduleSave();
      return state.styleOverrides;
    },
    hasContent: function () { return !isBlank(); }
  };

  initIntro();
  renderForm();
  updateDesignUi();
  renderPreview();
  /* Retry any feedback that could not be delivered earlier (e.g. offline). */
  flushUnsentFeedback();
})();
