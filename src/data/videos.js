/**
 * videos.js
 * =========
 * The site's six short videos: one story film and five Checkpoint clips.
 * One list feeds the /watch/ pages, the video sitemap, the VideoObject
 * structured data and the clip rows, so titles, durations and transcripts
 * cannot drift apart. Files live in public/assets/home-film/.
 *
 * Rules: real Checkpoint screens with sample data, an AI voice (said out
 * loud in the video and on every page), no client names, no numbers or
 * pass-rate claims. Transcripts are the spoken words, word for word.
 */
export const VIDEO_UPLOADED = '2027-01-01';

export const VIDEOS = [
  {
    id: 'story-film', slug: 'iso-27001-story', kind: 'film',
    title: 'Getting ready for ISO 27001: a short story',
    short: 'Getting ready for ISO 27001',
    description: 'A short illustrated story: a small business is asked for an ISO 27001 certificate by its biggest customer, and the work is done inside the Microsoft 365 it already uses.',
    lead: 'One email, one clear list. What getting ready for ISO 27001 looks like for a small business, done inside the Microsoft 365 you already use.',
    secs: 36, duration: 'PT36S', file: 'story-film.mp4', poster: 'story-film.webp', captions: 'story-film.en-AU.vtt',
    note: 'A made-up business, for illustration.',
    transcript: [
      'One important email.',
      'It\'s Tuesday afternoon.',
      'Dev\'s biggest customer has just sent an email.',
      'Do we need this?',
      'And where on earth do we start?',
      'Old policies sit in folders.',
      'Nobody is sure who does what.',
      'Then Dev tries Checkpoint.',
      'It\'s a clear list, done inside the Microsoft 365 the team already uses.',
      'An independent certification body does the audit.',
      'If it passes, the certificate comes from them.',
      'Get ready for ISO 27001.',
    ],
    links: [
      { href: 'services/iso27001/', text: 'How ISO 27001 works with Compliance365' },
      { href: 'checkpoint-console/', text: 'Checkpoint, the software we work in' },
    ],
    cta: { href: 'book/', text: 'Book a free 30-minute call' },
  },
  {
    id: 'posture-scan', slug: 'microsoft-365-posture-scan', kind: 'clip',
    title: 'Microsoft 365 security posture scan in Checkpoint',
    short: 'Microsoft 365 posture scan',
    description: 'One button in Checkpoint checks your Microsoft 365 security settings and shows a score and what to fix first. Real screens, sample data.',
    lead: 'One button checks your Microsoft 365 security settings and shows what to fix first.',
    secs: 19, duration: 'PT19S', file: 'clip-posture-scan.mp4', poster: 'clip-posture-scan.webp',
    alt: 'The Checkpoint posture scan result with its score and the list of what to fix first',
    note: 'Real Checkpoint screens with sample data.',
    transcript: [
      'Jess wonders if the Microsoft 365 settings are safe.',
      'One button checks your Microsoft 365 security settings.',
      'You get a score, and a list of what to fix first.',
      'Try it in the live demo. No sign-up.',
    ],
    links: [
      { href: 'posture-scan/', text: 'About the Microsoft 365 posture scan' },
      { href: 'checkpoint-console/', text: 'Checkpoint, the software we work in' },
    ],
    cta: { href: 'checkpoint/?demo=1', text: 'Try Checkpoint now, no sign-up' },
  },
  {
    id: 'training', slug: 'staff-security-training', kind: 'clip',
    title: 'Staff security awareness training in Checkpoint',
    short: 'Staff training',
    description: 'Short training courses in Checkpoint: each opens on a video, then a quick check where wrong answers explain themselves, and the completion is recorded. Real screens, sample data.',
    lead: 'Short courses with a video and a quick check. You see who has finished.',
    secs: 22, duration: 'PT22S', file: 'clip-training.mp4', poster: 'clip-training.webp',
    alt: 'A Checkpoint training course with its video, a quiz question and the passed screen',
    note: 'Real Checkpoint screens with sample data.',
    transcript: [
      'Marcus wants to know who has done their training.',
      'Each course opens on a short video, narrated and captioned.',
      'Then a short check. Wrong answers explain themselves.',
      'Pass, and the completion is recorded for you.',
      'Try it in the live demo. No sign-up.',
    ],
    links: [
      { href: 'training/', text: 'Security awareness training' },
      { href: 'checkpoint-console/', text: 'Checkpoint, the software we work in' },
    ],
    cta: { href: 'checkpoint/?demo=1', text: 'Try Checkpoint now, no sign-up' },
  },
  {
    id: 'suppliers', slug: 'supplier-risk-register', kind: 'clip',
    title: 'Supplier risk register and risk map in Checkpoint',
    short: 'Supplier risk',
    description: 'Checkpoint plots your suppliers by how much they matter and how well assured they are, with each supplier\'s review, certificate, questionnaire and contract. Real screens, sample data.',
    lead: 'Your suppliers on one picture, with what needs a review.',
    secs: 28, duration: 'PT28S', file: 'clip-suppliers.mp4', poster: 'clip-suppliers.webp',
    alt: 'The Checkpoint supplier risk map and supplier table',
    note: 'Real Checkpoint screens with sample data.',
    transcript: [
      'Olivia wonders which suppliers hold the company\'s information.',
      'Your suppliers, checked and plotted by how much they matter.',
      'Well assured suppliers sit at the top.',
      'The ones to focus on first sit at the bottom right.',
      'Each supplier\'s review, certificate, questionnaire and contract.',
      'Try it in the live demo. No sign-up.',
    ],
    links: [
      { href: 'checkpoint-console/', text: 'Checkpoint, the software we work in' },
      { href: 'services/iso27001/', text: 'ISO 27001 with Compliance365' },
    ],
    cta: { href: 'checkpoint/?demo=1', text: 'Try Checkpoint now, no sign-up' },
  },
  {
    id: 'incidents', slug: 'incident-register', kind: 'clip',
    title: 'Incident register and close-incident check in Checkpoint',
    short: 'Incidents',
    description: 'Checkpoint shows every incident by how serious and how recent, whether it was contained and learned from, and asks you to check before closing one that may be a privacy breach. Real screens, sample data.',
    lead: 'Log them, see which are still open, and close them properly.',
    secs: 27, duration: 'PT27S', file: 'clip-incidents.mp4', poster: 'clip-incidents.webp',
    alt: 'The Checkpoint incident picture, incident table and close-incident warning',
    note: 'Real Checkpoint screens with sample data.',
    transcript: [
      'Graham asks what to do when something goes wrong.',
      'Every incident on one picture, by how serious and how recent.',
      'See if each was contained, the cause found, and the lessons written up.',
      'Open any incident to see its details.',
      'Closing one that may be a privacy breach? It asks you to check first.',
      'Try it in the live demo. No sign-up.',
    ],
    links: [
      { href: 'checkpoint-console/', text: 'Checkpoint, the software we work in' },
      { href: 'services/iso27001/', text: 'ISO 27001 with Compliance365' },
    ],
    cta: { href: 'checkpoint/?demo=1', text: 'Try Checkpoint now, no sign-up' },
  },
  {
    id: 'automation', slug: 'automated-microsoft-365-checks', kind: 'clip',
    title: 'Proposed risks and a daily Microsoft 365 check in Checkpoint',
    short: 'Automation',
    description: 'Checkpoint turns a scan into proposed risks you approve or dismiss, and can run a daily check from your own Azure with nobody signed in. The daily check is optional. Real screens, sample data.',
    lead: 'Proposed risks for your register, and an optional daily check you set up once in your own Azure.',
    secs: 29, duration: 'PT29S', file: 'clip-automation.mp4', poster: 'clip-automation.webp',
    alt: 'The Checkpoint scan summary, proposed risks and scheduled monitor',
    note: 'Real Checkpoint screens with sample data.',
    transcript: [
      'Nate wonders if the checks can run on their own.',
      'One scan gives a score and a list of what needs attention.',
      'It shows how an attacker could get in, and what to fix first.',
      'It proposes risks for the register. You approve or dismiss each one.',
      'Optional: set it up once in your own Azure, and a daily check runs with nobody signed in.',
      'Try it in the live demo. No sign-up.',
    ],
    links: [
      { href: 'posture-scan/', text: 'About the Microsoft 365 posture scan' },
      { href: 'checkpoint-console/', text: 'Checkpoint, the software we work in' },
    ],
    cta: { href: 'checkpoint/?demo=1', text: 'Try Checkpoint now, no sign-up' },
  },
];

export const CLIPS = VIDEOS.filter((v) => v.kind === 'clip');
export const FILM = VIDEOS.find((v) => v.kind === 'film');
export const VIDEO_DIR = 'assets/home-film/';
