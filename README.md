# KEP Labs Experience City, V5.0

A static website: no build step. Open `index.html` through any web host (GitHub Pages works).

| File | What it holds |
|---|---|
| `config.js` | All content: towers, products, contacts, tours, links. Edit text here only. |
| `demos.js` | The working demonstrations |
| `app.js` | Panels, presenter mode, search, map, enquiry form, About us page |
| `campus.js` | The evening campus: buildings, lake, trees, roads |
| `city.js` | Travellers, cameras, signs and building interiors |
| `style.css`, `index.html` | Look and page structure |
| `sw.js` | Offline copy, used only on the hosted site |

## Common changes
- **Order of the city:** the order of `TOWERS` in `config.js`. What travels between stops is in `TRIPS`.
- **Enquiries to a CRM:** put a secure HTTPS address in `leadEndpoint`. It receives JSON by POST and must answer with a 2xx status only after saving. Never put a CRM key in these files; they are public. Until this is set, visitors get a ready-written enquiry to email.
- **Logos:** replace `logo-kls.png`, `logo-qbitro.png`, `logo-quanta.png` and `logo-qringet.png`. Spandrya and GetFilePilot use temporary drawn icons in `city.js` until official logos arrive.

## Links
`#pitch`, `#city`, `#demos`, `#company`, `#ecosystem`, `#rnd`, `#industries`, `#academics`, `#vision2030`, `#contact`, or a building such as `#kls` or `#qringet`.
