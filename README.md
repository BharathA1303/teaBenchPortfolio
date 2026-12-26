# Tea Bench franchise site

Vite, TypeScript, WebCodecs, Three.js and Lenis.

    npm install
    npm run dev       # local preview
    npm run build     # production files in dist/

**Connecting the form.** Copy `.env.example` to `.env.local` and set `VITE_ENQUIRY_ENDPOINT` to a URL that accepts a JSON POST, then rebuild.
Until it is set, the production form tells visitors the enquiry was not sent and offers a prefilled email and the phone number.
Fields are listed in `src/enquiry.ts` and match the current site's Firebase `teabench` collection, plus `outlet`.

| Where | What |
|---|---|
| `index.html` | all page copy |
| `src/style.css` | layout and brand colours |
| `src/film.ts` | the mill film scrubbed by scroll, and the bowl beside the form |
| `src/frames.ts`, `src/decode.worker.ts` | turns the film into frames |
| `src/menu.ts` | menu names for the 3D outlet board; the menu section is plain HTML in `index.html` |
| `src/gl/` | the 3D outlet and its three models |
| `public/film/` | the stone-mill reference clips, regraded from matcha green to chai (`-m` = phone size) |

The film clips come from the supplied LEAF / STILL template. Confirm the template's licence covers client use before launch.
