# Adsterra Setup — PlayArcade

Adsterra ONLY. No other ad network. Ads are DISABLED until you paste real codes.

## Where to paste
Open `assets/js/ad-config.js` and fill in:
1. `socialBar: ""` — paste your official Adsterra **Social Bar** code between the quotes.
2. `nativeBanner: ""` — paste **Native Banner** code (used between game sections).
3. `displayBanner: ""` — paste **Display Banner** code (header, below player, below instructions, footer).
4. `directLink: ""` — optional Direct Link URL, only where Adsterra permits it. It is not auto-inserted anywhere deceptive.
5. Set `enabled: true`.
6. Commit/deploy, then open the live site and confirm ads render away from game controls.

## Rules already built in
- Every placement is labelled "Advertisement".
- No ad overlays game controls; nothing disguised as Play/Start/Download.
- No fake ads, no invented publisher IDs, no artificial impressions. Never click your own live ads.
- If a code contains double quotes, paste carefully / escape as needed, or ask for the code to be inserted for you.
