/* All the words on the site live here: the 3D city and the classic view both read this file. */
const QR = "1111111001000000101111111|1000001001000011101000001|1011101010110010001011101|1011101011010110001011101|1011101010111010101011101|1000001011001001001000001|1111111010101010101111111|0000000011010000100000000|1011111001011110001111100|1101010111010100010100010|0101001100110011001101011|0110110110001001100000001|1001001110101111111110111|1111000100101000100101010|1011111000001001100111011|1011100010110011111110001|1010101001011111111110100|0000000010010001100011000|1111111000000100101010111|1000001010101000100011000|1011101011011111111110100|1011101011110010111011111|1011101011001100000001101|1000001001110011110111001|1111111010111100000111111".split("|");
const chips = a => `<ul class="chips">${a.map(x => `<li>${x}</li>`).join("")}</ul>`;
const dl = a => `<dl>${a.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join("")}</dl>`;
/* Opens the site inside the portfolio, not in a new tab */
const link = (u, t) => `<button class="btn" data-site="${u}">${t || "Open " + u}</button>`;

/* From the company timeline on keplabs.in */
const JOURNEY = [
  ["2022", "Keshava Elite Projects is founded", "Started to close the gap between academia and industry through AI, robotics, IoT and STEM education."],
  ["2023", "Incorporated as a private limited company", "Expanded into software development, robotics solutions, institutional partnerships and consulting."],
  ["2024", "Growing through collaborations", "Worked with 4 schools, 3 engineering colleges, startups, healthcare organisations and technology companies."],
  ["2025", "From services to products", "Began building our own platforms, including GetFilePilot and the KEP lab simulator, KLS."],
  ["2026", "Building the future", "Engineering simulation, digital twins, AI and robotics platforms, made in India for the world."]
];

