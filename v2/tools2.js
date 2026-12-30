/* ResumeHealth V2 — tool views part 2: Cover Letter Generator (#/cover-letter),
   Interview Preparation (#/interview), Portfolio Generator (#/portfolio) and
   Skill Gap Analyzer (#/skills). */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  const E = RH2.engine || {};
  const D = RH2.data || {};
  const TS = RH2.toolsShared || {};
  const esc = RH2.esc;

  function dropCtl(st) { if (st && st.srcCtl) { try { st.srcCtl.destroy(); } catch (e) { /* ignore */ } st.srcCtl = null; } }

  /* Sign-in gate used before saving to the workspace. Returns true when signed in;
     otherwise opens a friendly modal and returns false (the caller keeps local drafts). */
  async function ensureAuth(what) {
    const auth = RH2.auth;
    if (auth) {
      try { await auth.ready(); } catch (e) { /* ignore */ }
      if (auth.currentUser()) return true;
    }
    RH2.openModal({
      title: 'Sign in to save',
      body: '<p>Create a free account or sign in to ' + esc(what) + '. Nothing is lost — your work stays as a draft in this browser until you do.</p>' +
        '<p class="v2-fine">Accounts are stored locally in this browser unless a Supabase project is configured on the server.</p>',
      footer: '<button type="button" class="btn btn-secondary" data-v2-modal-close>Keep editing</button>' +
        '<a href="#/dashboard" class="btn btn-primary" id="v2-signin-go">' + RH2.icon('user') + ' Go to sign in</a>',
      onMount: (body, close, root) => {
        const go = root.querySelector('#v2-signin-go');
        if (go) go.addEventListener('click', () => { try { close(); } catch (e) { /* ignore */ } });
      }
    });
    return false;
  }

  /* =====================================================================
     4. AI COVER LETTER GENERATOR
     ===================================================================== */
  const CL_DEFAULT_INPUTS = { company: '', role: '', manager: '', style: 'professional', jd: '' };
  let clState = { base: null, letter: null, text: null, inputs: null, aiOn: false, srcCtl: null };

  function clReadInputs(view) {
    const styleEl = view.querySelector('input[name="cl-style"]:checked');
    return {
      company: (view.querySelector('#cl-company').value || '').trim(),
      role: (view.querySelector('#cl-role').value || '').trim(),
      manager: (view.querySelector('#cl-manager').value || '').trim(),
      style: (styleEl && styleEl.value) || 'professional',
      jd: (view.querySelector('#cl-jd').value || '').trim()
    };
  }
  function clFillInputs(view, inp) {
    const i = Object.assign({}, CL_DEFAULT_INPUTS, inp || {});
    view.querySelector('#cl-company').value = i.company || '';
    view.querySelector('#cl-role').value = i.role || '';
    view.querySelector('#cl-manager').value = i.manager || '';
    view.querySelector('#cl-jd').value = i.jd || '';
    RH2.qsa('input[name="cl-style"]', view).forEach(r => { r.checked = r.value === i.style; });
  }
  function clPersistInputs(view) {
    clState.inputs = clReadInputs(view);
    RH2.store.set('cl:inputs', clState.inputs);
  }
  function clSaveDraft() {
    if (!clState.letter || !clState.base) return;
    RH2.store.set('cl:draft', { base: clState.base, inputs: clState.inputs, text: clState.text != null ? clState.text : clState.letter.text, savedAt: Date.now() });
  }
  function letterPreviewHtml(l) {
    const paras = (l.paragraphs || []);
    return '<article class="v2-letter-card">' +
      '<header class="v2-lc-head"><strong>' + esc(l.signature || 'Your Name') + '</strong>' + (l.contact ? '<span>' + esc(l.contact) + '</span>' : '') + '</header>' +
      (l.subject ? '<p class="v2-lc-subject">' + esc(l.subject) + '</p>' : '') +
      '<p>' + esc(l.greeting || 'Dear Hiring Manager,') + '</p>' +
      (paras.length ? paras.map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('') : '<p class="v2-muted">Your paragraphs will appear here as you type above.</p>') +
      '<div class="v2-lc-close"><p>' + esc(l.closing || 'Sincerely,') + '</p><p><strong>' + esc(l.signature || 'Your Name') + '</strong></p></div>' +
      '</article>';
  }
  function clPaintPreview(view) {
    const l = clState.letter;
    if (!l) return;
    const prev = view.querySelector('#cl-preview');
    if (prev) prev.innerHTML = letterPreviewHtml(l);
    const wc = view.querySelector('#cl-wc');
    if (wc) wc.textContent = l.wordCount + ' word' + (l.wordCount === 1 ? '' : 's') + ' · ' + (l.paragraphs || []).length + ' paragraph' + ((l.paragraphs || []).length === 1 ? '' : 's');
    const ta = view.querySelector('#cl-text');
    if (ta) ta.style.height = 'auto', ta.style.height = Math.min(680, Math.max(360, ta.scrollHeight + 4)) + 'px';
  }
  function clOutputHtml(l, aiOn) {
    return '<div class="v2-card v2-cl-out">' +
      '<div class="v2-card-head"><h3>Your cover letter</h3><div class="v2-cl-out-head" id="cl-out-head">' + TS.engineLabel(aiOn) +
        (aiOn ? '<button type="button" class="btn btn-secondary btn-sm" id="cl-ai-btn">' + RH2.icon('sparkles') + ' Rewrite with AI</button>' : '') + '</div></div>' +
      '<div id="cl-ai-out" aria-live="polite"></div>' +
      '<div class="v2-cl-editor-head"><label for="cl-text"><strong>Edit your letter</strong></label><span id="cl-wc" class="v2-muted"></span></div>' +
      '<textarea id="cl-text" class="v2-cl-text" rows="20" spellcheck="true" aria-describedby="cl-edit-hint"></textarea>' +
      '<p class="v2-fine" id="cl-edit-hint">Edit freely — the live preview, downloads and saved copy update as you type. Keep a blank line between paragraphs.</p>' +
      '<div class="v2-row v2-cl-actions">' +
        '<button type="button" class="btn btn-secondary btn-sm" id="cl-copy">' + RH2.icon('copy') + ' Copy</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="cl-pdf">' + RH2.icon('doc') + ' Save as PDF</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="cl-docx">' + RH2.icon('download') + ' DOCX</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="cl-txt">' + RH2.icon('download') + ' TXT</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="cl-save">' + RH2.icon('bookmark') + ' Save to dashboard</button>' +
      '</div>' +
      '<div id="cl-save-out" aria-live="polite"></div>' +
      '<h3 class="v2-cl-preview-title">Live preview</h3>' +
      '<div class="v2-letter-preview v2-letter-live" id="cl-preview"></div>' +
      '</div>';
  }
  function clPaintOutput(view) {
    const out = view.querySelector('#cl-output');
    if (!out) return;
    if (!clState.letter) {
      out.innerHTML = RH2.empty('mail', 'Your cover letter will appear here', 'Add the resume to draw from, the company and role, pick a style, then press Generate cover letter. You can edit every word afterwards and export as PDF, DOCX or TXT.', '');
      return;
    }
    out.innerHTML = clOutputHtml(clState.letter, clState.aiOn);
    const ta = out.querySelector('#cl-text');
    ta.value = clState.text != null ? clState.text : clState.letter.text;
    clPaintPreview(view);
  }
  function clShowError(view, html) {
    const err = view.querySelector('#cl-error');
    if (!err) return;
    if (!html) { err.hidden = true; err.innerHTML = ''; return; }
    err.innerHTML = RH2.icon('alert') + '<span>' + html + '</span>';
    err.hidden = false;
  }
  function clGenerate(view, quiet) {
    const inputs = clReadInputs(view);
    clState.inputs = inputs;
    RH2.store.set('cl:inputs', inputs);
    const errEl = view.querySelector('#cl-error');
    if (!inputs.company || !inputs.role) {
      clShowError(view, 'Add the <strong>company</strong> and the <strong>role</strong> you are applying for first.');
      RH2.toast('Add the company and role to generate your letter.', 'warn');
      const missing = view.querySelector(!inputs.company ? '#cl-company' : '#cl-role');
      if (missing) missing.focus();
      if (errEl) errEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return false;
    }
    const profile = RH2.resumeSource.profile();
    if (!E.isUsableProfile(profile)) {
      clShowError(view, 'Add your resume first — use the <strong>Resume Builder</strong>, or upload / paste it above. <a href="#editor" class="v2-link">Open the Resume Builder</a>');
      RH2.toast('Add your resume before generating a cover letter.', 'warn');
      if (errEl) errEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return false;
    }
    clShowError(view, '');
    const letter = E.generateCoverLetter(profile, { company: inputs.company, role: inputs.role, manager: inputs.manager, style: inputs.style, jdText: inputs.jd });
    clState.base = letter;
    clState.letter = letter;
    clState.text = letter.text;
    clSaveDraft();
    clPaintOutput(view);
    if (!quiet) RH2.toast('Cover letter ready — edit it so it sounds like you.', 'success');
    return true;
  }

  RH2.register('cover-letter', {
    title: 'Cover Letter Generator',
    async show(view) {
      dropCtl(clState);
      clState.base = null; clState.letter = null; clState.text = null;
      const aiOn = await TS.aiAvailable();
      clState.aiOn = aiOn;
      const styles = E.COVER_STYLES || {};
      view.innerHTML = '<div class="container v2-section">' +
        '<div class="v2-page-head"><div><span class="v2-eyebrow">AI Cover Letter Generator</span><h1>A tailored cover letter in seconds — then make it yours</h1>' +
        '<p class="v2-lead">Pick the resume to draw from, add the company and role, and choose a tone. The letter is built only from your real skills, projects and results. Edit every line in the box, check the live preview, then copy, save as PDF, DOCX or TXT, or store it in your dashboard.</p></div></div>' +
        '<div class="v2-grid v2-cl-layout">' +
          '<div class="v2-stack">' +
            '<div class="v2-card v2-source-card"><div class="v2-card-head"><h3>1. Which resume?</h3><span class="v2-fine">Facts come from your resume — nothing is invented</span></div><div id="cl-source"></div></div>' +
            '<div class="v2-card"><div class="v2-card-head"><h3>2. Role details</h3><button type="button" class="v2-link" id="cl-sample">Try an example</button></div>' +
              '<div class="v2-form-grid">' +
                '<label class="v2-field"><span>Company <em class="v2-req">*</em></span><input id="cl-company" type="text" maxlength="80" placeholder="e.g. Brightline Labs" autocomplete="organization"></label>' +
                '<label class="v2-field"><span>Role / position <em class="v2-req">*</em></span><input id="cl-role" type="text" maxlength="90" placeholder="e.g. Frontend Developer" autocomplete="off"></label>' +
                '<label class="v2-field v2-span-2"><span>Hiring manager <em class="v2-opt">(optional)</em></span><input id="cl-manager" type="text" maxlength="60" placeholder="e.g. Ms. Rao or Priya Sharma" autocomplete="off"></label>' +
              '</div>' +
              '<fieldset class="v2-field v2-cl-styles"><legend>Style</legend><div class="v2-radio-cards">' +
                Object.keys(styles).map(k => '<label class="v2-radio-card"><input type="radio" name="cl-style" value="' + esc(k) + '"><span class="v2-radio-body"><strong>' + esc(styles[k].label) + '</strong><span>' + esc(styles[k].hint) + '</span></span></label>').join('') +
              '</div></fieldset>' +
              '<label class="v2-field"><span>Job description <em class="v2-opt">(optional — improves tailoring)</em></span><textarea id="cl-jd" rows="5" placeholder="Paste the job posting here so the letter mirrors the words that matter to this employer." spellcheck="false"></textarea></label>' +
              '<div id="cl-error" class="v2-inline-error" role="alert" aria-live="assertive" hidden></div>' +
              '<div class="v2-row"><button type="button" class="btn btn-primary" id="cl-generate">' + RH2.icon('sparkles') + ' Generate cover letter</button><button type="button" class="btn btn-secondary" id="cl-reset">Reset</button></div>' +
            '</div>' +
          '</div>' +
          '<div class="v2-cl-output-col"><div id="cl-output" class="v2-results" aria-live="polite"></div></div>' +
        '</div>' +
        '<p class="v2-fine">Your resume is read in your browser and the letter is written by the local engine. ' + (aiOn ? 'A configured AI provider can optionally rewrite a more tailored draft.' : 'No AI provider is configured on this server, so the optional AI rewrite is unavailable — the local letter is fully editable and ready to use.') + ' Always check facts, names and tone before sending.</p>' +
      '</div>';

      /* restore inputs + draft (keeps work across navigation and reloads) */
      const storedInputs = RH2.store.get('cl:inputs', null);
      const storedDraft = RH2.store.get('cl:draft', null);
      const draftOk = Boolean(storedDraft && storedDraft.base && typeof storedDraft.text === 'string' && storedDraft.text.trim());
      const startInputs = (draftOk && storedDraft.inputs) || storedInputs || CL_DEFAULT_INPUTS;
      clFillInputs(view, startInputs);
      clState.inputs = clReadInputs(view);
      if (draftOk) {
        clState.base = storedDraft.base;
        clState.text = storedDraft.text;
        clState.letter = E.letterFromEditedText(storedDraft.text, storedDraft.base);
      }

      const reparse = RH2.debounce(() => {
        const ta = view.querySelector('#cl-text');
        if (!ta || !clState.base) return;
        clState.text = ta.value;
        clState.letter = E.letterFromEditedText(ta.value, clState.base);
        clPaintPreview(view);
        clSaveDraft();
      }, 160);

      clState.srcCtl = TS.mountSource(view.querySelector('#cl-source'), null);
      clPaintOutput(view);

      view.oninput = e => {
        const t = e.target; if (!t) return;
        if (t.id === 'cl-text') { reparse(); return; }
        if (t.id === 'cl-company' || t.id === 'cl-role' || t.id === 'cl-manager' || t.id === 'cl-jd' || t.name === 'cl-style') clPersistInputs(view);
      };
      view.onkeydown = e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.target && e.target.closest && e.target.closest('.v2-stack')) { e.preventDefault(); clGenerate(view); }
      };
      view.onclick = async e => {
        const t = e.target;
        if (!t.closest) return;
        if (t.closest('#cl-generate')) { clGenerate(view); return; }
        if (t.closest('#cl-sample')) {
          clFillInputs(view, { company: 'Brightline Labs', role: 'Frontend Developer', manager: 'Ms. Rao', style: 'professional', jd: TS.SAMPLE_JD });
          clPersistInputs(view);
          RH2.resumeSource.set({ mode: 'paste', text: E.SAMPLE_RESUME });
          clGenerate(view);
          return;
        }
        if (t.closest('#cl-reset')) {
          clState.base = null; clState.letter = null; clState.text = null; clState.inputs = null;
          RH2.store.remove('cl:draft'); RH2.store.remove('cl:inputs');
          clFillInputs(view, CL_DEFAULT_INPUTS);
          clPersistInputs(view);
          clShowError(view, '');
          clPaintOutput(view);
          RH2.toast('Cover letter cleared.', 'info');
          return;
        }
        if (!clState.letter) return;
        const ta = view.querySelector('#cl-text');
        /* flush any pending debounced edits before acting on the current text */
        if (ta && ta.value !== (clState.text != null ? clState.text : '')) { clState.text = ta.value; clState.letter = E.letterFromEditedText(ta.value, clState.base); clSaveDraft(); }
        const letter = clState.letter;
        const currentText = () => (clState.text != null ? clState.text : letter.text);
        const fileBase = () => 'Cover-Letter-' + RH2.safeFilename((clState.inputs && clState.inputs.role) || 'Role') + '-' + RH2.safeFilename((clState.inputs && clState.inputs.company) || 'Company');

        if (t.closest('#cl-copy')) {
          const ok = await RH2.copy(currentText());
          RH2.toast(ok ? 'Cover letter copied to clipboard.' : 'Could not copy automatically — select the text and copy it manually.', ok ? 'success' : 'warn');
          return;
        }
        if (t.closest('#cl-pdf')) {
          RH2.docs.printHtml('Cover letter — ' + (letter.signature || 'Application'), RH2.docs.coverLetterHtml(letter));
          RH2.toast('Print dialog opened — choose “Save as PDF” as the destination.', 'info');
          return;
        }
        if (t.closest('#cl-docx')) {
          RH2.download(RH2.docs.coverLetterDocx(letter), fileBase() + '.docx');
          RH2.toast('Cover letter downloaded as DOCX.', 'success');
          return;
        }
        if (t.closest('#cl-txt')) {
          RH2.download(currentText(), fileBase() + '.txt', 'text/plain;charset=utf-8');
          RH2.toast('Cover letter downloaded as TXT.', 'success');
          return;
        }
        if (t.closest('#cl-save')) {
          const btn = t.closest('#cl-save');
          const inputs = clState.inputs || clReadInputs(view);
          const saveLetter = letter, saveText = currentText();
          const okUser = await ensureAuth('save this cover letter to your dashboard');
          if (!okUser) return;
          const out = view.querySelector('#cl-save-out');
          btn.disabled = true; if (out) out.innerHTML = RH2.loading('Saving to your workspace…');
          const title = (inputs.role || 'Cover letter') + (inputs.company ? ' — ' + inputs.company : '');
          let res;
          try { res = await RH2.db.save('cover_letter', { title: title, data: { letter: saveLetter, inputs: inputs, text: saveText } }); }
          catch (err) { res = { ok: false, error: (err && err.message) || 'Could not save right now.' }; }
          btn.disabled = false;
          const out2 = view.querySelector('#cl-save-out');
          if (res && res.ok) {
            if (out2) out2.innerHTML = RH2.alert('success', '<strong>Saved to your dashboard.</strong> Find it under <a href="#/dashboard" class="v2-link">My Dashboard → Cover letters &amp; jobs</a>.');
            RH2.toast('Cover letter saved to your dashboard.', 'success');
          } else if (out2) {
            out2.innerHTML = RH2.alert('error', '<strong>Could not save:</strong> ' + esc((res && res.error) || 'Please try again.') + ' Your draft is still here in the browser.');
          }
          return;
        }
        if (t.closest('#cl-ai-btn')) {
          const btn = t.closest('#cl-ai-btn'); const out = view.querySelector('#cl-ai-out');
          if (!btn || !out) return;
          btn.disabled = true; out.innerHTML = RH2.loading('Asking the configured AI provider to rewrite your letter…');
          const inputs = clState.inputs || clReadInputs(view);
          const messages = [
            { role: 'system', content: 'You are an expert cover letter writer. Rewrite the candidate’s cover letter so it is specific, natural, confident and free of clichés. Use ONLY facts present in the current letter and resume — never invent employers, degrees, dates, metrics or skills. Keep the same overall structure: name line, contact line, blank line, subject line, blank line, greeting, then 3–4 body paragraphs separated by blank lines, then closing and the candidate’s name. Return only the plain-text letter, 220–320 words, no commentary.' },
            { role: 'user', content: 'COMPANY: ' + inputs.company + '\nROLE: ' + inputs.role + '\nSTYLE: ' + ((E.COVER_STYLES[inputs.style] || {}).label || inputs.style) + (inputs.manager ? '\nHIRING MANAGER: ' + inputs.manager : '') + (inputs.jd ? '\nJOB DESCRIPTION:\n' + inputs.jd.slice(0, 4000) : '') + '\n\nCURRENT LETTER:\n' + currentText().slice(0, 7000) }
          ];
          const r = await TS.runAi(messages, 900);
          const out2 = view.querySelector('#cl-ai-out'); const ta2 = view.querySelector('#cl-text');
          if (!out2 || !ta2) return;
          if (r.ok && r.data && r.data.text && r.data.text.trim()) {
            const text = r.data.text.trim();
            clState.base = E.letterFromEditedText(text, clState.base);
            clState.base.engine = 'ai';
            clState.base.generatedAt = Date.now();
            clState.text = text;
            clState.letter = E.letterFromEditedText(text, clState.base);
            ta2.value = text;
            clPaintPreview(view);
            clSaveDraft();
            out2.innerHTML = RH2.alert('success', '<strong>Rewritten by AI' + (r.data.provider || r.data.model ? ' (' + esc(r.data.provider || r.data.model) + ')' : '') + '.</strong> Review every sentence — AI can make mistakes — and edit anything that does not sound like you.');
            RH2.toast('Cover letter rewritten — review and edit before sending.', 'success');
          } else {
            out2.innerHTML = TS.aiErrorHtml('cl-ai-err', r);
          }
          const btn2 = view.querySelector('#cl-ai-btn'); if (btn2) btn2.disabled = false;
        }
      };
    },
    hide() { dropCtl(clState); }
  });

  /* =====================================================================
     5. AI INTERVIEW PREPARATION
     ===================================================================== */
  const IV_TOPICS = Object.keys(D.TECH_QUESTIONS || {}).filter(k => !(D.ROLE_BY_ID || {})[k]);
  const IV_COUNTS = [5, 6, 8, 10];
  let ivState = { roleId: '', track: 'mixed', topic: '', count: 6, set: [], index: 0, results: {}, started: false, finished: false, seed: 0, log: [] };

  function ivRole() { return (D.ROLE_BY_ID || {})[ivState.roleId] || null; }
  function ivRoleName() { const r = ivRole(); return r ? r.name : 'General practice'; }
  function ivSavePrefs() { RH2.store.set('iv:prefs', { roleId: ivState.roleId, track: ivState.track, topic: ivState.topic, count: ivState.count }); }
  function ivSaveLog() { RH2.store.set('interview:log', ivState.log.slice(0, 120)); }
  function ivStat(icon, value, label, sub) {
    return '<div class="v2-stat"><span class="v2-stat-ico">' + RH2.icon(icon) + '</span><strong>' + esc(String(value)) + '</strong><span class="v2-stat-label">' + esc(label) + '</span>' + (sub ? '<span class="v2-stat-sub">' + esc(sub) + '</span>' : '') + '</div>';
  }
  function ivLevelTone(level) { return level === 'Strong' ? 'good' : level === 'Good' ? 'ok' : level === 'Developing' ? 'warn' : 'bad'; }
  function ivSetupNote() {
    const role = ivRole();
    if (ivState.track === 'hr') return 'Behavioural interview: ' + ((D.HR_QUESTIONS || []).length) + ' questions on motivation, strengths, teamwork, conflict and goals.';
    if (ivState.track === 'technical') {
      if (ivState.topic) return 'Technical drill on ' + ivState.topic + ' — ' + (((D.TECH_QUESTIONS || {})[ivState.topic] || []).length) + ' questions in the bank.';
      if (role) return 'Technical questions for ' + role.name + ' — mapped topics plus role-specific scenarios.';
      return 'Technical questions across Java, Python, SQL, HTML, CSS, JavaScript, React, DBMS and DSA.';
    }
    return 'Mixed interview: HR and technical questions alternate' + (role ? ' for ' + role.name : '') + (ivState.topic ? ', focused on ' + ivState.topic : '') + '.';
  }
  function ivUpdateWc(view) {
    const ta = view.querySelector('#iv-answer'), wc = view.querySelector('#iv-wc');
    if (!ta || !wc) return;
    const w = E.countWords(ta.value.trim());
    const secs = w ? Math.max(5, Math.round((w / 2.3) / 5) * 5) : 0;
    wc.textContent = w + ' word' + (w === 1 ? '' : 's') + ' · about ' + secs + ' sec';
  }
  function ivPaintSetup(view) {
    const card = view.querySelector('#iv-setup'); if (!card) return;
    card.hidden = Boolean(ivState.started);
    RH2.qsa('[data-iv-track]', view).forEach(b => { const on = b.dataset.ivTrack === ivState.track; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const topicSel = view.querySelector('#iv-topic');
    if (topicSel) { topicSel.disabled = ivState.track === 'hr'; topicSel.value = ivState.track === 'hr' ? '' : ivState.topic; }
    const note = view.querySelector('#iv-setup-note'); if (note) note.textContent = ivSetupNote();
  }
  function ivAnswerHtml(q) {
    return '<div class="v2-iv-answer-box">' +
      '<label class="v2-field"><span>Your answer</span><textarea id="iv-answer" rows="7" placeholder="Answer the way you would say it out loud — a direct point, one concrete example and the result." aria-describedby="iv-wc"></textarea></label>' +
      '<div class="v2-iv-answer-meta"><span id="iv-wc" class="v2-muted">0 words · about 0 sec</span><button type="button" class="v2-link" id="iv-model-btn" aria-expanded="false" aria-controls="iv-model">Show a model answer</button></div>' +
      '<div id="iv-model" class="v2-iv-model" hidden><strong>Model answer</strong><p>' + esc(q.answer || 'Use a specific example and finish with the result.') + '</p></div>' +
      '<div class="v2-row"><button type="button" class="btn btn-primary" id="iv-eval">' + RH2.icon('check') + ' Evaluate my answer</button><button type="button" class="btn btn-secondary" id="iv-skip">Skip question</button></div>' +
      '<p class="v2-fine">Tip: press Ctrl + Enter to evaluate. Feedback comes from the local engine: expected points covered, answer length, structure and specificity.</p>' +
      '</div>';
  }
  function ivResultHtml(q, rec, st) {
    const r = rec.res;
    const last = st.index >= st.set.length - 1;
    const totalPts = r.matched.length + r.missing.length;
    return '<div class="v2-iv-result" id="iv-res">' +
      '<div class="v2-iv-score"><div class="v2-ring-wrap">' + RH2.scoreRing(r.score, { label: 'Answer score', size: 116 }) + '</div>' +
        '<div class="v2-iv-verdict"><h3>Answer score: ' + r.score + '/100 ' + RH2.pill(r.level, ivLevelTone(r.level)) + '</h3>' +
        '<p class="v2-muted">' + r.words + ' words · ' + r.sentences + ' sentence' + (r.sentences === 1 ? '' : 's') + ' · ' + r.matched.length + ' of ' + totalPts + ' expected points covered</p>' +
        RH2.barRow('Expected points covered', r.keywordCoverage, r.matched.length + ' / ' + totalPts) +
        RH2.barRow('Answer length', Math.round(100 * r.lengthScore / 25), r.words + ' words') +
        RH2.barRow('Structure & examples', Math.round(100 * r.structureScore / 25), r.structureScore + ' / 25') +
        '</div></div>' +
      ((r.matched.length || r.missing.length) ? '<div class="v2-iv-points"><div><strong>Points you covered</strong><div class="v2-chips">' + (r.matched.length ? r.matched.map(k => RH2.pill(k, 'good')).join('') : '<span class="v2-muted">None yet</span>') + '</div></div>' +
        '<div><strong>Points to add</strong><div class="v2-chips">' + (r.missing.length ? r.missing.map(k => RH2.pill(k, 'warn')).join('') : '<span class="v2-muted">All covered</span>') + '</div></div></div>' : '') +
      '<div class="v2-iv-feedback"><h4>Feedback</h4><ul class="v2-plain-list">' + r.feedback.map(f => '<li>' + esc(f) + '</li>').join('') + '</ul></div>' +
      '<details class="v2-iv-model-open"><summary>Model answer</summary><p>' + esc(r.modelAnswer) + '</p></details>' +
      '<details class="v2-iv-your"><summary>Your answer</summary><p>' + esc(rec.answer).replace(/\n/g, '<br>') + '</p></details>' +
      '<div class="v2-row v2-iv-result-actions"><button type="button" class="btn btn-primary" id="iv-next">' + (last ? 'See my results' : 'Next question') + ' ' + RH2.icon('arrow') + '</button><button type="button" class="btn btn-secondary" id="iv-finish">Finish session</button></div>' +
      '</div>';
  }
  function ivSummaryHtml() {
    const st = ivState;
    const answers = st.set.map(q => ({ q: q, rec: st.results[q.id] })).filter(x => x.rec);
    if (!answers.length) {
      return '<div class="v2-card" id="iv-summary">' + RH2.empty('mic', 'No answers evaluated yet', 'Answer at least one question to see how you did.', '<button type="button" class="btn btn-primary btn-sm" id="iv-setup-back">Change settings</button>') + '</div>';
    }
    const avgOf = arr => arr.length ? Math.round(arr.reduce((s, x) => s + x.rec.res.score, 0) / arr.length) : null;
    const avg = avgOf(answers);
    const best = answers.slice().sort((a, b) => b.rec.res.score - a.rec.res.score)[0];
    const hr = answers.filter(x => x.q.track === 'HR'), tech = answers.filter(x => x.q.track === 'Technical');
    const badge = avg >= 78 ? ['Interview ready', 'good'] : avg >= 60 ? ['On track', 'ok'] : avg >= 40 ? ['Keep practising', 'warn'] : ['Needs practice', 'bad'];
    return '<div class="v2-card v2-iv-summary" id="iv-summary">' +
      '<div class="v2-result-hero"><div class="v2-ring-wrap">' + RH2.scoreRing(avg, { label: 'Session average', size: 148 }) + '<div class="v2-ring-grade">' + RH2.pill(badge[0], badge[1]) + '</div></div>' +
      '<div class="v2-result-summary"><h2>Session summary <span class="v2-muted">· ' + esc(ivRoleName()) + '</span></h2>' +
      '<p class="v2-lead v2-lead-sm">You answered <strong>' + answers.length + ' of ' + st.set.length + '</strong> questions with an average score of <strong>' + avg + '/100</strong>. ' + (avg >= 70 ? 'Strong work — review the model answers for anything below 70 and try those again.' : 'Review the model answers, then start a new set to measure your improvement.') + '</p>' +
      '<div class="v2-grid v2-grid-4 v2-stats">' +
        ivStat('mic', answers.length + ' / ' + st.set.length, 'Questions answered', 'this session') +
        ivStat('star', best.rec.res.score, 'Best answer', best.q.track + ' · ' + best.q.topic) +
        ivStat('user', hr.length ? avgOf(hr) : '—', 'HR average', hr.length + ' answer' + (hr.length === 1 ? '' : 's')) +
        ivStat('code', tech.length ? avgOf(tech) : '—', 'Technical average', tech.length + ' answer' + (tech.length === 1 ? '' : 's')) +
      '</div>' +
      '<div class="v2-row"><button type="button" class="btn btn-primary" id="iv-restart">' + RH2.icon('refresh') + ' New question set</button><button type="button" class="btn btn-secondary" id="iv-setup-back">Change settings</button></div>' +
      '</div></div>' +
      '<div class="v2-card"><h3>Question by question</h3><div class="v2-iv-review">' + answers.map(x => '<div class="v2-iv-review-row"><span class="v2-iv-review-n">' + (st.set.indexOf(x.q) + 1) + '</span><div class="v2-iv-review-text"><strong>' + esc(x.q.q) + '</strong><span class="v2-muted">' + esc(x.q.track) + ' · ' + esc(x.q.topic) + ' · ' + x.rec.res.words + ' words</span></div><span class="v2-pill v2-pill-' + ivLevelTone(x.rec.res.level) + '">' + x.rec.res.score + ' · ' + esc(x.rec.res.level) + '</span></div>').join('') + '</div></div>' +
      '</div>';
  }
  function ivPaintStage(view) {
    const stage = view.querySelector('#iv-stage'); if (!stage) return;
    const st = ivState;
    if (!st.started) { stage.innerHTML = ''; return; }
    if (st.finished) { stage.innerHTML = ivSummaryHtml(); return; }
    const q = st.set[st.index]; if (!q) { stage.innerHTML = ''; return; }
    const rec = st.results[q.id];
    const done = Object.keys(st.results).length;
    const pct = Math.round(100 * (st.index + (rec ? 1 : 0)) / st.set.length);
    stage.innerHTML = '<div class="v2-card v2-iv-run" id="iv-run">' +
      '<div class="v2-iv-run-head"><div><span class="v2-eyebrow">Question ' + (st.index + 1) + ' of ' + st.set.length + '</span>' +
        '<div class="v2-pills-row"><span class="v2-pill">' + esc(q.track) + '</span><span class="v2-pill">' + esc(q.topic) + '</span><span class="v2-pill">' + esc(q.level || 'Common') + '</span></div></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="iv-end">End session</button></div>' +
      '<div class="v2-bar-track v2-iv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + st.set.length + '" aria-valuenow="' + (st.index + (rec ? 1 : 0)) + '" aria-label="Interview progress"><span class="v2-bar-fill v2-bar-good" style="width:' + pct + '%"></span></div>' +
      '<p class="v2-fine v2-iv-count">' + done + ' of ' + st.set.length + ' answered</p>' +
      '<h2 class="v2-iv-q" tabindex="-1">' + esc(q.q) + '</h2>' +
      (rec ? ivResultHtml(q, rec, st) : ivAnswerHtml(q)) +
      '</div>';
  }
  function ivPaintProgress(view) {
    const host = view.querySelector('#iv-progress'); if (!host) return;
    const log = ivState.log || [];
    const head = '<div class="v2-card-head"><h3>Your practice history</h3>' + (log.length ? '<a href="#/dashboard" class="v2-link">Open in dashboard</a>' : '') + '</div>';
    if (!log.length) {
      host.innerHTML = '<div class="v2-card">' + head + RH2.empty('trending', 'No practice history yet', 'Every evaluated answer is saved in this browser — and synced to your dashboard when you are signed in — so you can watch your scores improve.', '') + '</div>';
      return;
    }
    const sum = arr => arr.reduce((s, x) => s + (Number(x.score) || 0), 0);
    const avg = Math.round(sum(log) / log.length);
    const best = Math.max.apply(null, log.map(x => Number(x.score) || 0));
    const hr = log.filter(x => x.track === 'HR'), tech = log.filter(x => x.track === 'Technical');
    const avgOf = arr => arr.length ? Math.round(sum(arr) / arr.length) + '%' : '—';
    host.innerHTML = '<div class="v2-card">' + head +
      '<div class="v2-grid v2-grid-4 v2-stats">' +
        ivStat('mic', log.length, 'Answers evaluated', 'across all roles') +
        ivStat('gauge', avg, 'Average score', 'out of 100') +
        ivStat('star', best, 'Best answer', 'personal best') +
        ivStat('trending', avgOf(hr), 'HR average', hr.length + ' HR answer' + (hr.length === 1 ? '' : 's')) +
      '</div>' +
      '<div class="v2-iv-log">' + log.slice(0, 6).map(x => '<div class="v2-iv-log-row"><span class="v2-pill v2-pill-' + ivLevelTone(x.level) + '">' + esc(String(x.score)) + ' · ' + esc(x.level || '') + '</span><div class="v2-iv-log-text"><strong>' + esc(x.question || 'Question') + '</strong><span class="v2-muted">' + esc(x.roleName || 'General practice') + ' · ' + esc(x.track || '') + (x.topic && x.topic !== x.track ? ' · ' + esc(x.topic) : '') + ' · ' + esc(RH2.timeAgo(x.at)) + '</span></div></div>').join('') + '</div>' +
      '<p class="v2-fine">Technical average: ' + avgOf(tech) + '. Showing your 6 most recent answers — sign in to keep a longer, synced history in <a href="#/dashboard" class="v2-link">My Dashboard</a>.</p>' +
      '</div>';
  }
  function ivStart(view, newSeed) {
    const track = ivState.track;
    const topic = track === 'hr' ? '' : ivState.topic;
    if (newSeed) ivState.seed = (ivState.seed || 0) + 1;
    const set = E.buildMockSet(ivState.roleId, { track: track, topic: topic, count: ivState.count, seed: ivState.seed });
    if (!set || !set.length) { RH2.toast('No questions match those settings — try another track, topic or role.', 'warn'); return; }
    ivState.set = set; ivState.index = 0; ivState.results = {}; ivState.started = true; ivState.finished = false;
    ivSavePrefs();
    ivPaintSetup(view); ivPaintStage(view); ivPaintProgress(view);
    const stage = view.querySelector('#iv-stage');
    if (stage && stage.scrollIntoView) setTimeout(() => {
      try { stage.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* ignore */ }
      const ta = view.querySelector('#iv-answer'); if (ta) { try { ta.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
    }, 40);
  }
  async function ivRecordProgress(q, res) {
    if (!RH2.progress || !RH2.progress.recordInterview) return;
    try {
      const r = await RH2.progress.recordInterview({ roleId: ivState.roleId || 'general', roleName: ivRoleName(), question: q.q, track: q.track, topic: q.topic, score: res.score, level: res.level });
      if (r && r.ok === false && r.error !== 'auth') RH2.toast('Progress could not be synced to your account: ' + r.error, 'warn');
    } catch (e) { /* progress sync is best-effort */ }
  }
  function ivEvaluate(view) {
    const ta = view.querySelector('#iv-answer'); if (!ta) return;
    const text = ta.value.trim();
    if (E.countWords(text) < 3) { RH2.toast('Write at least a few words before evaluating — aim for 60–150 words.', 'warn'); ta.focus(); return; }
    const q = ivState.set[ivState.index]; if (!q) return;
    const first = !ivState.results[q.id];
    const res = E.evaluateAnswer(q, text);
    ivState.results[q.id] = { answer: text, res: res };
    if (first) {
      ivState.log.unshift({ at: Date.now(), roleId: ivState.roleId || 'general', roleName: ivRoleName(), question: q.q, track: q.track, topic: q.topic, score: res.score, level: res.level });
      if (ivState.log.length > 120) ivState.log.length = 120;
      ivSaveLog();
      ivRecordProgress(q, res);
    }
    ivPaintStage(view); ivPaintProgress(view);
    setTimeout(() => { const r = view.querySelector('#iv-res'); if (r && r.scrollIntoView) { try { r.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ } } }, 40);
  }
  function ivFinish(view) {
    if (!Object.keys(ivState.results).length) { RH2.toast('Evaluate at least one answer to see your results.', 'warn'); return; }
    ivState.finished = true; ivState.started = true;
    ivPaintSetup(view); ivPaintStage(view); ivPaintProgress(view);
    setTimeout(() => { const r = view.querySelector('#iv-summary'); if (r && r.scrollIntoView) { try { r.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* ignore */ } } }, 40);
  }
  function ivEnd(view) {
    if (!Object.keys(ivState.results).length) {
      ivState.started = false; ivState.finished = false;
      ivPaintSetup(view); ivPaintStage(view); ivPaintProgress(view);
      RH2.toast('Session ended — no answers were evaluated.', 'info');
      return;
    }
    ivFinish(view);
  }
  function ivAdvance(view) {
    if (ivState.index >= ivState.set.length - 1) { ivEnd(view); return; }
    ivState.index += 1;
    ivPaintStage(view); ivPaintProgress(view);
    const stage = view.querySelector('#iv-stage');
    if (stage && stage.scrollIntoView) { try { stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ } }
    const ta = view.querySelector('#iv-answer'); if (ta) { try { ta.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  RH2.register('interview', {
    title: 'Interview Preparation',
    async show(view) {
      /* Returning to the page always starts at setup: preferences and history are kept,
         but a previous session's question or summary is not left hanging on screen. */
      ivState.started = false; ivState.finished = false;
      ivState.set = []; ivState.results = {}; ivState.index = 0;
      const p = RH2.store.get('iv:prefs', null) || {};
      ivState.roleId = (p.roleId && (D.ROLE_BY_ID || {})[p.roleId]) ? p.roleId : '';
      ivState.track = ['mixed', 'hr', 'technical'].indexOf(p.track) >= 0 ? p.track : 'mixed';
      ivState.topic = IV_TOPICS.indexOf(p.topic) >= 0 ? p.topic : '';
      ivState.count = IV_COUNTS.indexOf(Number(p.count)) >= 0 ? Number(p.count) : 6;
      const storedLog = RH2.store.get('interview:log', []);
      ivState.log = Array.isArray(storedLog) ? storedLog.filter(x => x && typeof x.score === 'number') : [];

      const roleOpts = '<option value="">General — mixed tracks</option>' + (D.ROLES || []).map(r => '<option value="' + esc(r.id) + '">' + esc(r.name + (r.field ? ' — ' + r.field : '')) + '</option>').join('');
      const topicOpts = '<option value="">Match my role</option>' + IV_TOPICS.map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('');
      const countOpts = IV_COUNTS.map(n => '<option value="' + n + '">' + n + ' questions</option>').join('');
      const trackBtns = [['mixed', 'Mixed'], ['hr', 'HR / behavioural'], ['technical', 'Technical']].map(t => '<button type="button" class="v2-seg-btn' + (ivState.track === t[0] ? ' is-on' : '') + '" data-iv-track="' + t[0] + '" aria-pressed="' + (ivState.track === t[0]) + '">' + t[1] + '</button>').join('');

      view.innerHTML = '<div class="container v2-section">' +
        '<div class="v2-page-head"><div><span class="v2-eyebrow">AI Interview Preparation</span><h1>Practise real interview questions and get honest feedback</h1>' +
        '<p class="v2-lead">Choose a role and track — HR, technical or both — answer in your own words, and get instant scoring on the points an interviewer listens for. Every answer comes with specific feedback and a model answer, and your scores are tracked over time.</p></div></div>' +
        '<div class="v2-card v2-iv-setup" id="iv-setup">' +
          '<div class="v2-card-head"><h3>Set up your mock interview</h3><span class="v2-fine">Question banks: ' + ((D.HR_QUESTIONS || []).length) + ' HR questions · 9 technical subjects · 20 role profiles</span></div>' +
          '<div class="v2-form-grid v2-iv-form">' +
            '<label class="v2-field"><span>Target role</span><select id="iv-role">' + roleOpts + '</select></label>' +
            '<div class="v2-field"><span class="v2-label" id="iv-track-label">Interview track</span><div class="v2-seg" role="group" aria-labelledby="iv-track-label">' + trackBtns + '</div></div>' +
            '<label class="v2-field"><span>Technical topic</span><select id="iv-topic">' + topicOpts + '</select></label>' +
            '<label class="v2-field"><span>Number of questions</span><select id="iv-count">' + countOpts + '</select></label>' +
          '</div>' +
          '<p class="v2-fine" id="iv-setup-note"></p>' +
          '<div class="v2-row"><button type="button" class="btn btn-primary" id="iv-start">' + RH2.icon('play') + ' Start mock interview</button></div>' +
        '</div>' +
        '<div id="iv-stage" aria-live="polite"></div>' +
        '<div id="iv-progress" class="v2-iv-progress"></div>' +
        '<p class="v2-fine">Scoring runs locally from the points an interviewer listens for (keywords, length, structure, examples and results). It is practice guidance, not a prediction of any real interview outcome. Your history is stored in this browser and — when you are signed in — in your dashboard.</p>' +
      '</div>';

      const roleSel = view.querySelector('#iv-role'), topicSel = view.querySelector('#iv-topic'), countSel = view.querySelector('#iv-count');
      roleSel.value = ivState.roleId; topicSel.value = ivState.topic; countSel.value = String(ivState.count);
      ivPaintSetup(view); ivPaintStage(view); ivPaintProgress(view);

      const onField = e => {
        const t = e.target; if (!t || !t.id) return;
        if (t.id === 'iv-answer') { ivUpdateWc(view); return; }
        if (t.id === 'iv-role') { ivState.roleId = (D.ROLE_BY_ID || {})[t.value] ? t.value : ''; ivSavePrefs(); ivPaintSetup(view); }
        else if (t.id === 'iv-topic') { ivState.topic = IV_TOPICS.indexOf(t.value) >= 0 ? t.value : ''; ivSavePrefs(); ivPaintSetup(view); }
        else if (t.id === 'iv-count') { const n = Number(t.value); ivState.count = IV_COUNTS.indexOf(n) >= 0 ? n : 6; ivSavePrefs(); }
      };
      view.oninput = onField;
      view.onchange = onField;
      view.onkeydown = e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.target && e.target.id === 'iv-answer') { e.preventDefault(); ivEvaluate(view); }
      };
      view.onclick = e => {
        const t = e.target; if (!t || !t.closest) return;
        const trackBtn = t.closest('[data-iv-track]');
        if (trackBtn) {
          if (!ivState.started) {
            const next = trackBtn.dataset.ivTrack;
            ivState.track = ['mixed', 'hr', 'technical'].indexOf(next) >= 0 ? next : 'mixed';
            if (ivState.track === 'hr') ivState.topic = '';
            ivSavePrefs(); ivPaintSetup(view);
          }
          return;
        }
        if (t.closest('#iv-start')) { ivStart(view, false); return; }
        const modelBtn = t.closest('#iv-model-btn');
        if (modelBtn) {
          const box = view.querySelector('#iv-model');
          if (box) {
            box.hidden = !box.hidden;
            modelBtn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
            modelBtn.textContent = box.hidden ? 'Show a model answer' : 'Hide model answer';
          }
          return;
        }
        if (t.closest('#iv-eval')) { ivEvaluate(view); return; }
        if (t.closest('#iv-skip') || t.closest('#iv-next')) { ivAdvance(view); return; }
        if (t.closest('#iv-finish') || t.closest('#iv-end')) { ivEnd(view); return; }
        if (t.closest('#iv-restart')) { ivStart(view, true); return; }
        if (t.closest('#iv-setup-back')) {
          ivState.started = false; ivState.finished = false;
          ivPaintSetup(view); ivPaintStage(view); ivPaintProgress(view);
          const card = view.querySelector('#iv-setup');
          if (card && card.scrollIntoView) { try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* ignore */ } }
        }
      };
    }
  });

  /* =====================================================================
     6. PORTFOLIO WEBSITE GENERATOR
     ===================================================================== */
  const PF_DEFAULT_OPTS = { design: 'emerald', theme: 'light', font: 'sans', accent: '#0f8a5f', tagline: '', availability: 'Open to opportunities' };
  let pfState = { data: null, profile: null, opts: Object.assign({}, PF_DEFAULT_OPTS), srcCtl: null, published: null, busy: false, mobile: false, timer: null };
  function PF() { return window.RH2Portfolio || {}; }
  function pfSaveOpts() { RH2.store.set('pf:opts', pfState.opts); }
  function pfValidAccent(v) { return /^#[0-9a-f]{6}$/i.test(String(v || '')); }
  function pfLoadOpts() {
    const stored = RH2.store.get('pf:opts', null);
    const designs = (PF().DESIGNS || []).map(d => d.id), fonts = (PF().FONTS || []).map(f => f.id);
    const o = Object.assign({}, PF_DEFAULT_OPTS, stored && typeof stored === 'object' ? stored : {});
    if (designs.length && designs.indexOf(o.design) < 0) o.design = PF_DEFAULT_OPTS.design;
    if (fonts.length && fonts.indexOf(o.font) < 0) o.font = PF_DEFAULT_OPTS.font;
    o.theme = o.theme === 'dark' ? 'dark' : 'light';
    o.accent = pfValidAccent(o.accent) ? String(o.accent).toLowerCase() : PF_DEFAULT_OPTS.accent;
    o.tagline = String(o.tagline || '').slice(0, 320);
    o.availability = String(o.availability || PF_DEFAULT_OPTS.availability).slice(0, 70);
    return o;
  }
  function pfUsable() { return Boolean(pfState.profile && E.isUsableProfile(pfState.profile)); }
  function pfRebuild() {
    if (!pfUsable()) { pfState.data = null; pfState.published = null; return false; }
    pfState.data = E.buildPortfolioData(pfState.profile, pfState.opts);
    return true;
  }
  function pfPaintControls(view) {
    const o = pfState.opts;
    RH2.qsa('[data-design]', view).forEach(b => { const on = b.dataset.design === o.design; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const font = view.querySelector('#pf-font'); if (font) font.value = o.font;
    RH2.qsa('[data-pf-theme]', view).forEach(b => { const on = b.dataset.pfTheme === o.theme; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    RH2.qsa('#pf-accents [data-accent]', view).forEach(b => { const on = String(b.dataset.accent).toLowerCase() === String(o.accent).toLowerCase(); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function pfFillControls(view) {
    const o = pfState.opts;
    pfPaintControls(view);
    const custom = view.querySelector('#pf-accent-custom'); if (custom) custom.value = pfValidAccent(o.accent) ? o.accent : PF_DEFAULT_OPTS.accent;
    const tag = view.querySelector('#pf-tagline'); if (tag && document.activeElement !== tag) tag.value = o.tagline || '';
    const av = view.querySelector('#pf-availability'); if (av && document.activeElement !== av) av.value = o.availability || '';
  }
  function pfPaintShare(view) {
    const host = view.querySelector('#pf-share-body'); if (!host) return;
    const data = pfState.data;
    if (!data) {
      host.innerHTML = '<p class="v2-muted">Generate a portfolio first — then download it as a single HTML file, copy a self-contained link, or publish a short public URL.</p>';
      return;
    }
    const keepOut = host.querySelector('#pf-publish-out');
    const outHtml = keepOut ? keepOut.innerHTML : '';
    const localUrl = E.portfolioUrl(data);
    const pub = pfState.published;
    const link = pub ? pub.full : localUrl;
    host.innerHTML =
      '<div class="v2-field"><span class="v2-label">Ready-to-share link <em class="v2-opt">' + (pub ? '— published short URL' : '— self-contained: your portfolio data is encoded in the link') + '</em></span>' +
      '<div class="v2-copy-row"><input type="text" id="pf-share-url" readonly value="' + esc(link) + '" aria-label="Portfolio share link" spellcheck="false">' +
      '<button type="button" class="btn btn-secondary btn-sm" id="pf-copy">' + RH2.icon('copy') + ' Copy</button>' +
      '<a class="btn btn-secondary btn-sm" id="pf-open" href="' + esc(link) + '" target="_blank" rel="noopener">' + RH2.icon('external') + ' Open</a></div></div>' +
      '<div class="v2-row v2-pf-actions">' +
        '<button type="button" class="btn btn-secondary" id="pf-download">' + RH2.icon('download') + ' Download HTML</button>' +
        '<button type="button" class="btn btn-primary" id="pf-publish">' + RH2.icon('globe') + (pub ? ' Publish again (new link)' : ' Publish public URL') + '</button>' +
      '</div>' +
      '<div id="pf-publish-out" aria-live="polite">' + outHtml + '</div>' +
      '<p class="v2-fine">' + (pub ? 'Your portfolio is published at <code>' + esc(pub.full) + '</code> — anyone with the link can view it. Each publish creates a new link so you can keep the old one live.' : 'Downloading the HTML file and the self-contained link work with no server at all. A short public URL needs the server database (Supabase) to be configured — if it is missing you will see exact setup instructions instead of a broken link.') + '</p>';
  }
  function pfPaint(view) {
    const stage = view.querySelector('#pf-stage'); if (!stage) return;
    const data = pfState.data;
    pfPaintControls(view);
    const dBtn = view.querySelector('#pf-desktop'), mBtn = view.querySelector('#pf-mobile');
    if (dBtn && mBtn) {
      dBtn.classList.toggle('is-on', !pfState.mobile); dBtn.setAttribute('aria-pressed', String(!pfState.mobile));
      mBtn.classList.toggle('is-on', pfState.mobile); mBtn.setAttribute('aria-pressed', String(pfState.mobile));
    }
    if (!data) {
      stage.classList.remove('has-frame');
      stage.innerHTML = RH2.empty('globe', 'Your portfolio is one click away', 'Add a resume with a few skills or projects — or load the example — then choose a design. The generated page includes your about section, skills, projects, experience, education and contact links.', '<button type="button" class="btn btn-primary btn-sm" id="pf-sample-empty">Try the example resume</button>');
    } else {
      if (!stage.querySelector('#pf-frame')) {
        stage.classList.add('has-frame');
        stage.innerHTML = '<div class="v2-pf-device" id="pf-frame-wrap"><iframe id="pf-frame" title="Portfolio live preview" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe></div>';
      }
      const frame = stage.querySelector('#pf-frame');
      const doc = PF().document ? PF().document(data) : '';
      if (frame && doc && frame.getAttribute('data-sig') !== doc) { frame.setAttribute('data-sig', doc); frame.srcdoc = doc; }
      const wrap = stage.querySelector('#pf-frame-wrap'); if (wrap) wrap.classList.toggle('is-mobile', Boolean(pfState.mobile));
    }
    const urlEl = view.querySelector('#pf-preview-url');
    if (urlEl) {
      if (data) {
        let n = 0; try { n = E.encodePortfolio(data).length; } catch (e) { /* ignore */ }
        urlEl.textContent = 'portfolio.html#d=… ' + (n ? n.toLocaleString() + ' chars · ' : '') + 'self-contained';
        urlEl.title = 'Self-contained portfolio preview — the page data is encoded in the link';
      } else { urlEl.textContent = 'portfolio.html'; urlEl.removeAttribute('title'); }
    }
    pfPaintShare(view);
  }

  RH2.register('portfolio', {
    title: 'Portfolio Website Generator',
    async show(view) {
      dropCtl(pfState);
      if (pfState.timer) { clearTimeout(pfState.timer); pfState.timer = null; }
      const designs = (PF().DESIGNS || []);
      const fonts = (PF().FONTS || []);
      const accents = ((PF().ACCENTS || []).slice()).map(a => String(a).toLowerCase());
      view.innerHTML = '<div class="container v2-section">' +
        '<div class="v2-page-head"><div><span class="v2-eyebrow">Portfolio Website Generator</span><h1>Turn your resume into a portfolio website in one click</h1>' +
        '<p class="v2-lead">Pick the resume to draw from, choose a design, colours and font, and preview the responsive page live. Download it as one self-contained HTML file, copy a shareable link, or publish a short public URL when the database is configured.</p></div></div>' +
        '<div class="v2-grid v2-pf-layout">' +
          '<div class="v2-stack">' +
            '<div class="v2-card v2-source-card"><div class="v2-card-head"><h3>1. Which resume?</h3><span class="v2-fine">Your data stays in your browser</span></div><div id="pf-source"></div></div>' +
            '<div class="v2-card v2-pf-controls"><div class="v2-card-head"><h3>2. Design &amp; content</h3><button type="button" class="v2-link" id="pf-sample">Try an example</button></div>' +
              '<div class="v2-field"><span class="v2-label" id="pf-design-label">Design</span><div class="v2-pf-designs" id="pf-designs" role="group" aria-labelledby="pf-design-label">' +
                designs.map(d => '<button type="button" class="v2-pf-design" data-design="' + esc(d.id) + '" aria-pressed="false"><strong>' + esc(d.label) + '</strong><span>' + esc(d.desc || '') + '</span></button>').join('') + '</div></div>' +
              '<div class="v2-form-grid">' +
                '<label class="v2-field"><span>Font</span><select id="pf-font">' + fonts.map(f => '<option value="' + esc(f.id) + '">' + esc(f.label) + '</option>').join('') + '</select></label>' +
                '<div class="v2-field"><span class="v2-label" id="pf-theme-label">Colour mode</span><div class="v2-seg" role="group" aria-labelledby="pf-theme-label">' +
                  '<button type="button" class="v2-seg-btn" data-pf-theme="light" aria-pressed="false">' + RH2.icon('sun') + '<span>Light</span></button>' +
                  '<button type="button" class="v2-seg-btn" data-pf-theme="dark" aria-pressed="false">' + RH2.icon('moon') + '<span>Dark</span></button></div></div>' +
              '</div>' +
              '<div class="v2-field"><span class="v2-label" id="pf-accent-label">Accent colour</span><div class="v2-pf-accents"><div class="v2-pf-swatches" id="pf-accents" role="group" aria-labelledby="pf-accent-label">' +
                accents.map(a => '<button type="button" class="v2-swatch" data-accent="' + esc(a) + '" style="--sw:' + esc(a) + '" aria-pressed="false" aria-label="Accent colour ' + esc(a) + '" title="' + esc(a) + '"></button>').join('') +
                '</div><label class="v2-pf-custom"><span>Custom</span><input type="color" id="pf-accent-custom" value="#0f8a5f" aria-label="Custom accent colour"></label></div></div>' +
              '<label class="v2-field"><span>Headline <em class="v2-opt">(optional — defaults to your resume summary)</em></span><input id="pf-tagline" type="text" maxlength="320" placeholder="e.g. I build fast, accessible web apps for early-stage startups." autocomplete="off"></label>' +
              '<label class="v2-field"><span>Availability badge</span><input id="pf-availability" type="text" maxlength="70" placeholder="Open to opportunities" autocomplete="off"></label>' +
              '<div class="v2-row"><button type="button" class="btn btn-primary" id="pf-generate">' + RH2.icon('sparkles') + ' Generate portfolio</button><button type="button" class="btn btn-secondary" id="pf-reset">Reset design</button></div>' +
            '</div>' +
          '</div>' +
          '<div class="v2-pf-stage-col">' +
            '<div class="v2-card v2-pf-preview-card"><div class="v2-card-head"><h3>Live preview</h3><div class="v2-row v2-pf-tools"><div class="v2-seg v2-seg-sm" role="group" aria-label="Preview device">' +
                '<button type="button" class="v2-seg-btn is-on" id="pf-desktop" aria-pressed="true">' + RH2.icon('layout') + '<span>Desktop</span></button>' +
                '<button type="button" class="v2-seg-btn" id="pf-mobile" aria-pressed="false">' + RH2.icon('globe') + '<span>Mobile</span></button></div>' +
                '<button type="button" class="v2-icon-btn" id="pf-reload" title="Reload preview" aria-label="Reload preview">' + RH2.icon('refresh') + '</button></div></div>' +
              '<div class="v2-pf-browser"><div class="v2-pf-urlbar"><span class="v2-pf-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="v2-pf-url" id="pf-preview-url">portfolio.html</span></div>' +
                '<div id="pf-stage" class="v2-pf-stage"></div></div>' +
              '<p class="v2-fine">The preview is a real rendered page (sandboxed for safety) and is responsive — use the Mobile button to check the phone layout.</p>' +
            '</div>' +
            '<div class="v2-card v2-pf-share"><div class="v2-card-head"><h3>Publish &amp; share</h3></div><div id="pf-share-body"></div></div>' +
          '</div>' +
        '</div>' +
        '<p class="v2-fine">Everything on this page is generated locally from your resume — no invented projects, employers or links. Only contact details and links that appear in your resume are included, and every link is cleaned so generated pages cannot run scripts.</p>' +
      '</div>';

      pfState.opts = pfLoadOpts();
      pfState.published = null; pfState.busy = false; pfState.mobile = false;
      pfState.profile = RH2.resumeSource.profile();
      pfRebuild();
      pfFillControls(view);
      pfState.srcCtl = TS.mountSource(view.querySelector('#pf-source'), profile => {
        pfState.profile = profile;
        pfRebuild();
        pfPaint(view);
      });
      pfPaint(view);

      const applyNow = () => { pfRebuild(); pfPaint(view); };
      const schedule = ms => { if (pfState.timer) clearTimeout(pfState.timer); pfState.timer = setTimeout(() => { pfState.timer = null; if (view.isConnected) applyNow(); }, ms); };

      view.oninput = e => {
        const t = e.target; if (!t || !t.id) return;
        if (t.id === 'pf-tagline' || t.id === 'pf-availability') {
          pfState.opts[t.id === 'pf-tagline' ? 'tagline' : 'availability'] = t.value.trim().slice(0, t.id === 'pf-tagline' ? 320 : 70);
          pfSaveOpts();
          schedule(260);
          return;
        }
        if (t.id === 'pf-accent-custom') {
          const v = String(t.value || '').toLowerCase();
          if (!pfValidAccent(v)) return;
          pfState.opts.accent = v; pfSaveOpts();
          schedule(180);
        }
      };
      view.onchange = e => {
        const t = e.target; if (!t || !t.id) return;
        if (t.id === 'pf-font') {
          const id = String(t.value || '');
          if ((PF().FONTS || []).some(f => f.id === id)) { pfState.opts.font = id; pfSaveOpts(); applyNow(); }
        }
      };
      view.onclick = async e => {
        const t = e.target; if (!t || !t.closest) return;
        const designBtn = t.closest('#pf-designs [data-design]');
        if (designBtn) {
          const id = designBtn.dataset.design;
          if ((PF().DESIGNS || []).some(d => d.id === id)) { pfState.opts.design = id; pfSaveOpts(); pfPaintControls(view); pfRebuild(); pfPaint(view); }
          return;
        }
        const themeBtn = t.closest('[data-pf-theme]');
        if (themeBtn) {
          pfState.opts.theme = themeBtn.dataset.pfTheme === 'dark' ? 'dark' : 'light';
          pfSaveOpts(); pfRebuild(); pfPaint(view);
          return;
        }
        const accBtn = t.closest('#pf-accents [data-accent]');
        if (accBtn) {
          const hex = String(accBtn.dataset.accent || '').toLowerCase();
          if (pfValidAccent(hex)) { pfState.opts.accent = hex; pfSaveOpts(); pfFillControls(view); pfRebuild(); pfPaint(view); }
          return;
        }
        if (t.closest('#pf-desktop') || t.closest('#pf-mobile')) {
          pfState.mobile = Boolean(t.closest('#pf-mobile'));
          pfPaint(view);
          return;
        }
        if (t.closest('#pf-reload')) {
          const frame = view.querySelector('#pf-frame');
          if (frame && pfState.data) { frame.removeAttribute('data-sig'); pfPaint(view); }
          return;
        }
        if (t.closest('#pf-generate')) {
          const tag = view.querySelector('#pf-tagline'), av = view.querySelector('#pf-availability');
          if (tag) pfState.opts.tagline = tag.value.trim().slice(0, 320);
          if (av) pfState.opts.availability = av.value.trim().slice(0, 70) || PF_DEFAULT_OPTS.availability;
          pfSaveOpts();
          pfRebuild(); pfPaint(view);
          if (pfState.data) {
            RH2.toast('Portfolio generated — the live preview is up to date.', 'success');
            const st = view.querySelector('#pf-stage');
            if (st && st.scrollIntoView) { try { st.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (err) { /* ignore */ } }
          } else {
            RH2.toast('Add your resume first — build it, upload or paste it above.', 'warn');
          }
          return;
        }
        if (t.closest('#pf-reset')) {
          pfState.opts = Object.assign({}, PF_DEFAULT_OPTS);
          pfSaveOpts(); pfFillControls(view); pfRebuild(); pfPaint(view);
          RH2.toast('Design reset to the defaults.', 'info');
          return;
        }
        if (t.closest('#pf-sample') || t.closest('#pf-sample-empty')) {
          RH2.resumeSource.set({ mode: 'paste', text: E.SAMPLE_RESUME });
          pfState.profile = RH2.resumeSource.profile();
          pfState.opts = Object.assign({}, PF_DEFAULT_OPTS);
          pfSaveOpts(); pfFillControls(view); pfRebuild(); pfPaint(view);
          RH2.toast('Example resume loaded — portfolio generated in the preview.', 'success');
          return;
        }
        if (t.closest('#pf-copy')) {
          const input = view.querySelector('#pf-share-url'); if (!input) return;
          const ok = await RH2.copy(input.value);
          RH2.toast(ok ? 'Portfolio link copied to clipboard.' : 'Could not copy automatically — select the link and copy it.', ok ? 'success' : 'warn');
          return;
        }
        if (t.closest('#pf-download')) {
          if (!pfState.data || !PF().document) return;
          RH2.download(PF().document(pfState.data), 'Portfolio-' + RH2.safeFilename(pfState.data.name || 'Me') + '.html', 'text/html;charset=utf-8');
          RH2.toast('Portfolio downloaded as a single HTML file.', 'success');
          return;
        }
        if (t.closest('#pf-publish')) {
          if (!pfState.data || pfState.busy) return;
          pfState.busy = true;
          const btn = t.closest('#pf-publish'); if (btn) btn.disabled = true;
          const out = view.querySelector('#pf-publish-out'); if (out) out.innerHTML = RH2.loading('Publishing your portfolio…');
          let res;
          try {
            if (RH2.auth && RH2.auth.ready) { try { await RH2.auth.ready(); } catch (e0) { /* ignore */ } }
            const u = (RH2.auth && RH2.auth.currentUser) ? RH2.auth.currentUser() : null;
            res = await RH2.api('/api/portfolio', { method: 'POST', body: { data: pfState.data, userId: (u && u.id) || null }, timeout: 30000 });
          } catch (err) { res = { ok: false, error: (err && err.message) || 'Network error' }; }
          pfState.busy = false;
          if (res && res.ok && res.data && res.data.slug) {
            const base = String(res.data.publicBase || location.origin).replace(/\/+$/, '');
            const full = base + res.data.url;
            pfState.published = { slug: res.data.slug, url: res.data.url, full: full };
            pfPaintShare(view);
            const out3 = view.querySelector('#pf-publish-out');
            if (out3) out3.innerHTML = RH2.alert('success', '<strong>Published.</strong> Your portfolio is live at <code>' + esc(full) + '</code>. The link is in the box above — use <strong>Copy</strong> to share it.');
            RH2.toast('Portfolio published — your short link is ready.', 'success');
          } else {
            const code = res && res.code;
            let msg;
            if (code === 'DB_NOT_CONFIGURED') msg = '<strong>Public short links need a database.</strong> This deployment has no Supabase project configured. Set <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> on the server and run <code>supabase/schema.sql</code> to enable publishing. Meanwhile, <strong>Download HTML</strong> and the self-contained link above work without any server.';
            else if (code === 'DB_SCHEMA_MISSING') msg = '<strong>The portfolios table is missing.</strong> Run <code>supabase/schema.sql</code> in your Supabase project, then try again. Until then, download the HTML file or use the self-contained link above.';
            else if (code === 'PAYLOAD_TOO_LARGE') msg = '<strong>Your portfolio is too large to publish.</strong> Shorten the summary or project descriptions and try again — or download the HTML file instead.';
            else if (code === 'TIMEOUT' || code === 'NETWORK') msg = '<strong>Could not reach the publishing service.</strong> Check your connection and try again — your resume and design are still here. You can also download the HTML file.';
            else msg = '<strong>Could not publish:</strong> ' + esc((res && res.error) || 'Please try again.') + ' You can still download the HTML file or use the self-contained link above.';
            const out2 = view.querySelector('#pf-publish-out'); if (out2) out2.innerHTML = RH2.alert(code === 'DB_NOT_CONFIGURED' ? 'info' : 'error', msg);
            const btn2 = view.querySelector('#pf-publish'); if (btn2) btn2.disabled = false;
            RH2.toast(code === 'DB_NOT_CONFIGURED' ? 'Publishing needs a configured database — see the note for setup steps.' : 'Could not publish a short link — see the note for details.', 'warn');
          }
          return;
        }
        if (t.closest('#pf-open')) return; /* native link opens in a new tab */
      };
    },
    hide() { if (pfState.timer) { clearTimeout(pfState.timer); pfState.timer = null; } dropCtl(pfState); }
  });

  /* =====================================================================
     7. SKILL GAP ANALYZER
     ===================================================================== */
  let skState = { roleId: '', profile: null, result: null, completedMap: {}, srcCtl: null, openSkill: '' };
  function skRoles() { return D.ROLES || []; }
  function skRoleValid(id) { return Boolean(id && (D.ROLE_BY_ID || {})[id]); }
  function skLoadDone() { const m = RH2.store.get('sk:done', {}); return (m && typeof m === 'object' && !Array.isArray(m)) ? m : {}; }
  function skDefaultRole(profile) {
    const stored = RH2.store.get('sk:role', '');
    if (skRoleValid(stored)) return stored;
    const p = profile || {};
    const br = E.bestRoleForSkills ? E.bestRoleForSkills(p.skills || []) : null;
    if (br && br.role && skRoleValid(br.role.id)) return br.role.id;
    return (skRoles()[0] && skRoles()[0].id) || '';
  }
  function skReadinessTone(r) { return r === 'Job-ready' ? 'good' : r === 'Nearly there' ? 'ok' : r === 'Building foundations' ? 'warn' : 'info'; }
  function skReadinessHint(r) {
    if (r === 'Job-ready') return 'You already cover most of what employers ask for — close the last gaps and show proof of each skill on your resume.';
    if (r === 'Nearly there') return 'A few focused weeks on the gaps below and you can apply with confidence.';
    if (r === 'Building foundations') return 'You have a base to build on — follow the plan below and add each skill to your resume once you can demonstrate it.';
    return 'Plenty of room to grow — start with the high-priority skills in Stage 1 and build one small project per stage.';
  }
  function skStat(icon, value, label, sub) {
    return '<div class="v2-stat"><span class="v2-stat-ico">' + RH2.icon(icon) + '</span><strong>' + esc(String(value)) + '</strong><span class="v2-stat-label">' + esc(label) + '</span>' + (sub ? '<span class="v2-stat-sub">' + esc(sub) + '</span>' : '') + '</div>';
  }
  function skSkillCard(m, idx) {
    const prio = m.priority === 'high' ? ['High priority', 'bad'] : m.priority === 'medium' ? ['Medium priority', 'warn'] : ['Nice to have', 'info'];
    const open = skState.openSkill === m.skill ? ' open' : '';
    const road = (m.roadmap && m.roadmap.length) ? '<div class="v2-skill-roadmap"><h4>Roadmap from beginner to job-ready</h4><ol class="v2-roadmap">' + m.roadmap.map(r => '<li><strong>' + esc(r.title || '') + '</strong>' + (r.detail ? '<span>' + esc(r.detail) + '</span>' : '') + '</li>').join('') + '</ol></div>' : '';
    const res = (m.resources && m.resources.length) ? '<div class="v2-resources"><h4>Learning resources</h4><div class="v2-chip-group">' + m.resources.map(r => '<a class="v2-resource-link" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.title) + RH2.icon('external') + '</a>').join('') + '</div></div>' : '';
    return '<article class="v2-skill-card' + (m.completed ? ' is-learning' : '') + '" data-idx="' + idx + '" data-skill-card="' + esc(m.skill) + '">' +
      '<div class="v2-skill-head"><div class="v2-skill-title"><strong>' + esc(m.skill) + '</strong><span class="v2-skill-meta">' + RH2.pill(prio[0], prio[1]) + '<span class="v2-muted">' + esc(m.categoryLabel || '') + '</span>' + (m.completed ? RH2.pill('Learning done', 'good') : '') + '</span></div>' +
      '<button type="button" class="btn btn-sm ' + (m.completed ? 'btn-secondary' : 'btn-primary') + '" data-act="toggle-done" data-skill="' + esc(m.skill) + '" aria-pressed="' + (m.completed ? 'true' : 'false') + '">' + RH2.icon(m.completed ? 'check' : 'plus') + (m.completed ? ' Marked as learned' : ' Mark as learned') + '</button></div>' +
      ((road || res) ? '<details class="v2-skill-details"' + open + '><summary>Roadmap &amp; learning resources</summary><div class="v2-skill-details-body">' + road + res + '</div></details>' : '') +
      '</article>';
  }
  function skResultsHtml(res) {
    if (!res) {
      return RH2.empty('target', 'See your skill gap for any role', 'Add a resume first — fill in the Resume Builder, upload a PDF/DOCX/TXT file or paste your text above. We compare the skills detected in your resume with the core skills for your target role, show what is missing, and build a step-by-step plan with free resources.', '<a href="#editor" class="btn btn-primary btn-sm">Open the Resume Builder</a>');
    }
    const haveN = res.have.length, total = res.totalSkills;
    const missingN = res.missing.filter(m => !m.completed).length;
    const doneN = res.completedCount;
    const rTone = skReadinessTone(res.readiness);
    const hero = '<div class="v2-card v2-sk-hero">' +
      '<div class="v2-result-hero"><div class="v2-ring-wrap">' + RH2.scoreRing(res.adjustedPercent, { label: 'Skill readiness', size: 148 }) + '<div class="v2-ring-grade">' + RH2.pill(res.readiness, rTone) + '</div></div>' +
      '<div class="v2-result-summary"><div class="v2-sk-hero-title"><span class="v2-sk-role-ico">' + RH2.icon(res.role.icon || 'target') + '</span><div><h2>' + esc(res.role.name) + ' <span class="v2-muted">· ' + esc(res.role.field || '') + '</span></h2>' +
      '<p class="v2-muted v2-sk-role-summary">' + esc(res.role.summary || '') + '</p></div></div>' +
      '<p class="v2-lead v2-lead-sm">You already have <strong>' + haveN + ' of ' + total + '</strong> core skills for this role (' + res.matchPercent + '% direct match)' + (doneN ? ' and you have completed learning for <strong>' + doneN + '</strong> more, counted at half credit until you can show it on your resume.' : '.') + ' ' + esc(skReadinessHint(res.readiness)) + '</p>' +
      '<div class="v2-mini-stats"><span><strong>' + res.matchPercent + '%</strong> direct skills match</span><span><strong>' + res.adjustedPercent + '%</strong> readiness with learning</span><span><strong>' + haveN + ' / ' + total + '</strong> core skills</span><span><strong>' + missingN + '</strong> gap' + (missingN === 1 ? '' : 's') + ' to close</span></div>' +
      '</div></div>' +
      '<div class="v2-grid v2-grid-4 v2-stats">' +
        skStat('check', haveN, 'Skills you already have', 'detected on your resume') +
        skStat('target', missingN, 'Open skill gaps', missingN ? 'start with the high-priority ones' : 'nothing left to close') +
        skStat('star', doneN, 'Learning completed', 'half credit until shown on resume') +
        skStat('trending', res.bonusHave.length + ' / ' + res.bonus.length, 'Bonus skills', 'nice-to-have for this role') +
      '</div></div>';
    const chartCard = '<div class="v2-sk-charts">' +
      '<div class="v2-card"><div class="v2-card-head"><h3>Coverage by skill category</h3><span class="v2-fine">share of each category you already have</span></div>' +
        (res.chart.length ? '<div class="v2-colchart" role="img" aria-label="Skill coverage by category">' + res.chart.map(c => '<div class="v2-colchart-col"><span class="v2-colchart-val">' + c.value + '%</span><div class="v2-colchart-track"><span class="v2-colchart-bar" style="height:' + Math.max(c.value, c.value > 0 ? 4 : 2) + '%"></span></div><span class="v2-colchart-label">' + esc(c.label) + '</span><span class="v2-colchart-sub">' + c.have + ' / ' + c.total + '</span></div>').join('') + '</div>' : '<p class="v2-muted">No category data for this role.</p>') +
      '</div>' +
      '<div class="v2-card"><div class="v2-card-head"><h3>Where the gaps are</h3><span class="v2-fine">by priority</span></div><div class="v2-hbar-list">' +
        res.priorityChart.map(p => '<div class="v2-hbar-row"><div class="v2-hbar-head"><span>' + esc(p.label) + '</span><strong>' + p.value + '</strong></div><div class="v2-bar-track"><span class="v2-bar-fill v2-bar-' + esc(p.tone) + '" style="width:' + Math.min(100, Math.round(100 * p.value / Math.max(1, total))) + '%"></span></div></div>').join('') +
      '</div></div></div>';
    const skillCards = res.missing.length
      ? '<div class="v2-skill-list">' + res.missing.map((m, idx) => skSkillCard(m, idx)).join('') + '</div>'
      : RH2.alert('success', 'You already cover every core skill for this role. Work on the bonus skills below to stand out.');
    const missingCard = '<div class="v2-card v2-sk-missing"><div class="v2-card-head"><h3>Skills to build <span class="v2-muted">(' + res.missing.length + ')</span></h3><span class="v2-fine">Mark a skill as learned once you can demonstrate it — it then counts at half credit toward readiness.</span></div>' + skillCards + '</div>';
    const bonusCard = res.bonus.length ? '<div class="v2-card v2-sk-bonus"><div class="v2-card-head"><h3>Bonus skills that make you stand out</h3><span class="v2-fine">' + res.bonusHave.length + ' of ' + res.bonus.length + ' already on your resume</span></div><div class="v2-chip-group">' + res.bonus.map(s => RH2.pill(s, res.bonusHave.indexOf(s) >= 0 ? 'good' : 'info')).join('') + '</div>' +
      (res.extra.length ? '<p class="v2-fine">Other skills detected on your resume outside this role profile: ' + res.extra.slice(0, 12).map(esc).join(', ') + '.</p>' : '') + '</div>' : '';
    const planCard = '<div class="v2-card v2-sk-plan"><div class="v2-card-head"><h3>Your step-by-step learning plan</h3><span class="v2-fine">built from your open gaps, in priority order</span></div>' +
      '<div class="v2-plan">' + res.plan.map((p, i) => '<div class="v2-plan-stage"><span class="v2-plan-num">' + (i + 1) + '</span><div class="v2-plan-body"><div class="v2-plan-head"><strong>' + esc(p.stage) + '</strong>' + RH2.pill(p.weeks, 'info') + '</div><p class="v2-muted">' + esc(p.goal) + '</p>' + (p.skills.length ? '<div class="v2-chip-group">' + p.skills.map(s => RH2.pill(s, 'info')).join('') + '</div>' : '') + '</div></div>').join('') + '</div>' +
      '<p class="v2-fine">Work through one stage at a time, build one small project per stage and add it to your resume. A skill only counts fully once it is on your resume and you can talk through it in an interview.</p></div>';
    return hero + chartCard + missingCard + bonusCard + planCard;
  }
  function skPaintSuggested(view) {
    const host = view.querySelector('#sk-suggested'); if (!host) return;
    const profile = skState.profile;
    if (!E.isUsableProfile(profile || {})) { host.innerHTML = ''; return; }
    const skills = profile.skills || [];
    if (!skills.length) { host.innerHTML = ''; return; }
    const rows = skRoles().map(r => { const req = r.skills || []; const hit = req.filter(s => skills.indexOf(s) >= 0).length; return { role: r, hit: hit, total: req.length, pct: req.length ? hit / req.length : 0 }; })
      .filter(x => x.hit > 0)
      .sort((a, b) => b.pct - a.pct || b.hit - a.hit || a.role.name.localeCompare(b.role.name))
      .slice(0, 4);
    if (!rows.length) { host.innerHTML = ''; return; }
    host.innerHTML = '<span class="v2-sk-suggest-label">' + RH2.icon('sparkles') + ' Best matches for the skills on your resume:</span><div class="v2-chip-group">' +
      rows.map(x => '<button type="button" class="v2-suggest-chip' + (x.role.id === skState.roleId ? ' is-on' : '') + '" data-suggest-role="' + esc(x.role.id) + '"><strong>' + esc(x.role.name) + '</strong><span>' + x.hit + ' of ' + x.total + ' skills</span></button>').join('') + '</div>';
  }
  function skPaint(view, res) {
    skState.result = res || null;
    const host = view.querySelector('#sk-results'); if (!host) return;
    host.innerHTML = skResultsHtml(skState.result);
    skPaintSuggested(view);
  }
  function skRun(view, opts) {
    const o = opts || {};
    const profile = skState.profile || {};
    if (!E.isUsableProfile(profile)) {
      skPaint(view, null);
      if (!o.quiet) RH2.toast('Add your resume first — build it, upload or paste it above.', 'warn');
      return false;
    }
    const roleId = skRoleValid(skState.roleId) ? skState.roleId : skDefaultRole(profile);
    if (!skRoleValid(roleId)) return false;
    skState.roleId = roleId;
    const doneList = (skState.completedMap && Array.isArray(skState.completedMap[roleId])) ? skState.completedMap[roleId] : [];
    let result = null;
    try { result = E.analyzeSkillGap(profile, roleId, doneList); } catch (e) { result = null; }
    const sel = view.querySelector('#sk-role'); if (sel) sel.value = roleId;
    skPaint(view, result);
    return Boolean(result);
  }
  async function skRecordProgress() {
    const res = skState.result;
    if (!res || !RH2.progress || !RH2.progress.recordSkill) return;
    try {
      const done = res.missing.filter(m => m.completed).map(m => m.skill);
      await RH2.progress.recordSkill(res.role.id, res.role.name, done, res.matchPercent, res.adjustedPercent);
    } catch (e) { /* progress sync is best-effort and never blocks the UI */ }
  }

  RH2.register('skills', {
    title: 'Skill Gap Analyzer',
    async show(view) {
      dropCtl(skState);
      skState.profile = RH2.resumeSource.profile();
      skState.completedMap = skLoadDone();
      skState.openSkill = '';
      skState.roleId = skDefaultRole(skState.profile);
      const roleOpts = skRoles().map(r => '<option value="' + esc(r.id) + '">' + esc(r.name + (r.field ? ' — ' + r.field : '')) + '</option>').join('');
      view.innerHTML = '<div class="container v2-section">' +
        '<div class="v2-page-head"><div><span class="v2-eyebrow">Skill Gap Analyzer</span><h1>See exactly which skills stand between you and your target role</h1>' +
        '<p class="v2-lead">Choose a target role and compare it with the skills detected in your resume. You get a readiness score, the missing skills ranked by priority, a beginner-to-advanced roadmap with free resources for every skill, and a week-by-week plan. Tick skills as you learn them to track progress.</p></div></div>' +
        '<div class="v2-card v2-source-card"><div class="v2-card-head"><h3>1. Which resume?</h3><span class="v2-fine">Skills are detected locally from your resume</span></div><div id="sk-source"></div></div>' +
        '<div class="v2-card v2-sk-form"><div class="v2-card-head"><h3>2. Choose your target role</h3><button type="button" class="v2-link" id="sk-sample">Try an example</button></div>' +
          '<div class="v2-sk-form-row"><label class="v2-field"><span>Target role</span><select id="sk-role">' + roleOpts + '</select></label>' +
          '<button type="button" class="btn btn-primary" id="sk-run">' + RH2.icon('target') + ' Analyze skill gap</button></div>' +
          '<div id="sk-suggested" class="v2-sk-suggested"></div>' +
        '</div>' +
        '<div id="sk-results" class="v2-results" aria-live="polite"></div>' +
        '<p class="v2-fine">Role skill profiles are curated from common job postings and are a guide, not a guarantee of any employer’s requirements. Tick a skill as learned only when you can show it in a project or interview. Progress is stored in this browser and synced to your dashboard when you are signed in.</p>' +
      '</div>';

      skState.srcCtl = TS.mountSource(view.querySelector('#sk-source'), profile => {
        skState.profile = profile;
        skState.roleId = skDefaultRole(profile);
        skState.openSkill = '';
        skRun(view, { quiet: true });
      });
      skRun(view, { quiet: true });

      view.onchange = e => {
        const t = e.target; if (!t) return;
        if (t.id === 'sk-role') {
          if (!skRoleValid(t.value)) return;
          skState.roleId = t.value;
          RH2.store.set('sk:role', t.value);
          skState.openSkill = '';
          skRun(view, { quiet: true });
        }
      };
      view.onclick = e => {
        const t = e.target; if (!t || !t.closest) return;
        if (t.closest('#sk-sample')) {
          RH2.resumeSource.set({ mode: 'paste', text: E.SAMPLE_RESUME });
          skState.profile = RH2.resumeSource.profile();
          const br = E.bestRoleForSkills ? E.bestRoleForSkills(skState.profile.skills || []) : null;
          skState.roleId = (br && br.role && skRoleValid(br.role.id)) ? br.role.id : skDefaultRole(skState.profile);
          skState.openSkill = '';
          if (skRoleValid(skState.roleId)) RH2.store.set('sk:role', skState.roleId);
          skRun(view, { quiet: true });
          if (skState.result) RH2.toast('Example resume loaded — target role set to ' + skState.result.role.name + '.', 'success');
          return;
        }
        if (t.closest('#sk-run')) {
          const sel = view.querySelector('#sk-role');
          if (!sel || !skRoleValid(sel.value)) { RH2.toast('Pick a target role first.', 'warn'); return; }
          skState.roleId = sel.value;
          RH2.store.set('sk:role', sel.value);
          skState.openSkill = '';
          if (skRun(view, { quiet: true }) && skState.result) {
            RH2.toast('Skill gap updated for ' + skState.result.role.name + '.', 'success');
            const host = view.querySelector('#sk-results');
            if (host && host.scrollIntoView) { try { host.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* ignore */ } }
          } else if (!E.isUsableProfile(skState.profile || {})) {
            RH2.toast('Add your resume first — build it, upload or paste it above.', 'warn');
          }
          return;
        }
        const chip = t.closest('[data-suggest-role]');
        if (chip) {
          const rid = chip.dataset.suggestRole;
          if (!skRoleValid(rid)) return;
          skState.roleId = rid;
          RH2.store.set('sk:role', rid);
          skState.openSkill = '';
          skRun(view, { quiet: true });
          const host = view.querySelector('#sk-results');
          if (host && host.scrollIntoView) { try { host.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* ignore */ } }
          return;
        }
        const tog = t.closest('[data-act="toggle-done"]');
        if (tog) {
          const card = tog.closest('[data-idx]');
          const idx = card ? Number(card.dataset.idx) : -1;
          const res = skState.result;
          if (!res || !(idx >= 0) || !res.missing[idx]) return;
          const skill = res.missing[idx].skill;
          const roleId = res.role.id;
          const map = skState.completedMap;
          const list = Array.isArray(map[roleId]) ? map[roleId].slice() : [];
          const at = list.indexOf(skill);
          if (at >= 0) list.splice(at, 1); else list.push(skill);
          map[roleId] = list;
          RH2.store.set('sk:done', map);
          skState.openSkill = skill;
          skRun(view, { quiet: true });
          const again = view.querySelector('[data-idx="' + idx + '"] [data-act="toggle-done"]');
          if (again && again.focus) { try { again.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
          const nowDone = list.indexOf(skill) >= 0;
          RH2.toast(nowDone ? '“' + skill + '” marked as learned — it now counts at half credit.' : '“' + skill + '” moved back to open gaps.', nowDone ? 'success' : 'info');
          skRecordProgress();
          return;
        }
      };
    },
    hide() { dropCtl(skState); }
  });
})();
