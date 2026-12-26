# KEP Labs city

A 3D portfolio for Keshava Elite Projects: ride an auto-rickshaw through a night city and step inside each product.

Plain HTML, CSS and JavaScript. There is nothing to install or build.

## Files

| File | What it is |
|---|---|
| `index.html` | Page layout and styles |
| `data.js` | All the text: products, links, internship, contact details |
| `ui.js` | Cards, classic view and the in-page website viewer |
| `city.js` | The 3D city, rooms and vehicle |
| `logo*.png`, `*.jpg` | Logos, photo and website captures |

## Run it on your computer

    python3 -m http.server 8000

Then open http://localhost:8000. Opening `index.html` directly will not show the images inside the 3D city.

## Put it live with GitHub Pages

Settings > Pages > Source: Deploy from a branch > Branch: `main`, folder `/ (root)` > Save.

## Common changes

- **Text and links:** edit `data.js`.
- **Product logo:** add `logo-<id>.png` (square) and list it in `LOGOS` in `city.js`. Spandraya and GetFilePilot still use temporary icons.
- **Live websites inside the page:** set by `SHOW_LIVE_SITES` in `ui.js`.
