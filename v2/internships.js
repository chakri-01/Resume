/* ResumeHealth V3 — Verified Internships portal (#/internships).
   Thin route wrapper around the shared verified-portal factory in v2/jobs.js. */
(function () {
  'use strict';
  const RH2 = window.RH2 = window.RH2 || {};
  if (!RH2.jobsUI || typeof RH2.jobsUI.createPortal !== 'function') {
    /* jobs.js failed to load — render an honest fallback instead of a blank view. */
    RH2.register('internships', {
      title: 'Verified Internships',
      show(view) {
        view.innerHTML = '<div class="container v2-section"><div class="v2-card">' +
          '<h1>Verified Internships</h1>' +
          '<p class="v2-muted">The internships module could not start. Please reload the page; if the problem continues, check that v2/jobs.js is available.</p>' +
          '<p><a class="btn btn-primary btn-sm" href="#/jobs">Open Jobs</a> <button type="button" class="btn btn-secondary btn-sm" onclick="location.reload()">Reload</button></p>' +
          '</div></div>';
      }
    });
    return;
  }
  RH2.register('internships', RH2.jobsUI.createPortal('internships'));
})();
