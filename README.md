# Sabki Awaaz (सबकी आवाज़)

A voice-first civic accountability prototype for India. A citizen speaks a public problem in their own language. Every voice on the same problem joins one "goonj" (echo), the elected representative must answer in public, and only citizens can say the problem is fixed.

Theme: Public infrastructure and civic services.

## Run it

```bash
docker compose up
```

Then open http://localhost:3000 in Chrome.

No `.env` file and no secret keys are needed. Speech recognition and speech output use the browser's Web Speech API, and complaints are understood by a parser built into the app.

Without Docker: `npm install`, then `npm start` (Node 20 or newer).

## Try it in two minutes

1. **Speak.** On the first screen press the mic and say: "Rampur mein bees din se transformer jala hua hai". There are two villages called Rampur, so the app asks which one. Answer "Mishrikh".
2. **Confirm.** The app reads back what it understood. Say "haan", or tap the button.
3. **See the goonj.** Your voice joins 47 others. Open the Map tab to see the cluster.
4. **Leader side.** Open Leaders, then "Leader and officer panel". Reply by voice and press "Work done".
5. **Citizen-only closure.** Back on the first screen open "My complaints" and answer "Not fixed". In the Demo panel press "Neighbours say: not fixed". The cluster reopens as a false closure.
6. **Tamper check.** In the Demo panel press "Tamper with one record", then on Leaders press "Check now". It reports the exact record that was changed.

The Demo panel can also play three voices (Hindi, English, Tamil) about the same transformer, so the flow can be shown without a microphone.

## What is built

| Area | What it does |
|---|---|
| Voice flow | One mic button, live transcript, spoken confirmation, voice or tap answers at every step |
| When things go wrong | Unclear audio re-asks once, then switches to tappable icons. Ambiguous or unknown villages get a follow-up question. Blocked mic or unsupported browser switches to typing |
| Understanding | Hindi, Hinglish and English keywords, some Tamil, Bengali and Marathi, spoken numbers ("bees din"), fuzzy village names ("Raampur") |
| Goonj | Complaints with the same department within 3 km join one cluster. One phone number gets one voice per cluster |
| Public map | Clusters sized by number of citizens. Each status has its own colour and shape |
| Leader scorecard | Raised, fixed, ignored, false closures, average reply time and a grade, with the method shown |
| Citizen-only closure | "Work done" is only a claim. The cluster closes when at least 60% of answering citizens say it is fixed |
| Escalation | Clusters ignored for 15 days are marked escalated and get a downloadable RTI draft in English and Hindi |
| Tamper-evident log | Every event stores a SHA-256 hash of its content and of the previous event |
| Privacy | Phone numbers are stored only as a hash. Leaders see counts, never people |

## How it is organised

```
server.js         API and static file server (Express)
src/extract.js    built-in complaint parser
src/store.js      JSON file store and hash-chained event log
src/seed.js       demo district: villages, departments, fictional leaders
public/           the web app (plain HTML, CSS and JavaScript)
test/smoke.js     parser checks (npm test)
```

## Environment variables

All optional. See `.env.example`.

| Variable | Purpose | Without it |
|---|---|---|
| `PORT` | Port to listen on | 3000 |
| `AI_API_KEY` | Reserved for AI understanding of complaints | The built-in parser is used and the app shows "key not set" |

## Limits of this prototype

- The demo covers one district (Sitapur, Uttar Pradesh) with 12 villages. Village coordinates are approximate, and every leader and officer is fictional.
- Browser speech recognition works best in Chrome and needs HTTPS when not on localhost.
- Screen text is in Hindi and English. Tamil, Bengali and Marathi are recognised as speech, but village names are matched only in Latin and Devanagari script.
- The leader panel and demo panel have no login. A real deployment needs verified official accounts and OTP checks on phone numbers.
- Data is kept in a JSON file. A real deployment would use a database.
