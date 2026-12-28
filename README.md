# KEP Labs Experience City, V2.0

A static website: no build step. Open `index.html` through any web host (GitHub Pages works).

| File | What it holds |
|---|---|
| `config.js` | All content: towers, products, contacts, tours, links. Edit text here only. |
| `demos.js` | The working demonstrations |
| `app.js` | Panels, presenter mode, search, map, enquiry form, classic view |
| `city.js` | The 3D city and rooms |
| `style.css`, `index.html` | Look and page structure |
| `sw.js` | Offline copy, used only on the hosted site |

## Common changes
- **Quantum product name:** `quantumName` in `config.js`. It changes everywhere, including the building sign.
- **Enquiries to a CRM:** put a secure HTTPS address in `leadEndpoint`. It receives JSON by POST and must answer with a 2xx status only after saving. Never put a CRM key in these files; they are public. Until this is set, visitors get a ready-written enquiry to email.
- **Logos:** replace `logo-kls.png`, `logo-quanta.png` and `logo-qringet.png`. Spandrya and GetFilePilot use temporary drawn icons in `city.js` until official logos arrive.

## Links
`#pitch`, `#city`, `#demos`, `#classic`, or a tower such as `#kls` or `#qringet`.
