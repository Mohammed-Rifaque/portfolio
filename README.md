# Mohammed Rifaque — Portfolio

Personal portfolio built with Next.js 16, TypeScript and Tailwind CSS. All content (profile, skills,
experience, projects, resume PDF, photo **and site colours**) is edited in Contentful.

Without Contentful keys the site runs on the sample content in `src/content/seed.json`, so you can
develop before the CMS is set up.

## Run locally

```bash
npm install
npm run dev
```

## Connect Contentful (one time)

1. Create a free account at contentful.com and a new space.
2. In the space, go to **Settings → API keys → Add API key**. Copy the **Space ID** and the
   **Content Delivery API access token** (and optionally the Preview token).
3. Go to **Settings → CMA tokens** and create a personal access token.
4. Copy `.env.example` to `.env.local` and fill in the values.
5. Create the content model and sample entries:

   ```bash
   npm run cms:setup
   ```

6. Restart `npm run dev`. The "sample content" badge in the footer disappears once the site reads
   from Contentful.

You can delete `CONTENTFUL_MANAGEMENT_TOKEN` from `.env.local` after setup. Never deploy it.

## Content model

| Type          | Entries   | What it controls                                              |
| ------------- | --------- | ------------------------------------------------------------- |
| `theme`       | exactly 1 | Background, card, text and accent colours for light and dark  |
| `profile`     | exactly 1 | Name, title, intro, contact links, photo, resume PDF          |
| `skillGroup`  | many      | Skill cards (sorted by `order`)                               |
| `experience`  | many      | Jobs (sorted by `order`, 1 = most recent)                     |
| `project`     | many      | Project cards with tags, cover image and link                 |

## Changing colours from Contentful

Open the **Theme** entry and change any of the 8 colours (4 for light mode, 4 for dark). Muted text,
borders and the soft accent tint are derived from them automatically. Values must be hex colours such
as `#c2410c`; anything else is rejected by Contentful and ignored by the site.

To get a visual colour picker instead of typing hex codes:

1. In Contentful, open **Apps → Marketplace**, search for a colour picker app and install it.
2. Go to **Content model → Theme**, open each colour field, and under **Appearance** choose the
   colour picker. Store the value as short text (hex).

## Deploy (Vercel)

1. Push this repo to GitHub and import it in Vercel.
2. Add `CONTENTFUL_SPACE_ID`, `CONTENTFUL_ACCESS_TOKEN` and `CONTENTFUL_REVALIDATE_SECRET` as
   environment variables.
3. In Contentful, **Settings → Webhooks → Add webhook**:
   - URL: `https://<your-site>/api/revalidate`, method `POST`
   - Triggers: Entry and Asset *publish* / *unpublish*
   - Header: `x-revalidate-secret: <same secret>`

Published changes then show up within seconds. Without the webhook the site still refreshes
at least once an hour.

## Languages (English + Arabic)

- English lives at `/en` (the root `/` redirects there) and Arabic at `/ar`, with full right-to-left layout and the IBM Plex Sans Arabic font. The header has a language switcher.
- Contentful has an **Arabic (`ar`)** locale that falls back to English. Translatable fields: profile name/title/tagline/about/location, skill group names, experience role/location/period/highlights, and project title/client/summary. Anything left empty in Arabic shows the English text.
- Interface labels that aren't in Contentful (menu, buttons, section titles) are in `src/lib/i18n.ts`.

## Tests

| Command | What it runs |
| --- | --- |
| `npm test` | Jest unit tests (`tests/unit`): helpers, form validation, the Rifaq.ai browser panel |
| `npm run test:e2e` | Playwright in Google Chrome at desktop, tablet and phone sizes (`tests/e2e`) |
| `npm run test:selenium` | Selenium smoke tests in Google Chrome (`tests/selenium`) |

The browser tests expect the site on `http://localhost:3100`; Playwright starts the dev server itself if nothing is running. They are much faster against a production build: `npm run build`, `npm run start -- -p 3101`, then `E2E_BASE_URL=http://127.0.0.1:3101 npm run test:e2e`. Test visits never reach the real statistics, and the contact form test intercepts its request, so no email is sent.
