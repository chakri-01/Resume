/* ResumeHealth V2 — standalone portfolio renderer (no dependencies).
   Used by the Portfolio Generator live preview (iframe srcdoc) and by the public
   portfolio.html page. Everything is escaped; URLs are restricted to http(s),
   mailto and tel so generated documents cannot run scripts or load javascript: links. */
(function () {
  'use strict';
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ESC[ch]); }
  function safeUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    if (/^www\./i.test(u)) return 'https://' + u;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(u)) return 'mailto:' + u;
    return '';
  }
  function hexToRgb(hex) {
    let h = String(hex || '').replace('#', '').trim();
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) h = '0f8a5f';
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  function mix(hex, target, amt) {
    const a = hexToRgb(hex), b = hexToRgb(target);
    return rgbToHex(a[0] + (b[0] - a[0]) * amt, a[1] + (b[1] - a[1]) * amt, a[2] + (b[2] - a[2]) * amt);
  }
  function lum(hex) {
    const c = hexToRgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  const DESIGNS = [
    { id: 'emerald', label: 'Modern cards', desc: 'Clean card-based layout with a soft accent glow and clear sections.' },
    { id: 'midnight', label: 'Bold dark hero', desc: 'Deep navy hero with a bright accent and confident, large type.' },
    { id: 'editorial', label: 'Editorial minimal', desc: 'Typography-first layout with hairline rules and lots of whitespace.' },
    { id: 'gradient', label: 'Vibrant gradient', desc: 'Centred hero with an accent gradient and pill buttons.' }
  ];
  const FONTS = [
    { id: 'sans', label: 'Modern sans', stack: '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif' },
    { id: 'serif', label: 'Editorial serif', stack: 'Georgia, "Times New Roman", Times, serif' },
    { id: 'rounded', label: 'Friendly rounded', stack: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif' },
    { id: 'mono', label: 'Technical mono', stack: 'ui-monospace, "Cascadia Code", "SF Mono", Consolas, "Courier New", monospace' }
  ];
  const ACCENTS = ['#0f8a5f', '#0b6b4a', '#0b1f2a', '#1d4ed8', '#7c3aed', '#b45309', '#be123c', '#0e7490'];

  function fontStack(id) { const f = FONTS.filter(x => x.id === id)[0] || FONTS[0]; return f.stack; }
  function designId(id) { return DESIGNS.some(d => d.id === id) ? id : 'emerald'; }

  function normalize(data) {
    const d = data || {};
    const safeLinks = (Array.isArray(d.links) ? d.links : []).map(u => safeUrl(u)).filter(Boolean);
    function str(x, max) { return String(x == null ? '' : x).trim().slice(0, max || 400); }
    return {
      name: str(d.name, 80) || 'Your Name',
      role: str(d.role, 90) || 'Your Role',
      tagline: str(d.tagline, 320),
      about: str(d.about, 1800),
      email: str(d.email, 120), phone: str(d.phone, 40), location: str(d.location, 90),
      links: safeLinks.slice(0, 7),
      skills: (Array.isArray(d.skills) ? d.skills : []).map(s => str(s, 40)).filter(Boolean).slice(0, 30),
      projects: (Array.isArray(d.projects) ? d.projects : []).map(p => ({
        name: str(p && p.name, 90), tech: str(p && p.tech, 140), desc: str(p && p.desc, 900),
        link: safeUrl(p && p.link), dates: str(p && p.dates, 40)
      })).filter(p => p.name && (p.desc || p.tech)).slice(0, 8),
      experience: (Array.isArray(d.experience) ? d.experience : []).map(x => ({
        title: str(x && x.title, 90), org: str(x && x.org, 90), dates: str(x && x.dates, 50),
        bullets: (Array.isArray(x && x.bullets) ? x.bullets : []).map(b => str(b, 400)).filter(Boolean).slice(0, 5)
      })).filter(x => x.title || x.org).slice(0, 6),
      education: (Array.isArray(d.education) ? d.education : []).map(x => ({
        degree: str(x && x.degree, 110), school: str(x && x.school, 110), dates: str(x && x.dates, 50), detail: str(x && x.detail, 240)
      })).filter(x => x.degree || x.school).slice(0, 4),
      certifications: (Array.isArray(d.certifications) ? d.certifications : []).map(c => str(c, 160)).filter(Boolean).slice(0, 10),
      availability: str(d.availability, 70) || 'Open to opportunities',
      design: designId(d.design), accent: /^#[0-9a-f]{6}$/i.test(d.accent || '') ? d.accent : '#0f8a5f',
      font: FONTS.some(f => f.id === d.font) ? d.font : 'sans',
      theme: d.theme === 'dark' ? 'dark' : 'light',
      updatedAt: str(d.updatedAt, 20)
    };
  }

  function linkLabel(url) {
    const u = String(url || '');
    if (/^mailto:/i.test(u)) return 'Email';
    if (/^tel:/i.test(u)) return 'Call';
    try {
      const h = new URL(u).hostname.replace(/^www\./i, '');
      if (/github\.com$/i.test(h)) return 'GitHub';
      if (/linkedin\.com$/i.test(h)) return 'LinkedIn';
      if (/gitlab\.com$/i.test(h)) return 'GitLab';
      if (/twitter\.com$|x\.com$/i.test(h)) return 'X / Twitter';
      if (/behance\.net$/i.test(h)) return 'Behance';
      if (/dribbble\.com$/i.test(h)) return 'Dribbble';
      if (/medium\.com$/i.test(h)) return 'Medium';
      if (/youtube\.com$|youtu\.be$/i.test(h)) return 'YouTube';
      return h.replace(/^www\./i, '');
    } catch (e) { return 'Link'; }
  }
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '•';
    return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toUpperCase();
  }
  const ICON = {
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>'
  };

  function themeVars(d) {
    const rgb = hexToRgb(d.accent);
    const onAccent = lum(d.accent) > 0.5 ? '#0b1f2a' : '#ffffff';
    const accentText = lum(d.accent) > 0.42 ? mix(d.accent, '#06231a', 0.38) : d.accent;
    const accentBright = lum(d.accent) < 0.3 ? mix(d.accent, '#ffffff', 0.5) : d.accent;
    const accentDeep = mix(d.accent, '#05161f', 0.45);
    return '--pf-accent:' + d.accent + ';--pf-accent-rgb:' + rgb.join(',') + ';--pf-on-accent:' + onAccent + ';--pf-accent-text:' + accentText + ';--pf-accent-bright:' + accentBright + ';--pf-accent-deep:' + accentDeep + ';--pf-font:' + fontStack(d.font) + ';';
  }

  /* =====================================================================
     BODY MARKUP
     ===================================================================== */
  function bodyHtml(data) {
    const d = normalize(data);
    const has = {
      about: Boolean(d.about),
      skills: d.skills.length > 0,
      projects: d.projects.length > 0,
      experience: d.experience.length > 0,
      education: d.education.length > 0 || d.certifications.length > 0
    };
    const navLinks = [];
    if (has.about) navLinks.push(['#pf-about', 'About']);
    if (has.projects) navLinks.push(['#pf-projects', 'Projects']);
    if (has.experience) navLinks.push(['#pf-experience', 'Experience']);
    if (has.skills) navLinks.push(['#pf-skills', 'Skills']);
    navLinks.push(['#pf-contact', 'Contact']);

    const contactBits = [];
    if (d.email) contactBits.push('<a href="mailto:' + esc(d.email) + '">' + ICON.mail + '<span>' + esc(d.email) + '</span></a>');
    if (d.phone) contactBits.push('<a href="tel:' + esc(d.phone.replace(/[^\d+]/g, '')) + '">' + ICON.phone + '<span>' + esc(d.phone) + '</span></a>');
    if (d.location) contactBits.push('<span>' + ICON.pin + '<span>' + esc(d.location) + '</span></span>');
    d.links.forEach(u => contactBits.push('<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + ICON.link + '<span>' + esc(linkLabel(u)) + '</span></a>'));

    const primaryHref = d.email ? 'mailto:' + esc(d.email) : (d.links[0] || '#pf-contact');
    const secondaryHref = has.projects ? '#pf-projects' : (has.experience ? '#pf-experience' : '#pf-contact');

    let h = '';
    /* ---- nav ---- */
    h += '<header class="pf-nav"><div class="pf-wrap pf-nav-in">' +
      '<a class="pf-brand" href="#pf-top"><span class="pf-mono" aria-hidden="true">' + esc(initials(d.name)) + '</span><span>' + esc(d.name) + '</span></a>' +
      '<nav class="pf-nav-links" aria-label="Portfolio sections">' + navLinks.map(l => '<a href="' + l[0] + '">' + l[1] + '</a>').join('') + '</nav>' +
      '</div></header>';

    h += '<main id="pf-top">';
    /* ---- hero ---- */
    h += '<section class="pf-hero"><div class="pf-wrap pf-hero-in">' +
      '<span class="pf-avail"><i aria-hidden="true"></i>' + esc(d.availability) + '</span>' +
      '<h1 class="pf-name">' + esc(d.name) + '</h1>' +
      '<p class="pf-role">' + esc(d.role) + '</p>' +
      (d.tagline ? '<p class="pf-tag">' + esc(d.tagline) + '</p>' : '') +
      '<div class="pf-hero-cta">' +
        (d.email ? '<a class="pf-btn pf-btn-primary" href="' + primaryHref + '">' + ICON.mail + 'Get in touch</a>' : '') +
        (has.projects ? '<a class="pf-btn pf-btn-ghost" href="' + secondaryHref + '">View my work ' + ICON.arrow + '</a>' : (has.experience && d.email ? '<a class="pf-btn pf-btn-ghost" href="' + secondaryHref + '">Experience ' + ICON.arrow + '</a>' : '')) +
      '</div>' +
      (contactBits.length ? '<ul class="pf-contact-list" aria-label="Contact details">' + contactBits.map(b => '<li>' + b + '</li>').join('') + '</ul>' : '') +
      '</div></section>';

    /* ---- about ---- */
    if (has.about) {
      const paras = d.about.split(/\n{2,}|\r\n\r\n/).map(p => p.trim()).filter(Boolean);
      h += '<section id="pf-about" class="pf-sec"><div class="pf-wrap">' +
        '<p class="pf-eyebrow">About</p><h2 class="pf-h2">A little about me</h2>' +
        '<div class="pf-about">' + paras.map(p => '<p>' + esc(p) + '</p>').join('') + '</div></div></section>';
    }

    /* ---- skills ---- */
    if (has.skills) {
      h += '<section id="pf-skills" class="pf-sec"><div class="pf-wrap">' +
        '<p class="pf-eyebrow">Skills</p><h2 class="pf-h2">What I work with</h2>' +
        '<ul class="pf-skills">' + d.skills.map((s, i) => '<li class="' + (i < 6 ? 'is-core' : '') + '">' + esc(s) + '</li>').join('') + '</ul></div></section>';
    }

    /* ---- projects ---- */
    if (has.projects) {
      h += '<section id="pf-projects" class="pf-sec"><div class="pf-wrap">' +
        '<p class="pf-eyebrow">Selected work</p><h2 class="pf-h2">Projects</h2>' +
        '<div class="pf-projects">' + d.projects.map((p, i) => {
          const tech = p.tech ? p.tech.split(/[,/|·]+/).map(t => t.trim()).filter(Boolean).slice(0, 6) : [];
          return '<article class="pf-project">' +
            '<div class="pf-project-top"><span class="pf-project-num" aria-hidden="true">' + String(i + 1).padStart(2, '0') + '</span>' + (p.dates ? '<span class="pf-project-dates">' + esc(p.dates) + '</span>' : '') + '</div>' +
            '<h3>' + esc(p.name) + '</h3>' +
            (p.desc ? '<p>' + esc(p.desc) + '</p>' : '') +
            (tech.length ? '<ul class="pf-tech" aria-label="Technologies">' + tech.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
            (p.link ? '<a class="pf-project-link" href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">View project ' + ICON.arrow + '</a>' : '') +
            '</article>';
        }).join('') + '</div></div></section>';
    }

    /* ---- experience ---- */
    if (has.experience) {
      h += '<section id="pf-experience" class="pf-sec"><div class="pf-wrap">' +
        '<p class="pf-eyebrow">Experience</p><h2 class="pf-h2">Where I have worked</h2>' +
        '<div class="pf-exp">' + d.experience.map(x => {
          const head = [x.title, x.org].filter(Boolean).join(' · ');
          return '<article class="pf-exp-item"><div class="pf-exp-when">' + esc(x.dates || '') + '</div><div class="pf-exp-body"><h3>' + esc(head) + '</h3>' +
            (x.bullets.length ? '<ul>' + x.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' : '') + '</div></article>';
        }).join('') + '</div></div></section>';
    }

    /* ---- education + certifications ---- */
    if (has.education) {
      h += '<section id="pf-education" class="pf-sec"><div class="pf-wrap">' +
        '<p class="pf-eyebrow">Background</p><h2 class="pf-h2">Education &amp; certifications</h2><div class="pf-edu-grid">';
      if (d.education.length) {
        h += '<div class="pf-edu">' + d.education.map(x => '<article class="pf-edu-item"><h3>' + esc(x.degree || 'Programme') + '</h3>' +
          '<p class="pf-edu-school">' + esc([x.school, x.dates].filter(Boolean).join(' · ')) + '</p>' + (x.detail ? '<p>' + esc(x.detail) + '</p>' : '') + '</article>').join('') + '</div>';
      }
      if (d.certifications.length) {
        h += '<div class="pf-certs"><h3 class="pf-mini-h">Certifications &amp; achievements</h3><ul>' + d.certifications.map(c => '<li>' + ICON.check + '<span>' + esc(c) + '</span></li>').join('') + '</ul></div>';
      }
      h += '</div></div></section>';
    }

    /* ---- contact ---- */
    h += '<section id="pf-contact" class="pf-sec pf-contact"><div class="pf-wrap"><div class="pf-contact-card">' +
      '<p class="pf-eyebrow">Contact</p><h2 class="pf-h2">Let’s build something together</h2>' +
      '<p class="pf-contact-text">' + esc(d.availability) + '. The quickest way to reach me is ' + (d.email ? 'by email at <a href="mailto:' + esc(d.email) + '">' + esc(d.email) + '</a>' : 'through the links below') + '.</p>' +
      '<div class="pf-hero-cta">' +
        (d.email ? '<a class="pf-btn pf-btn-primary" href="mailto:' + esc(d.email) + '">' + ICON.mail + 'Email me</a>' : '') +
        d.links.slice(0, 3).map(u => '<a class="pf-btn pf-btn-ghost" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(linkLabel(u)) + ' ' + ICON.arrow + '</a>').join('') +
      '</div></div></div></section>';
    h += '</main>';

    h += '<footer class="pf-foot"><div class="pf-wrap pf-foot-in"><span>© ' + new Date().getFullYear() + ' ' + esc(d.name) + '</span>' +
      '<span class="pf-foot-note">Built with <a href="https://resumehealth.vercel.app/" target="_blank" rel="noopener noreferrer">ResumeHealth</a>' + (d.updatedAt ? ' · updated ' + esc(d.updatedAt) : '') + '</span></div></footer>';
    return h;
  }

  /* =====================================================================
     STYLES (scoped under body.pf)
     ===================================================================== */
  const CSS = [
    '*,*::before,*::after{box-sizing:border-box}',
    'html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}',
    'body.pf{margin:0;font-family:var(--pf-font);line-height:1.65;font-size:16px;-webkit-font-smoothing:antialiased;background:var(--pf-bg);color:var(--pf-ink);}',
    'body.pf.pf-theme-light{--pf-bg:#f5f6f1;--pf-surface:#fffefb;--pf-surface-2:#eef2ec;--pf-ink:#0b1f2a;--pf-muted:#51616a;--pf-line:#dbe3db;--pf-hero:#fffefb;--pf-hero-ink:#0b1f2a;--pf-hero-muted:#41525c;--pf-chip:#eef2ec;}',
    'body.pf.pf-theme-dark{--pf-bg:#08131a;--pf-surface:#0f1d26;--pf-surface-2:#132531;--pf-ink:#eef4f0;--pf-muted:#9db0b9;--pf-line:#1e3441;--pf-hero:#0b1a23;--pf-hero-ink:#f3f7f4;--pf-hero-muted:#b3c4cb;--pf-chip:#152934;}',
    'body.pf a{color:inherit}',
    'body.pf img{max-width:100%}',
    '.pf-wrap{width:min(1080px,100% - 40px);margin-inline:auto}',
    '.pf-nav{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--pf-bg) 86%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--pf-line)}',
    '.pf-nav-in{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:64px}',
    '.pf-brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;font-weight:700;letter-spacing:-.01em;font-size:16px}',
    '.pf-mono{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--pf-accent);color:var(--pf-on-accent);font-size:13px;font-weight:800;letter-spacing:.02em}',
    '.pf-nav-links{display:flex;gap:22px;flex-wrap:wrap}',
    '.pf-nav-links a{text-decoration:none;font-size:14.5px;font-weight:600;color:var(--pf-muted);padding:6px 0;border-bottom:2px solid transparent;transition:color .15s,border-color .15s}',
    '.pf-nav-links a:hover,.pf-nav-links a:focus-visible{color:var(--pf-accent-text);border-color:var(--pf-accent)}',
    'body.pf a:focus-visible,body.pf button:focus-visible{outline:3px solid var(--pf-accent);outline-offset:3px;border-radius:6px}',
    '.pf-hero{position:relative;overflow:hidden;background:var(--pf-hero);color:var(--pf-hero-ink);border-bottom:1px solid var(--pf-line)}',
    '.pf-hero::before{content:"";position:absolute;inset:-40% -10% auto auto;width:620px;height:620px;border-radius:50%;background:radial-gradient(circle,rgba(var(--pf-accent-rgb),.22),rgba(var(--pf-accent-rgb),0) 65%);pointer-events:none}',
    '.pf-hero::after{content:"";position:absolute;left:-140px;bottom:-220px;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(var(--pf-accent-rgb),.12),rgba(var(--pf-accent-rgb),0) 65%);pointer-events:none}',
    '.pf-hero-in{position:relative;z-index:1;padding:84px 0 72px;max-width:860px}',
    '.pf-avail{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgba(var(--pf-accent-rgb),.12);color:var(--pf-accent-text);font-size:13.5px;font-weight:700;letter-spacing:.01em;border:1px solid rgba(var(--pf-accent-rgb),.25)}',
    '.pf-avail i{width:8px;height:8px;border-radius:50%;background:var(--pf-accent);box-shadow:0 0 0 4px rgba(var(--pf-accent-rgb),.18)}',
    '.pf-name{margin:22px 0 6px;font-size:clamp(2.4rem,6vw,4.3rem);line-height:1.03;letter-spacing:-.035em;font-weight:800;color:var(--pf-hero-ink);text-wrap:balance}',
    '.pf-role{margin:0;font-size:clamp(1.15rem,2.4vw,1.6rem);font-weight:700;color:var(--pf-accent-text);letter-spacing:-.01em}',
    '.pf-tag{margin:18px 0 0;font-size:clamp(1.02rem,1.6vw,1.18rem);color:var(--pf-hero-muted);max-width:64ch;line-height:1.6}',
    '.pf-hero-cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}',
    '.pf-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:12px;font-weight:700;font-size:15px;text-decoration:none;line-height:1.2;transition:transform .15s,box-shadow .15s,background .15s,border-color .15s;border:1.5px solid transparent}',
    '.pf-btn svg{width:18px;height:18px;flex:none}',
    '.pf-btn:hover{transform:translateY(-1px)}',
    '.pf-btn-primary{background:var(--pf-accent);color:var(--pf-on-accent);box-shadow:0 10px 24px -10px rgba(var(--pf-accent-rgb),.65)}',
    '.pf-btn-primary:hover{box-shadow:0 14px 28px -10px rgba(var(--pf-accent-rgb),.75)}',
    '.pf-btn-ghost{border-color:var(--pf-line);background:var(--pf-surface);color:var(--pf-ink)}',
    '.pf-btn-ghost:hover{border-color:var(--pf-accent)}',
    '.pf-contact-list{list-style:none;margin:34px 0 0;padding:26px 0 0;border-top:1px solid var(--pf-line);display:flex;flex-wrap:wrap;gap:10px 26px;font-size:14.5px}',
    '.pf-contact-list li{display:flex;align-items:center;min-width:0}',
    '.pf-contact-list a,.pf-contact-list li>span{display:inline-flex;align-items:center;gap:8px;color:var(--pf-hero-muted);text-decoration:none;min-width:0;overflow-wrap:anywhere}',
    '.pf-contact-list a:hover{color:var(--pf-accent-text)}',
    '.pf-contact-list svg{width:17px;height:17px;flex:none;color:var(--pf-accent-text)}',
    '.pf-sec{padding:72px 0;border-bottom:1px solid var(--pf-line)}',
    '.pf-sec:last-of-type{border-bottom:0}',
    '.pf-eyebrow{margin:0 0 8px;font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--pf-accent-text)}',
    '.pf-h2{margin:0 0 28px;font-size:clamp(1.6rem,3.2vw,2.25rem);line-height:1.14;letter-spacing:-.025em;font-weight:800;text-wrap:balance}',
    '.pf-about{display:grid;gap:14px;max-width:72ch;font-size:1.06rem;color:var(--pf-ink)}',
    '.pf-about p{margin:0;color:var(--pf-muted)}',
    '.pf-about p:first-child{color:var(--pf-ink);font-size:1.12rem}',
    '.pf-skills{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:10px}',
    '.pf-skills li{padding:9px 16px;border-radius:999px;background:var(--pf-chip);border:1px solid var(--pf-line);font-size:14.5px;font-weight:600}',
    '.pf-skills li.is-core{background:rgba(var(--pf-accent-rgb),.12);border-color:rgba(var(--pf-accent-rgb),.35);color:var(--pf-accent-text);font-weight:700}',
    '.pf-projects{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}',
    '.pf-project{display:flex;flex-direction:column;gap:12px;padding:26px;border-radius:18px;background:var(--pf-surface);border:1px solid var(--pf-line);box-shadow:0 1px 0 rgba(0,0,0,.02);transition:transform .18s,box-shadow .18s,border-color .18s}',
    '.pf-project:hover{transform:translateY(-3px);border-color:rgba(var(--pf-accent-rgb),.5);box-shadow:0 22px 40px -26px rgba(8,25,35,.45)}',
    '.pf-project-top{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.pf-project-num{display:inline-grid;place-items:center;min-width:38px;height:30px;padding:0 9px;border-radius:8px;background:rgba(var(--pf-accent-rgb),.13);color:var(--pf-accent-text);font-weight:800;font-size:13px;letter-spacing:.04em}',
    '.pf-project-dates{font-size:13px;color:var(--pf-muted);font-weight:600}',
    '.pf-project h3{margin:0;font-size:1.22rem;line-height:1.25;letter-spacing:-.015em;font-weight:800}',
    '.pf-project p{margin:0;color:var(--pf-muted);font-size:15px;line-height:1.62}',
    '.pf-tech{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}',
    '.pf-tech li{font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:6px;background:var(--pf-chip);color:var(--pf-muted);border:1px solid var(--pf-line)}',
    '.pf-project-link{margin-top:auto;display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:14.5px;color:var(--pf-accent-text);text-decoration:none;padding-top:4px}',
    '.pf-project-link svg{width:16px;height:16px;transition:transform .15s}',
    '.pf-project-link:hover svg{transform:translate(2px,-2px)}',
    '.pf-exp{display:grid;gap:0}',
    '.pf-exp-item{display:grid;grid-template-columns:190px minmax(0,1fr);gap:28px;padding:26px 0;border-top:1px solid var(--pf-line)}',
    '.pf-exp-item:first-child{border-top:0;padding-top:0}',
    '.pf-exp-when{font-size:13.5px;font-weight:700;color:var(--pf-accent-text);letter-spacing:.02em;padding-top:4px}',
    '.pf-exp-body h3{margin:0 0 10px;font-size:1.18rem;line-height:1.3;font-weight:800;letter-spacing:-.012em}',
    '.pf-exp-body ul{margin:0;padding:0 0 0 18px;display:grid;gap:7px;color:var(--pf-muted);font-size:15px;line-height:1.62}',
    '.pf-exp-body li::marker{color:var(--pf-accent)}',
    '.pf-edu-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}',
    '.pf-edu{display:grid;gap:16px}',
    '.pf-edu-item{padding:22px 24px;border-radius:16px;background:var(--pf-surface);border:1px solid var(--pf-line)}',
    '.pf-edu-item h3{margin:0 0 4px;font-size:1.08rem;font-weight:800;line-height:1.3}',
    '.pf-edu-school{margin:0 0 6px !important;color:var(--pf-accent-text) !important;font-weight:700;font-size:14.5px}',
    '.pf-edu-item p{margin:0;color:var(--pf-muted);font-size:14.5px}',
    '.pf-mini-h{margin:0 0 14px;font-size:1.02rem;font-weight:800}',
    '.pf-certs ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}',
    '.pf-certs li{display:flex;gap:10px;align-items:flex-start;font-size:15px;color:var(--pf-muted)}',
    '.pf-certs svg{width:19px;height:19px;flex:none;color:var(--pf-accent-text);margin-top:2px}',
    '.pf-contact{padding-bottom:84px}',
    '.pf-contact-card{padding:48px clamp(24px,5vw,56px);border-radius:24px;background:linear-gradient(135deg,rgba(var(--pf-accent-rgb),.14),var(--pf-surface) 55%);border:1px solid var(--pf-line);text-align:left}',
    '.pf-contact-text{margin:0;max-width:60ch;color:var(--pf-muted);font-size:1.04rem}',
    '.pf-contact-text a{color:var(--pf-accent-text);font-weight:700;text-decoration-thickness:1.5px;text-underline-offset:3px}',
    '.pf-foot{padding:28px 0;border-top:1px solid var(--pf-line);background:var(--pf-surface)}',
    '.pf-foot-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 24px;font-size:13.5px;color:var(--pf-muted)}',
    '.pf-foot a{color:var(--pf-accent-text);font-weight:700;text-decoration:none}',
    /* ----- design: midnight ----- */
    'body.pf.pf-design-midnight .pf-hero{background:linear-gradient(155deg,#0a1c26 0%,#0d2632 55%,#0a1c26 100%);color:#fff;border-bottom:0}',
    'body.pf.pf-design-midnight .pf-hero::before{background:radial-gradient(circle,rgba(var(--pf-accent-rgb),.42),rgba(var(--pf-accent-rgb),0) 65%)}',
    'body.pf.pf-design-midnight .pf-name{color:#fff}',
    'body.pf.pf-design-midnight .pf-role{color:var(--pf-accent-bright)}',
    'body.pf.pf-design-midnight .pf-tag{color:#c7d6dc}',
    'body.pf.pf-design-midnight .pf-avail{background:rgba(255,255,255,.08);color:#e8f2ee;border-color:rgba(255,255,255,.18)}',
    'body.pf.pf-design-midnight .pf-avail i{background:var(--pf-accent-bright);box-shadow:0 0 0 4px rgba(255,255,255,.1)}',
    'body.pf.pf-design-midnight .pf-hero-cta .pf-btn-primary{background:var(--pf-accent-bright);color:#06161f;box-shadow:0 10px 28px -10px rgba(0,0,0,.6)}',
    'body.pf.pf-design-midnight .pf-hero-cta .pf-btn-ghost{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.2);color:#fff}',
    'body.pf.pf-design-midnight .pf-contact-list{border-top-color:rgba(255,255,255,.14)}',
    'body.pf.pf-design-midnight .pf-contact-list a,body.pf.pf-design-midnight .pf-contact-list li>span{color:#c7d6dc}',
    'body.pf.pf-design-midnight .pf-contact-list svg{color:var(--pf-accent-bright)}',
    'body.pf.pf-design-midnight .pf-contact-list a:hover{color:#fff}',
    /* ----- design: editorial ----- */
    'body.pf.pf-design-editorial .pf-hero{background:var(--pf-bg)}',
    'body.pf.pf-design-editorial .pf-hero::before,body.pf.pf-design-editorial .pf-hero::after{display:none}',
    'body.pf.pf-design-editorial .pf-hero-in{padding:96px 0 76px;max-width:920px}',
    'body.pf.pf-design-editorial .pf-name{font-size:clamp(2.8rem,8vw,5.6rem);font-weight:700;letter-spacing:-.03em;line-height:.98}',
    'body.pf.pf-design-editorial .pf-role{font-weight:600;font-style:italic;font-size:clamp(1.2rem,2.6vw,1.8rem);color:var(--pf-muted)}',
    'body.pf.pf-design-editorial .pf-avail{background:none;border:0;padding:0;border-radius:0;color:var(--pf-muted);letter-spacing:.12em;text-transform:uppercase;font-size:12px}',
    'body.pf.pf-design-editorial .pf-tag{font-size:clamp(1.1rem,1.9vw,1.32rem);color:var(--pf-ink)}',
    'body.pf.pf-design-editorial .pf-btn{border-radius:4px}',
    'body.pf.pf-design-editorial .pf-btn-ghost{background:transparent}',
    'body.pf.pf-design-editorial .pf-project,body.pf.pf-design-editorial .pf-edu-item,body.pf.pf-design-editorial .pf-contact-card{border-radius:6px;box-shadow:none;background:var(--pf-surface)}',
    'body.pf.pf-design-editorial .pf-h2{font-weight:700}',
    'body.pf.pf-design-editorial .pf-sec{padding:76px 0}',
    'body.pf.pf-design-editorial .pf-skills li{border-radius:4px}',
    /* ----- design: gradient ----- */
    'body.pf.pf-design-gradient .pf-hero{background:linear-gradient(135deg,var(--pf-accent) 0%,var(--pf-accent-deep) 100%);color:#fff;border-bottom:0}',
    'body.pf.pf-design-gradient .pf-hero::before{background:radial-gradient(circle,rgba(255,255,255,.2),rgba(255,255,255,0) 65%)}',
    'body.pf.pf-design-gradient .pf-hero::after{display:none}',
    'body.pf.pf-design-gradient .pf-hero-in{padding:92px 0 84px;text-align:center;margin-inline:auto}',
    'body.pf.pf-design-gradient .pf-name{color:#fff}',
    'body.pf.pf-design-gradient .pf-role{color:#fff;opacity:.95}',
    'body.pf.pf-design-gradient .pf-tag{color:rgba(255,255,255,.88);margin-inline:auto}',
    'body.pf.pf-design-gradient .pf-avail{background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.3);color:#fff}',
    'body.pf.pf-design-gradient .pf-avail i{background:#fff;box-shadow:0 0 0 4px rgba(255,255,255,.2)}',
    'body.pf.pf-design-gradient .pf-hero-cta{justify-content:center}',
    'body.pf.pf-design-gradient .pf-hero-cta .pf-btn{border-radius:999px;padding-inline:26px}',
    'body.pf.pf-design-gradient .pf-hero-cta .pf-btn-primary{background:#fff;color:var(--pf-accent-deep);box-shadow:0 14px 30px -14px rgba(0,0,0,.5)}',
    'body.pf.pf-design-gradient .pf-hero-cta .pf-btn-ghost{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.4);color:#fff}',
    'body.pf.pf-design-gradient .pf-contact-list{border-top-color:rgba(255,255,255,.25);justify-content:center}',
    'body.pf.pf-design-gradient .pf-contact-list a,body.pf.pf-design-gradient .pf-contact-list li>span{color:#fff}',
    'body.pf.pf-design-gradient .pf-contact-list svg{color:#fff}',
    'body.pf.pf-design-gradient .pf-contact-list a:hover{text-decoration:underline}',
    'body.pf.pf-design-gradient .pf-role,body.pf.pf-design-gradient .pf-tag,body.pf.pf-design-gradient .pf-name{text-shadow:0 1px 20px rgba(0,0,0,.12)}',
    /* ----- responsive ----- */
    '@media (max-width:820px){.pf-nav-links{gap:14px}.pf-nav-links a{font-size:13.5px}.pf-projects{grid-template-columns:1fr}.pf-edu-grid{grid-template-columns:1fr}.pf-exp-item{grid-template-columns:1fr;gap:8px}}',
    '@media (max-width:600px){.pf-wrap{width:min(1080px,100% - 28px)}.pf-hero-in{padding:56px 0 48px}.pf-sec{padding:52px 0}.pf-contact-card{padding:32px 22px}.pf-contact-list{gap:10px 18px}.pf-name{letter-spacing:-.025em}.pf-design-gradient .pf-hero-in{padding:64px 0 58px}}',
    '@media (max-width:520px){.pf-nav-links{display:none}.pf-nav-in{min-height:58px}.pf-project{padding:20px}.pf-btn{padding:11px 18px;font-size:14.5px}}',
    '@media print{.pf-nav{display:none}.pf-hero{background:#fff !important;color:#111 !important}.pf-hero::before,.pf-hero::after{display:none}body.pf.pf-design-midnight .pf-name,body.pf.pf-design-gradient .pf-name{color:#111 !important}.pf-sec{padding:24px 0}}'
  ].join('\n');

  function documentHtml(data) {
    const d = normalize(data);
    const bodyClass = 'pf pf-design-' + d.design + ' pf-theme-' + d.theme;
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<meta name="color-scheme" content="' + (d.theme === 'dark' ? 'dark' : 'light') + '">' +
      '<title>' + esc(d.name) + ' — ' + esc(d.role) + '</title>' +
      '<meta name="description" content="' + esc((d.tagline || (d.role + ' portfolio of ' + d.name)).slice(0, 158)) + '">' +
      '<meta property="og:title" content="' + esc(d.name + ' — ' + d.role) + '"><meta property="og:description" content="' + esc((d.tagline || '').slice(0, 180)) + '"><meta property="og:type" content="profile">' +
      '<style>' + CSS + '</style></head><body class="' + bodyClass + '" style="' + esc(themeVars(d)) + '">' + bodyHtml(d) + '</body></html>';
  }

  window.RH2Portfolio = {
    DESIGNS: DESIGNS, FONTS: FONTS, ACCENTS: ACCENTS, CSS: CSS,
    normalize: normalize, renderBody: bodyHtml, document: documentHtml, themeVars: themeVars, esc: esc, safeUrl: safeUrl
  };
})();
