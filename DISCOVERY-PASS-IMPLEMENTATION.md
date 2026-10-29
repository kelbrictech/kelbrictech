# Discovery Pass — deployment and verification

## Current release (static GitHub Pages)

- All five featured app cards and the "More" / "View All" gallery links open \`discovery.html\`, with a fixed app identifier.
- The STAYVIA business route asks about property type, business priority and timing; produces a preliminary brief; activates a **browser-only** localStorage pass; then unlocks full text, copy, download and mailto inquiry.
- Other featured apps share the same journey with app-specific questions and honest status notices.
- "Just curious" shows documented product summaries; only public repos can be linked. "Collaborate" drafts a user-controlled email.
- No credentials, personal details, visitor event analytics, backend, private-demo authentication, or visitor inbox are installed by this release.
- The client-side pass is convenience state only. It cannot secure GitHub repos or deployed web applications. Private demos must be independently protected on their own origin.

## Manual acceptance checklist

1. Open \`index.html\`, click each featured product: it must open \`discovery.html?app=<id>\`, staying on the showroom origin.
2. STAYVIA > I have a business need > Boutique hotel > Reservations > Within 3 months. Confirm the preliminary brief and complete brief match the selections.
3. Confirm the verified STAYVIA status reads DESIGN approved / BUILD underway, and no live demo is promised.
4. Activate browser pass, refresh and choose Resume saved brief; confirm selection persistence.
5. Edit answers, then activate pass again; ensure the newly saved values replace the previous ones.
6. Copy and download the brief; confirm a text document with the correct product and selected values.
7. Click Email KELBRIC; confirm only a draft opens with the relevant brief, with no automatic submission.
8. Test all other app-specific question sets, curious and collaborate routes, and showroom gallery.
9. Test 320px and 390px phones, keyboard-only navigation, focus styling and reduced motion.
10. Repeat on a second browser/device: saved browser pass is absent, as designed.

## Production security follow-up — not delivered here

To issue genuinely verified shared passes and protect demos, the next build requires:
- an authenticated backend (Cloudflare Workers/Pages Functions or equivalent);
- server-side single-use email-link validation, expiring sessions, rate limits, and replay protection;
- a secure consent/retention policy and opt-in for marketing;
- per-app authorization enforced at **each demo origin** (or a trusted reverse proxy);
- an opt-in database-backed visitor/inquiry dashboard, with retention and deletion controls;
- a separate access path for the existing public GitHub repositories, which remain directly accessible.

Do not describe the current browser pass as a verified login or secure content gate.
