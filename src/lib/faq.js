// FAQ helpers shared by pages that show a question list and publish the same
// questions as FAQPage structured data. One list drives both, so the page
// and the schema cannot drift apart (test/faq-schema.test.mjs).
//
// Each item: { q, a, html? }. `a` is the plain-text answer used in the
// structured data. `html` is optional richer markup for the page (links);
// when present it must say the same thing as `a`.

export function faqLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}