const PLACES = [
  { id: "hq", name: "KEP Tower", nav: "About", line: "Who we are and where we are going",
    about: "Keshava Elite Projects (KEP) is an Indian deep-tech company building AI, robotics, embedded and SaaS products, engineering simulation platforms and industry-grade technical courses.",
    screen: { label: "Our journey so far", t: "Our journey so far", b: `<ol class="years">${JOURNEY.map(j => `<li><b>${j[0]}</b><div><h4>${j[1]}</h4><p>${j[2]}</p></div></li>`).join("")}</ol>` },
    items: [
      { t: "Who we are", b: `<figure class="founder"><img src="rakesh.jpg" alt="Rakesh Veerapaneni seated at his desk" width="150" height="150"><figcaption><b>Rakesh Veerapaneni</b><span>Founder & CEO</span><p>Robotics researcher and entrepreneur, leading KEP Labs in building deep-tech and engineering platforms.</p></figcaption></figure><p>Keshava Elite Projects (KEP) is an Indian deep-tech company, founded in 2022, with operations in Hyderabad.</p><h4>What we build</h4><ul class="list"><li>AI and machine learning solutions</li><li>Robotics and embedded systems</li><li>SaaS products for businesses and campuses</li><li>Engineering simulation platforms</li><li>Industry-grade technical courses</li></ul>` },
      { t: "Our vision", b: `<p class="big">To make India a global hub for Industry 5.0, where world-class AI, robotics and smart engineering are designed, built and taught.</p>` },
      { t: "What drives us", b: dl([["Build what matters", "Practical AI, robotics, embedded and SaaS products that solve real problems."], ["Bridge campus and industry", "Hands-on courses, workshops and internships on live products."], ["Make technology accessible", "Simple, affordable tools, made in India for everyone."]]) }
    ] },
  { id: "kls", name: "KLS Studio", nav: "KLS Studio", product: 1, line: "Digital lab infrastructure", accent: "#2f7bff", img: "kls.jpg", page: "kls-page.jpg", url: "kls.keshavaeliteprojects.co.in",
    about: "A digital lab platform that takes practical, lab-style learning online, so students can practise experiments and projects anytime, anywhere.",
    forWho: "Engineering colleges, students and faculty",
    items: [{ t: "Labs in the browser", b: "Practise experiments beyond lab hours and equipment." }, { t: "Built for institutions", b: "Digital labs across departments and batches." }, { t: "Learn by doing", b: "Project-based practice that builds real skills." }] },
  { id: "quanta", name: "Quanta Studio", nav: "Quanta", product: 1, line: "Learn and simulate quantum technology", accent: "#7a5cff", img: "quanta.jpg", page: "quanta-page.jpg", url: "quantamlabs.keplabs.in",
    about: "An interactive academic platform from KEP’s Quantum Labs for learning quantum technology and running simulations, making a tough subject visual and hands-on.",
    forWho: "Students, educators and researchers",
    items: [{ t: "Interactive learning", b: "Lessons that make quantum concepts visual." }, { t: "Simulations", b: "Experiment with quantum systems in the browser." }, { t: "Academic focus", b: "Made for classrooms, labs and self-learners." }] },
  { id: "spandraya", name: "Spandraya", nav: "Spandraya", product: 1, line: "Explore physics interactively", accent: "#23b8b0", demo: "pendulum", url: "spandrya.keplabs.in",
    about: "PhysicsVerse, an interactive physics universe where learners explore concepts through visual simulations instead of formulas alone.",
    forWho: "School and college students, and physics teachers",
    items: [{ t: "Visual simulations", b: "See physics concepts in motion, not just on paper." }, { t: "Explore and experiment", b: "Build intuition by trying ideas step by step." }, { t: "Classroom ready", b: "A teaching aid for physics classrooms." }] },
  { id: "qringet", name: "QRinGet", nav: "QRinGet", product: 1, line: "Scan. Upload. Pay. Pick up.", accent: "#0bb07b", img: "qringet.jpg", page: "qringet-page.jpg", url: "qringet.keplabs.in",
    about: "A cloud-assisted QR printing platform. Customers scan a shop’s QR code, prepare their documents, choose print settings, pay online and track the order until pickup.",
    forWho: "Print shops, colleges and universities, with a 14-day free trial",
    items: [{ t: "One permanent shop QR", b: "Stays the same even when printers change." }, { t: "Payments and tracking", b: "UPI, card or counter payment, with live tracking." }, { t: "Built for campuses", b: "Print centres, student accounts, budgets, reports." }] },
  { id: "getfilepilot", name: "GetFilePilot", nav: "GetFilePilot", product: 1, line: "50+ free online file tools", accent: "#e8503a", demo: "tools", url: "getfilepilot.keshavaeliteprojects.co.in",
    about: "Free browser-based tools for PDFs, images, videos, documents and AI tasks. No signup, no install, and it also works on WhatsApp and Telegram.",
    forWho: "Students, professionals and anyone handling files on the go",
    items: [{ t: "PDF and image tools", b: "Merge, split, compress, convert, resize, crop." }, { t: "Smart converters", b: "Video to MP3, MP4 to GIF, Excel to PDF and more." }, { t: "AI tools", b: "Resume builder, image upscaler, summarizer, OCR." }] },
  { id: "campus", name: "KEP Campus", nav: "Campus", line: "Workshops, internships and careers",
    about: "Hands-on, industry-led workshops where students learn by building, and a six-month internship on live KEP products.",
    items: [
      { t: "Workshops", b: `<p>We bring the lab to your campus: hands-on, industry-led workshops where students learn by building.</p><ul class="list"><li>Led by KEP engineers</li><li>Build a working project in every session</li><li>Certificate of participation</li></ul><h4>Topics</h4>${chips(["IoT", "Embedded Systems", "Robotics", "IoRT", "AI/ML", "AI with Python", "Agentic AI", "AI Chatbot Development"])}` },
      { t: "The tea on our internship", b: dl([["How long?", "6 months, 100% project-based."], ["What will I actually do?", "Learn, then build and ship on a live KEP product."], ["Who’s got my back?", "Mentors from the KEP engineering team."], ["How do I apply?", `Send your resume to <a href="mailto:hr@keshavaeliteprojects.in">hr@keshavaeliteprojects.in</a>.`]]) + `<h4>Tracks</h4>${chips(["Embedded Systems", "AI & Deep Learning", "Robotics", "Aerospace", "DevOps", "Mobile Apps"])}` },
      { t: "Why grow with KEP", b: dl([["Learn on real products", "Work on platforms that real users rely on every day."], ["Industry-ready skills", "AI, robotics, embedded, IoT and SaaS: skills companies hire for."], ["Mentorship from builders", "Learn from engineers who design and ship products."], ["A portfolio that speaks", "Graduate with live projects you can show recruiters."], ["Certificates", "Workshop and internship certificates for your profile."], ["Startup culture", "Ownership, fast learning and real room to grow."]]) }
    ] },
  { id: "contact", name: "Hyderabad Gate", nav: "Contact", line: "Any queries? Let’s connect",
    about: "Our operations are in Hyderabad, so the road ends at its most famous landmark. Come and say hello.",
    items: [
      { t: "Write to us", b: `<p>For careers and internships:</p><p class="big"><a href="mailto:hr@keshavaeliteprojects.in">hr@keshavaeliteprojects.in</a></p><button class="btn" data-copy="hr@keshavaeliteprojects.in">Copy email</button>` },
      { t: "Call or WhatsApp", b: `<p class="big"><a href="tel:+917659867411">+91 76598 67411</a></p><button class="btn" data-copy="+917659867411">Copy number</button>` },
      { t: "Find us", b: `<p class="big">Hyderabad, India</p><p>Everything we make is on our website.</p>${link("keplabs.in")}` }
    ] }
];
for (const p of PLACES) if (!p.screen) p.screen = p.product ? { label: "View project" } : { label: p.items[0].t, same: 0 };
