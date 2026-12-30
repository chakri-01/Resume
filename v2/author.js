/* ResumeHealth V2 — resume engine part 3: cover letters, printable HTML + DOCX
   generation and interview-answer evaluation / mock question sets. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const D = RH2.data || {};
  const E = RH2.engine = RH2.engine || {};

  function sentence(s) {
    s = String(s || '').trim();
    if (!s) return '';
    return /[.!?]$/.test(s) ? s : s + '.';
  }
  function lowerFirst(s) { s = String(s || ''); return s ? s.charAt(0).toLowerCase() + s.slice(1) : s; }

  /* =====================================================================
     COVER LETTER GENERATOR
     opts: { company, role, manager, style, jdText }
     styles: professional | enthusiastic | concise | fresher
     ===================================================================== */
  const COVER_STYLES = {
    professional: { label: 'Professional', hint: 'Balanced, confident and formal — works for most full-time roles.' },
    enthusiastic: { label: 'Enthusiastic', hint: 'Warmer and more energetic — good for startups and product teams.' },
    concise: { label: 'Concise', hint: 'Short and direct — three tight paragraphs a busy manager will finish.' },
    fresher: { label: 'Fresher / early career', hint: 'Leads with education, projects and eagerness to learn.' }
  };

  function pickEvidence(profile, roleSkills, jdText) {
    const entries = E.evidenceEntries(profile);
    if (!entries.length) return null;
    const jdLower = String(jdText || '').toLowerCase();
    function score(e) {
      const txt = [e.title, e.org].concat(e.bullets || []).join(' ').toLowerCase();
      let s = 0;
      (e.bullets || []).forEach(b => { const hits = (E.textSkillHits ? E.textSkillHits(b) : E.detectSkills(b)); hits.forEach(h => { s += roleSkills.indexOf(h) >= 0 ? 3 : 1; }); if (E.isQuantified(b)) s += 2; });
      roleSkills.forEach(sk => { if (txt.indexOf(sk.toLowerCase()) >= 0) s += 2; });
      if (jdLower && e.bullets && e.bullets.some(b => { const hits = E.detectSkills(b); return hits.some(h => jdLower.indexOf(h.toLowerCase()) >= 0); })) s += 2;
      return s;
    }
    return entries.slice().sort((a, b) => score(b) - score(a))[0];
  }

  function generateCoverLetter(profile, opts) {
    const p = profile || {};
    const o = opts || {};
    const h = p.header || {};
    const name = String(o.userName || h.fullName || 'Your Name').trim();
    const role = String(o.role || h.jobTitle || 'the role').trim();
    const company = String(o.company || 'your company').trim();
    const manager = String(o.manager || '').trim();
    const styleKey = COVER_STYLES[o.style] ? o.style : 'professional';
    const style = COVER_STYLES[styleKey];
    const jd = String(o.jdText || '').trim();
    const jdSkills = jd ? (E.extractJdInfo(jd).skills || []) : [];
    const ownSkills = (p.skills || []).slice();
    const relevant = jdSkills.length ? ownSkills.filter(s => jdSkills.indexOf(s) >= 0) : ownSkills;
    const topSkills = (relevant.length ? relevant : ownSkills).slice(0, 6);
    const allYears = /(\d+)\+?\s*years?/i.exec(String(p.sections && p.sections.summary || '') + ' ' + (p.rawText || ''));
    const years = allYears ? allYears[1] : '';
    const entry = pickEvidence(p, topSkills, jd);
    const bullets = entry ? (entry.bullets || []).slice() : [];
    bullets.sort((a, b) => (E.isQuantified(b) ? 1 : 0) - (E.isQuantified(a) ? 1 : 0));
    const hero = sentence(bullets[0] || '');
    const second = sentence(bullets[1] || '');
    const edu = (p.entries.education || [])[0];
    const eduLine = edu ? [edu.title, edu.org].filter(Boolean).join(' at ') : '';
    const skillsLine = topSkills.length ? topSkills.slice(0, 4).join(', ') : 'the skills listed in my resume';
    const moreSkills = topSkills.length > 4 ? topSkills.slice(4).join(' and ') : '';
    const expTitle = entry && entry.title ? entry.title : (h.jobTitle || role);
    const expOrg = entry && entry.org ? ' at ' + entry.org : '';
    const jdTitle = jd ? (E.extractJdInfo(jd).title || '') : '';
    const targetRole = role === 'the role' && jdTitle ? jdTitle : role;
    const excited = styleKey === 'enthusiastic';
    const concise = styleKey === 'concise';
    const fresher = styleKey === 'fresher';
    const greeting = manager ? 'Dear ' + manager + ',' : 'Dear Hiring Manager,';
    const paragraphs = [];

    /* --- opening --- */
    if (fresher) {
      paragraphs.push('I am writing to apply for the ' + targetRole + ' position at ' + company + '. ' +
        (eduLine ? 'I am completing ' + eduLine.replace(/ at /, ' at ') + ', where I built a strong foundation in ' + skillsLine + '. ' : 'I have built a strong foundation in ' + skillsLine + '. ') +
        (excited ? 'I am genuinely excited about the chance to bring that foundation to your team.' : 'I am eager to contribute and keep learning with your team.'));
    } else if (concise) {
      paragraphs.push('I am applying for the ' + targetRole + ' role at ' + company + '. ' +
        (years ? 'With ' + years + '+ years of experience as a ' + (h.jobTitle || targetRole) + ', I ' : 'As a ' + (h.jobTitle || targetRole) + ', I ') +
        'bring hands-on strength in ' + skillsLine + '.');
    } else {
      paragraphs.push('I am writing to express my interest in the ' + targetRole + ' position at ' + company + '. ' +
        (years ? 'With ' + years + '+ years of experience as a ' + (h.jobTitle || targetRole) + ', I ' : 'As a ' + (h.jobTitle || targetRole) + ', I ') +
        'have built ' + (excited ? 'a real passion for ' : 'a track record of ') + 'delivering results with ' + skillsLine + '.');
    }

    /* --- body 1: evidence --- */
    const b1 = [];
    if (fresher) {
      if (entry) b1.push('During my time as ' + expTitle + expOrg + ', ' + (hero ? lowerFirst(hero) : 'I worked on practical projects that put ' + skillsLine + ' into use.'));
      if (!entry && topSkills.length) b1.push('Through academic and personal projects I have applied ' + skillsLine + ' to real problems and shipped work I am proud to show.');
    } else {
      b1.push('In my current role as ' + expTitle + expOrg + ', ' + (hero ? lowerFirst(hero) : 'I apply ' + skillsLine + ' every day.'));
    }
    if (second && !concise) b1.push(second);
    if (moreSkills && !concise) b1.push('I also work confidently with ' + moreSkills + ', which helps me collaborate across teams and pick up new tools quickly.');
    paragraphs.push(b1.join(' '));

    /* --- body 2: fit with the role / job description --- */
    const b2 = [];
    if (jd) {
      const missing = jdSkills.filter(s => ownSkills.indexOf(s) < 0).slice(0, 3);
      b2.push('The ' + targetRole + ' description stood out to me because it calls for ' + (jdSkills.length ? topSkills.slice(0, 3).join(', ') || skillsLine : skillsLine) + ' — the areas I enjoy most.' +
        (missing.length ? ' I am also actively strengthening my ' + missing.join(' and ') + ' skills so I can contribute across the full scope of the role.' : ''));
    } else {
      b2.push('What draws me to ' + company + ' is the chance to ' + (excited ? 'do the best work of my career on a team that cares about its product' : 'apply ' + skillsLine + ' to meaningful problems and keep growing in a strong team'));
      b2.push('');
    }
    if (excited) b2.push((concise ? '' : 'What stands out about ' + company + ' is its focus on quality and its people. ') + 'I would bring energy, ownership and a habit of measuring results to the team from day one.');
    else if (!concise) b2.push('I am drawn to ' + company + ' because of its reputation for quality and the opportunity to work on problems that suit my strengths. I would bring ownership, clear communication and a habit of measuring outcomes.');
    else b2.push('I would bring ownership, clear communication and measurable results from day one.');
    paragraphs.push(b2.join(' ').replace(/\s+/g, ' ').trim());

    /* --- closing --- */
    let close;
    if (concise) close = 'Thank you for your time. My resume has more detail, and I would welcome a short call to discuss how I can help ' + company + '.';
    else if (fresher) close = 'Thank you for considering my application. I would welcome the chance to talk about how my projects, skills and eagerness to learn can add value to ' + company + '.';
    else close = 'Thank you for your time and consideration. I would welcome the opportunity to discuss how my experience and ' + (topSkills[0] || 'technical') + ' skills can contribute to ' + company + '’s goals.';
    paragraphs.push(close);

    const subject = 'Application for ' + targetRole + (company !== 'your company' ? ' at ' + company : '');
    const contact = [h.email, h.phone, h.location].filter(Boolean).join(' · ');
    const greetingLine = greeting;
    const signoff = 'Sincerely,';
    const text = [name, contact, '', subject, '', greetingLine, '', paragraphs.join('\n\n'), '', signoff, name].filter((x, i) => x !== '' || i > 0).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return {
      subject: subject, greeting: greetingLine, closing: signoff, signature: name, contact: contact,
      paragraphs: paragraphs, text: text, style: styleKey, styleLabel: style.label,
      wordCount: E.countWords(paragraphs.join(' ')), engine: 'local', generatedAt: Date.now()
    };
  }

  /* =====================================================================
     DOCX (Office Open XML) — zero-dependency ZIP with stored entries
     ===================================================================== */
  let crcTable = null;
  function crc32(bytes) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); crcTable[n] = c >>> 0; }
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  const TE = new TextEncoder();
  function xmlEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function zipStore(files) {
    const chunks = [], central = [];
    let offset = 0;
    const d = new Date();
    const dosTime = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() >> 1) & 31);
    const dosDate = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    files.forEach(f => {
      const nameBytes = TE.encode(f.name);
      const data = f.data instanceof Uint8Array ? f.data : TE.encode(String(f.data));
      const crc = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true); lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, nameBytes.length, true); lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      chunks.push(local, data);
      const c = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(c.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true); cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
      c.set(nameBytes, 46);
      central.push(c);
      offset += local.length + data.length;
    });
    let centralSize = 0;
    central.forEach(c => { centralSize += c.length; });
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [end]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  function para(text, o) {
    const opt = o || {};
    const runs = String(text == null ? '' : text).split('\n').map((line, i) =>
      (i ? '<w:r><w:br/></w:r>' : '') + '<w:r>' + (opt.bold ? '<w:rPr><w:b/></w:rPr>' : '') + '<w:t xml:space="preserve">' + xmlEsc(line) + '</w:t></w:r>').join('');
    return '<w:p><w:pPr>' + (opt.style ? '<w:pStyle w:val="' + opt.style + '"/>' : '') +
      (opt.align ? '<w:jc w:val="' + opt.align + '"/>' : '') +
      '<w:spacing w:after="' + (opt.after != null ? opt.after : 140) + '" w:line="276" w:lineRule="auto"/></w:pPr>' + runs + '</w:p>';
  }
  /* blocks: [{ type: 'h1'|'h2'|'p'|'small'|'spacer', text, align }] */
  function buildDocxBlob(blocks, opts) {
    const o = opts || {};
    const body = (blocks || []).map(b => {
      switch (b.type) {
        case 'h1': return para(b.text, { style: 'Title', align: 'center', after: 60 });
        case 'h2': return para(b.text, { style: 'Heading1', after: 140 });
        case 'small': return para(b.text, { style: 'Subtitle', align: 'center', after: 60 });
        case 'spacer': return '<w:p><w:pPr><w:spacing w:after="0"/></w:pPr></w:p>';
        default: return para(b.text, { align: b.align || 'both', after: b.after != null ? b.after : 160 });
      }
    }).join('');
    const doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document ' + W_NS + '><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1224" w:right="1304" w:bottom="1224" w:left="1304" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
    const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles ' + W_NS + '>' +
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + xmlEsc(E.DOC_FONT || 'Calibri') + '" w:hAnsi="' + xmlEsc(E.DOC_FONT || 'Calibri') + '" w:cs="' + xmlEsc(E.DOC_FONT || 'Calibri') + '"/><w:sz w:val="22"/><w:color w:val="1F2937"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="40"/><w:color w:val="0B1F2A"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:sz w:val="20"/><w:color w:val="4B5563"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="0F8A5F"/></w:rPr></w:style>' +
      '</w:styles>';
    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '</Types>';
    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '</Relationships>';
    const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + xmlEsc(o.title || 'Document') + '</dc:title><dc:creator>' + xmlEsc(o.creator || 'ResumeHealth') + '</dc:creator><cp:lastModifiedBy>' + xmlEsc(o.creator || 'ResumeHealth') + '</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
    return zipStore([
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rels },
      { name: 'docProps/core.xml', data: core },
      { name: 'word/document.xml', data: doc },
      { name: 'word/styles.xml', data: styles },
      { name: 'word/_rels/document.xml.rels', data: docRels }
    ]);
  }

  function printHtml(title, bodyHtml) {
    let frame = document.getElementById('v2-print-frame');
    if (!frame) { frame = document.createElement('iframe'); frame.id = 'v2-print-frame'; frame.setAttribute('aria-hidden', 'true'); frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'; document.body.appendChild(frame); }
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + xmlEsc(title || 'Print') + '</title><style>' +
      '@page{size:A4;margin:18mm 17mm}*{box-sizing:border-box}body{font-family:Calibri,"Segoe UI",Arial,sans-serif;color:#1b2430;font-size:11pt;line-height:1.55;margin:0}' +
      'h1{font-family:Georgia,"Times New Roman",serif;font-size:22pt;margin:0 0 4pt;color:#0b1f2a;letter-spacing:-.01em}h2{font-size:10.5pt;letter-spacing:.08em;text-transform:uppercase;color:#0f8a5f;margin:14pt 0 5pt;border-bottom:1px solid #cfd8d0;padding-bottom:3pt}' +
      'p{margin:0 0 9pt}.muted{color:#5b6770;font-size:10pt}.meta{color:#475569;font-size:10pt;margin-bottom:14pt}.letter-head{margin-bottom:18pt}.sign{margin-top:14pt}hr{border:0;border-top:1px solid #d8dfd8;margin:12pt 0}' +
      '</style></head><body>' + bodyHtml + '</body></html>');
    doc.close();
    setTimeout(() => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch (e) { RH2.toast('Your browser blocked the print dialog. Use the PDF guide in the export menu.', 'error'); }
    }, 180);
  }

  function coverLetterBlocks(letter) {
    const blocks = [
      { type: 'h1', text: letter.signature, align: 'center' },
      { type: 'small', text: letter.contact || '' },
      { type: 'spacer' }, { type: 'spacer' },
      { type: 'p', text: letter.subject, after: 140 },
      { type: 'p', text: letter.greeting, after: 140 }
    ];
    letter.paragraphs.forEach(p => blocks.push({ type: 'p', text: p, after: 180 }));
    blocks.push({ type: 'p', text: letter.closing, after: 80 }, { type: 'p', text: letter.signature, after: 80 });
    return blocks;
  }
  function coverLetterHtml(letter) {
    return '<div class="letter-head"><h1>' + xmlEsc(letter.signature) + '</h1>' + (letter.contact ? '<div class="meta">' + xmlEsc(letter.contact) + '</div>' : '') + '</div>' +
      '<p><strong>' + xmlEsc(letter.subject) + '</strong></p><p>' + xmlEsc(letter.greeting) + '</p>' +
      letter.paragraphs.map(p => '<p>' + xmlEsc(p) + '</p>').join('') +
      '<div class="sign"><p>' + xmlEsc(letter.closing) + '</p><p><strong>' + xmlEsc(letter.signature) + '</strong></p></div>';
  }
  function coverLetterDocx(letter) {
    return buildDocxBlob(coverLetterBlocks(letter), { title: letter.subject, creator: letter.signature });
  }
  function composeLetterText(letter) {
    const l = letter || {};
    const paras = (l.paragraphs || []).map(p => String(p || '').trim()).filter(Boolean).join('\n\n');
    const parts = [
      String(l.signature || '').trim(), String(l.contact || '').trim(), '',
      String(l.subject || '').trim(), '',
      String(l.greeting || '').trim(), '',
      paras, '',
      String(l.closing || '').trim(), String(l.signature || '').trim()
    ];
    return parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function coverLetterText(letter) { return composeLetterText(letter); }

  /* Parse an edited plain-text letter (the textarea content) back into the structured
     letter used by previews, exports and saving. `base` supplies fallbacks + metadata. */
  const CLOSE_LINE = /^(sincerely|regards|best regards|best wishes|best|kind regards|warm regards|warmly|yours sincerely|yours faithfully|yours truly|respectfully|many thanks|thanks|thank you|with thanks|with best regards|cheers)[,.!]*$/i;
  function letterFromEditedText(text, base) {
    const b = base || {};
    const raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    const blocks = raw ? raw.split(/\n{2,}/).map(x => x.trim()).filter(Boolean) : [];
    const linesOf = blk => blk.split('\n').map(x => x.trim()).filter(Boolean);
    let signature = String(b.signature || '').trim();
    let contact = String(b.contact || '').trim();
    let subject = '', greeting = '', closing = '';
    const paragraphs = [];
    let i = 0, sigSeen = false;

    /* 1) letterhead block: name (+ contact lines) */
    if (blocks.length) {
      const head = linesOf(blocks[0]);
      const first = head[0] || '';
      if (first && !/^dear\b/i.test(first) && !CLOSE_LINE.test(first) && !/^(application for|application:|re:|subject:)/i.test(first) && first.length <= 90 && (blocks.length > 1 || head.length <= 2)) {
        signature = first;
        if (head.length > 1) contact = head.slice(1).join(' · ');
        i = 1;
      }
    }

    /* 2) greeting (and the subject line that sits just above it) */
    let g = -1;
    for (let k = i; k < blocks.length; k++) { if (/^dear\b/i.test(blocks[k])) { g = k; break; } }
    if (g >= 0) {
      const glines = linesOf(blocks[g]);
      greeting = glines[0];
      if (glines.length > 1) paragraphs.push(glines.slice(1).join('\n'));
      const between = blocks.slice(i, g);
      if (between.length === 1 && between[0].length <= 180 && linesOf(between[0]).length <= 2) subject = between[0];
      else between.forEach(x => paragraphs.push(x));
      i = g + 1;
    } else if (blocks.length > i + 1) {
      /* no greeting: accept a short single-line subject before the body */
      const first = linesOf(blocks[i]);
      if (first.length === 1 && blocks[i].length <= 110 && !/[.!?]$/.test(first[0]) && !/^(i|we|my|our|as|during|in|at|with|through|over|thank)\b/i.test(first[0])) { subject = blocks[i]; i++; }
    }

    /* 3) body paragraphs, closing and signature */
    for (; i < blocks.length; i++) {
      const lines = linesOf(blocks[i]);
      const first = lines[0] || '';
      if (!closing && CLOSE_LINE.test(first)) {
        closing = /[.,!]$/.test(first) ? first : first + ',';
        if (lines.length > 1) { signature = lines.slice(1).join(' ').slice(0, 90); sigSeen = true; }
        continue;
      }
      if (closing && lines.length === 1 && lines[0].length <= 90 && !sigSeen) {
        signature = lines[0]; sigSeen = true;
        continue;
      }
      /* anything after the closing + signature (e.g. a P.S. or enclosures line) stays in the body */
      paragraphs.push(blocks[i]);
    }
    /* tolerate a missing closing line: strip a trailing repeated signature */
    if (!closing && paragraphs.length > 1) {
      const ll = linesOf(paragraphs[paragraphs.length - 1]);
      if (ll.length === 1 && ll[0].replace(/\s+/g, ' ').toLowerCase() === signature.replace(/\s+/g, ' ').toLowerCase()) paragraphs.pop();
    }

    const cleaned = paragraphs.map(x => x.trim()).filter(Boolean);
    const styleKey = COVER_STYLES[b.style] ? b.style : 'professional';
    const out = {
      subject: subject || b.subject || '',
      greeting: greeting || b.greeting || 'Dear Hiring Manager,',
      closing: closing || b.closing || 'Sincerely,',
      signature: signature || b.signature || 'Your Name',
      contact: contact || '',
      paragraphs: cleaned,
      style: styleKey, styleLabel: (COVER_STYLES[styleKey] || COVER_STYLES.professional).label,
      engine: b.engine || 'local', generatedAt: b.generatedAt || Date.now(), edited: true
    };
    out.text = composeLetterText(out);
    out.wordCount = E.countWords(cleaned.join(' '));
    return out;
  }

  RH2.docs = { buildDocxBlob: buildDocxBlob, printHtml: printHtml, coverLetterBlocks: coverLetterBlocks, coverLetterHtml: coverLetterHtml, coverLetterDocx: coverLetterDocx, coverLetterText: coverLetterText, crc32: crc32 };
  E.COVER_STYLES = COVER_STYLES;
  E.generateCoverLetter = generateCoverLetter;
  E.composeLetterText = composeLetterText;
  E.letterFromEditedText = letterFromEditedText;

  /* =====================================================================
     INTERVIEW PREPARATION
     ===================================================================== */
  const STOP = ('a an the and or but if then than that this these those of to in on for with by from as at is are was were be been being am it its it\'s we you your our their they them he she his her i me my mine will would can could should may might must do does did have has had not no yes so such about into over under again more most other some any each few both all own same very just also while where when who whom which why how what there here out up down off only too s t don now using use used').split(/\s+/);
  const STOP_SET = {}; STOP.forEach(w => { STOP_SET[w] = true; });
  function tokenize(text) {
    return (String(text || '').toLowerCase().match(/[a-z][a-z0-9+#.'-]{1,}/g) || []).map(w => w.replace(/^[.'-]+|[.'-]+$/g, '')).filter(w => w.length > 1 && !STOP_SET[w]);
  }
  function wordHit(k, answerTokens, answerText) {
    if (!k) return false;
    if (answerText.indexOf(k) >= 0) return true;
    if (k.length >= 4 && answerTokens[k]) return true;
    if (k.endsWith('s') && answerTokens[k.slice(0, -1)]) return true;
    if (!k.endsWith('s') && answerTokens[k + 's']) return true;
    /* tolerate common word-form changes: reconcile -> reconciliation, optimize -> optimizing,
       manage -> management, secure -> security, define -> definition */
    if (k.length >= 6) {
      const stem = /e$/.test(k) ? k.slice(0, -1) : k;
      for (const t in answerTokens) {
        if (t.length >= stem.length && t.indexOf(stem) === 0) return true;
      }
    }
    return false;
  }
  function keywordHit(keyword, answerTokens, answerText) {
    const k = String(keyword || '').toLowerCase().trim();
    if (!k) return false;
    if (k.indexOf(' ') >= 0) {
      const parts = k.split(/\s+/).filter(Boolean);
      if (answerText.indexOf(k) >= 0) return true;
      const hits = parts.filter(p => !STOP_SET[p] && wordHit(p, answerTokens, answerText));
      return hits.length >= Math.max(1, Math.ceil(parts.length * 0.6));
    }
    return wordHit(k, answerTokens, answerText);
  }

  function evaluateAnswer(question, answer, opts) {
    const q = question || {};
    const text = String(answer || '').trim();
    const o = opts || {};
    const tokens = tokenize(text);
    const tokenSet = {}; tokens.forEach(t => { tokenSet[t] = (tokenSet[t] || 0) + 1; });
    const lower = text.toLowerCase();
    const keywords = (q.keywords || []).filter(Boolean);
    const matched = keywords.filter(k => keywordHit(k, tokenSet, lower));
    const missing = keywords.filter(k => matched.indexOf(k) < 0);
    const words = E.countWords(text);
    const cover = keywords.length ? matched.length / keywords.length : 0;
    const keywordScore = 50 * cover;

    /* length adequacy (25) — a strong spoken answer is typically 45–200 words */
    let lengthScore = 0;
    if (words === 0) lengthScore = 0;
    else if (words < 8) lengthScore = 4;
    else if (words < 20) lengthScore = 11;
    else if (words < 45) lengthScore = 19;
    else if (words <= 200) lengthScore = 25;
    else if (words <= 280) lengthScore = 19;
    else lengthScore = 12;

    /* structure & specificity (25) */
    const sentences = text.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 2);
    let structureScore = 0;
    const structNotes = [];
    if (sentences.length >= 3) { structureScore += 7; } else if (sentences.length === 2) { structureScore += 4; } else if (sentences.length === 1) { structureScore += 1; }
    const hasExample = /\b(example|for instance|project|internship|at (my|our)|when i|in my|during|built|developed|led|designed|implemented|created|worked on)\b/i.test(text);
    if (hasExample) { structureScore += 7; structNotes.push('concrete example'); }
    const hasNumbers = E.isQuantified(text) || /\b(first|second|third|finally|also|because|so that|result|outcome|impact)\b/i.test(text);
    if (hasNumbers) { structureScore += 5; structNotes.push('result or structure'); }
    const hasStructure = /\b(first(ly)?|second(ly)?|third(ly)?|finally|start(ed)? (by|with)|then|after that|for example|in short|to summarise|to summarize)\b/i.test(text);
    if (hasStructure) { structureScore += 3; structNotes.push('clear signposting'); }
    const avgSentence = sentences.length ? words / sentences.length : words;
    if (sentences.length >= 2 && avgSentence <= 26) structureScore += 3;
    if (/\b(i|my|me)\b/i.test(text) && q.track !== 'Technical') structureScore += 2;
    structureScore = Math.min(25, structureScore);

    const score = Math.round(Math.max(0, Math.min(100, keywordScore + lengthScore + structureScore)));
    const level = score >= 78 ? 'Strong' : score >= 60 ? 'Good' : score >= 40 ? 'Developing' : 'Needs work';
    const tone = score >= 78 ? 'good' : score >= 60 ? 'ok' : score >= 40 ? 'warn' : 'bad';

    const feedback = [];
    if (!text) feedback.push('Write or speak your answer first, then check it here.');
    else {
      if (keywords.length) {
        if (cover >= 0.75) feedback.push('Good coverage — you used ' + matched.length + ' of ' + keywords.length + ' expected points' + (matched.length ? ' (' + matched.slice(0, 5).join(', ') + ')' : '') + '.');
        else if (cover >= 0.4) feedback.push('Partial coverage: you touched on ' + (matched.join(', ') || 'some points') + '. Work in: ' + missing.slice(0, 5).join(', ') + '.');
        else feedback.push('Your answer misses the key points an interviewer listens for: ' + (missing.slice(0, 6).join(', ') || keywords.slice(0, 5).join(', ')) + '.');
      }
      if (words < 20) feedback.push('Too short (' + words + ' words). Aim for 60–150 words: give the point, one concrete example and the result.');
      else if (words > 240) feedback.push('Quite long (' + words + ' words). Lead with the answer in one sentence, then one example — aim for under 90 seconds.');
      else feedback.push('Length is in a comfortable spoken range (' + words + ' words, about ' + Math.max(15, Math.round(words / 2.3)) + ' seconds).');
      if (!hasExample) feedback.push('Add a concrete example from a project, internship or job — interviewers remember stories, not definitions.');
      if (!E.isQuantified(text) && !/\b(result|outcome|impact|improved|reduced|increased)\b/i.test(text)) feedback.push('Mention the result or impact (what changed, how much, for whom).');
      if (sentences.length && avgSentence > 30) feedback.push('Some sentences are very long. Break them up so the answer is easy to follow out loud.');
      if (!hasStructure && words > 70) feedback.push('Use signposting (\"First…\", \"For example…\", \"As a result…\") so the structure is easy to follow.');
      if (!feedback.length) feedback.push('Clear, specific and well-structured answer.');
    }

    const model = q.answer || (missing.length ? 'A strong answer covers: ' + missing.slice(0, 6).join(', ') + '. Use a specific example and finish with the result.' : 'Structure your answer as: direct point → concrete example → result.');
    return {
      score: score, level: level, tone: tone, matched: matched, missing: missing, words: words, sentences: sentences.length,
      keywordCoverage: Math.round(cover * 100), lengthScore: lengthScore, structureScore: structureScore, keywordScore: Math.round(keywordScore),
      feedback: feedback, modelAnswer: model, question: q.q || '', engine: 'local', generatedAt: Date.now()
    };
  }

  function buildMockSet(roleId, opts) {
    const o = opts || {};
    const role = (D.ROLE_BY_ID || {})[roleId] || null;
    const topics = o.topic ? [o.topic] : ((role && D.ROLE_TOPICS && D.ROLE_TOPICS[role.id]) || []);
    /* roles without mapped tech topics (design, HR, support…) get role-skill questions instead of every topic */
    const roleOnly = Boolean(role) && !o.topic && topics.length === 0;
    const allTopics = roleOnly ? [] : Object.keys(D.TECH_QUESTIONS || {}).filter(t => !topics.length || topics.indexOf(t) >= 0);
    const hr = (D.HR_QUESTIONS || []).map((q, i) => ({ id: q.id || ('hr-' + i), track: 'HR', topic: 'HR', q: q.q, keywords: q.keywords || [], answer: q.answer || '', level: q.level || 'Common' }));
    const tech = [];
    allTopics.forEach(topic => {
      ((D.TECH_QUESTIONS || {})[topic] || []).forEach((q, i) => tech.push({ id: 'tech-' + topic.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + i, track: 'Technical', topic: topic, q: q.q, keywords: q.keywords || [], answer: q.answer || '', level: q.level || 'Intermediate' }));
    });
    /* Role-specific open questions for skills the bank does not cover (only when a role is selected and no explicit topic) */
    const extra = [];
    if (role && !o.topic) {
      (role.skills || []).filter(sk => !D.TECH_QUESTIONS || !D.TECH_QUESTIONS[sk]).slice(0, 4).forEach((sk, i) => {
        extra.push({ id: 'role-' + role.id + '-' + i, track: 'Technical', topic: 'Role skills', skill: sk,
          q: 'How have you used ' + sk + ' in a real project? Walk me through what you built and the result.',
          keywords: [sk.toLowerCase(), 'project', 'built', 'result', 'example'], answer: 'Describe a real project, your specific role, how you applied ' + sk + ', and the measurable outcome. Mention a trade-off you considered.', level: 'Role-based' });
      });
    }
    const track = o.track || 'mixed';
    const count = Math.max(1, Math.min(30, o.count || 6));
    const rotate = (arr, shift) => arr.length ? arr.slice(shift % arr.length).concat(arr.slice(0, shift % arr.length)) : [];
    const seed = (o.seed || 0) + 1;
    if (track === 'hr') return rotate(hr, seed).slice(0, count);
    if (track === 'technical') {
      const pool = tech.slice();
      if (extra.length) { const step = Math.max(1, Math.floor(pool.length / (extra.length + 1))); extra.forEach((x, i) => pool.splice(Math.min(pool.length, (i + 1) * step), 0, x)); }
      return rotate(pool, seed * 2).slice(0, count);
    }
    /* mixed: alternate HR and technical */
    const h = rotate(hr, seed), t = rotate(tech.concat(extra), seed * 3);
    const out = []; let hi = 0, ti = 0;
    while (out.length < count && (hi < h.length || ti < t.length)) {
      if (hi < h.length) out.push(h[hi++]);
      if (out.length < count && ti < t.length) out.push(t[ti++]);
    }
    return out;
  }

  Object.assign(E, { evaluateAnswer, buildMockSet, tokenize });
})();
