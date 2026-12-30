'use strict';

/* ResumeHealth V2 — official-source catalog (server-side allowlist).
   Only URLs in this catalog are ever offered as "official career portal" links or
   link-checked by the sync job. None of these sources expose a public vacancy API
   we are authorised to consume, so they are shown as portal links — NEVER as
   live vacancies. Live listings come only from public job APIs (see api/jobs.js).
   Admins can add more sources in Supabase (job_sources); this list is the seed. */

const OFFICIAL_SOURCES = [
  {
    key: 'ncs', name: 'National Career Service (NCS)', short: 'NCS', category: 'government', country: 'India',
    kinds: ['jobs', 'internships'], url: 'https://www.ncs.gov.in/', domains: ['ncs.gov.in'], mode: 'portal',
    note: 'Government of India employment portal. Search live vacancies and internships directly on NCS.'
  },
  {
    key: 'aicte', name: 'AICTE Internship Portal', short: 'AICTE', category: 'government', country: 'India',
    kinds: ['internships'], url: 'https://internship.aicte-india.org/', domains: ['internship.aicte-india.org', 'aicte-india.org'], mode: 'portal',
    note: 'AICTE’s official internship portal. Stipend, duration and eligibility are set by each employer — confirm them on the portal.'
  },
  {
    key: 'google', name: 'Google Careers', short: 'Google', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://www.google.com/about/careers/applications/', domains: ['google.com'], mode: 'portal',
    note: 'Official Google careers site. Search jobs and student/internship roles directly at Google.'
  },
  {
    key: 'microsoft', name: 'Microsoft Careers', short: 'Microsoft', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://jobs.careers.microsoft.com/', domains: ['microsoft.com'], mode: 'portal',
    note: 'Official Microsoft careers site, including internships and early-career roles.'
  },
  {
    key: 'amazon', name: 'Amazon Jobs', short: 'Amazon', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://www.amazon.jobs/en/', domains: ['amazon.jobs', 'atoz.amazon', 'amazon.com'], mode: 'portal',
    note: 'Official Amazon jobs site. Use the Students / Internships filters to find early-career roles.'
  },
  {
    key: 'tcs', name: 'TCS Careers', short: 'TCS', category: 'company', country: 'India',
    kinds: ['jobs', 'internships'], url: 'https://www.tcs.com/careers', domains: ['tcs.com'], mode: 'portal',
    note: 'Official Tata Consultancy Services careers site (fresher hiring and internships are announced here).'
  },
  {
    key: 'infosys', name: 'Infosys Careers', short: 'Infosys', category: 'company', country: 'India',
    kinds: ['jobs', 'internships'], url: 'https://www.infosys.com/careers/', domains: ['infosys.com'], mode: 'portal',
    note: 'Official Infosys careers site, including fresher and internship programmes.'
  },
  {
    key: 'wipro', name: 'Wipro Careers', short: 'Wipro', category: 'company', country: 'India',
    kinds: ['jobs', 'internships'], url: 'https://careers.wipro.com/', domains: ['wipro.com'], mode: 'portal',
    note: 'Official Wipro careers site, including campus and internship hiring.'
  },
  {
    key: 'accenture', name: 'Accenture Careers', short: 'Accenture', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://www.accenture.com/in-en/careers', domains: ['accenture.com'], mode: 'portal',
    note: 'Official Accenture careers site. Use the student and internship filters for early-career roles.'
  },
  {
    key: 'ibm', name: 'IBM Careers', short: 'IBM', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://www.ibm.com/careers', domains: ['ibm.com'], mode: 'portal',
    note: 'Official IBM careers site, including internships and entry-level roles.'
  },
  {
    key: 'cisco', name: 'Cisco Careers', short: 'Cisco', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://jobs.cisco.com/', domains: ['cisco.com'], mode: 'portal',
    note: 'Official Cisco careers site, including internships and early-in-career roles.'
  },
  {
    key: 'oracle', name: 'Oracle Careers', short: 'Oracle', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://careers.oracle.com/', domains: ['oracle.com'], mode: 'portal',
    note: 'Official Oracle careers site, including student and intern programmes.'
  },
  {
    key: 'adobe', name: 'Adobe Careers', short: 'Adobe', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://careers.adobe.com/', domains: ['adobe.com'], mode: 'portal',
    note: 'Official Adobe careers site, including university and internship roles.'
  },
  {
    key: 'deloitte', name: 'Deloitte Careers', short: 'Deloitte', category: 'company', country: 'Global',
    kinds: ['jobs', 'internships'], url: 'https://www.deloitte.com/global/en/careers.html', domains: ['deloitte.com'], mode: 'portal',
    note: 'Official Deloitte careers site. Graduate and internship openings are listed by member firm and country.'
  }
];

function sourceByKey(key) {
  return OFFICIAL_SOURCES.filter(s => s.key === key)[0] || null;
}

function hostMatches(host, domains) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (!h) return false;
  return (domains || []).some(d => { const x = String(d).toLowerCase(); return h === x || h.endsWith('.' + x); });
}

module.exports = { OFFICIAL_SOURCES, sourceByKey, hostMatches };
