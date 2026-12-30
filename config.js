/* KEP Labs Experience City: ALL content and settings live in this file. Nothing here is repeated in another file. */
const QR = "1111111001000000101111111|1000001001000011101000001|1011101010110010001011101|1011101011010110001011101|1011101010111010101011101|1000001011001001001000001|1111111010101010101111111|0000000011010000100000000|1011111001011110001111100|1101010111010100010100010|0101001100110011001101011|0110110110001001100000001|1001001110101111111110111|1111000100101000100101010|1011111000001001100111011|1011100010110011111110001|1010101001011111111110100|0000000010010001100011000|1111111000000100101010111|1000001010101000100011000|1011101011011111111110100|1011101011110010111011111|1011101011001100000001101|1000001001110011110111001|1111111010111100000111111".split("|");

const CONFIG = {
  version: "2.2",
  /* Name used everywhere for the quantum product. Change this one line once a brand is approved. */
  quantumName: "Quanta Studio",
  tagline: "Walk Through the Future of Engineering.",
  corporate: "Built in India. Designed for the World.",
  /* Secure lead API. While empty, enquiries are prepared as an email and never shown as sent. */
  leadEndpoint: "",
  businessEmail: "info@keplabs.in",
  careersEmail: "hr@keshavaeliteprojects.in",
  phone: "+91 76598 67411", phoneRaw: "+917659867411",
  privacyUrl: "https://keplabs.in/privacy-policy",
  /* Addresses where product sites may load live inside the portfolio. Elsewhere the captures are shown. */
  liveHosts: /(^|\.)(keplabs\.in|keshavaeliteprojects\.(co\.)?in|keshavaeliteprojects\.github\.io|srivanikeplabs-source\.github\.io)$/
};

/* Release status shown beside every capability */
const STATUS = { live: "On the product site", model: "Working model here", plan: "Planned", offer: "Offered", research: "Research direction", ask: "Ask us for status" };

const DISTRICTS = {
  corporate: { name: "Corporate District", c: "#f58e37" },
  engineering: { name: "Engineering District", c: "#2f7bff" },
  scientific: { name: "Scientific District", c: "#7a5cff" },
  enterprise: { name: "Enterprise District", c: "#0f9d70" },
  academic: { name: "Research and Academic District", c: "#c2578f" },
  business: { name: "Gateway District", c: "#d9a441" }
};

/* Published on keplabs.in */
const JOURNEY = [
  ["2022", "Keshava Elite Projects is founded", "Started to close the gap between academia and industry through AI, robotics, IoT and STEM education."],
  ["2023", "Incorporated as a private limited company", "Expanded into software development, robotics solutions, institutional partnerships and consulting."],
  ["2024", "Growing through collaborations", "Worked with 4 schools, 3 engineering colleges, startups, healthcare organisations and technology companies."],
  ["2025", "From services to products", "Began building our own platforms, including GetFilePilot and the KEP lab simulator, KLS."],
  ["2026", "Engineering and scientific platforms", "Engineering simulation, digital twins, AI and robotics platforms, made in India for the world."]
];
const LEADERS = [
  ["Mahesh Kalluri", "Co-Founder and CFO", "Financial strategy, business planning and sustainable growth."],
  ["Krishna", "Senior Software Developer", "Scalable software and the technical foundations of the engineering products."],
  ["Anusha", "Embedded Systems Engineer", "Embedded and hardware-integrated solutions for robotics and IoT."],
  ["Srinivas", "Software Developer, PhysicsVerse", "Interactive physics simulations and digital learning."]
];

const ENQUIRIES = ["Product Demo", "Institutional Partnership", "Enterprise Solutions", "Research Collaboration", "Investment Enquiry", "General Business Enquiry"];

/* Every tower uses the same six zones: overview, demo, tech, apps, cases, desk */
const ZONES = [["overview", "Overview"], ["demo", "Demo"], ["tech", "Technology"], ["apps", "Applications"], ["cases", "Case Studies"], ["desk", "Business Desk"]];

const TOWERS = [
  { id: "hq", name: "KEP Tower", nav: "KEP Tower", district: "corporate", category: "Corporate Headquarters", line: "Company, leadership and technology",
    heading: "Engineering the Future of Science and Technology",
    about: ["Keshava Elite Projects (KEP Labs) is an Indian DeepTech company building engineering and scientific software platforms across robotics, artificial intelligence, simulation, embedded systems, quantum computing and intelligent automation.",
      "Our vision is to bridge the gap between education, scientific research and industrial engineering through accessible, simulation-driven technologies."],
    founder: true, demoTitle: "Product ecosystem", demos: [], ecosystem: true,
    techTitle: "Technology ownership",
    tech: [["Robotics and embedded systems", "Robotic arms, controllers and sensor systems, modelled in KLS Studio.", "live"], ["Engineering simulation", "Browser-based circuit, firmware and robotics simulation.", "live"], ["Quantum computing", "Circuit modelling and quantum learning on classical simulators.", "live"], ["Intelligent automation", "Print and document workflows through QRinGet and GetFilePilot.", "live"], ["Artificial intelligence", "AI utilities inside our products and engineering-focused research.", "research"]],
    apps: [["Universities and colleges", "Virtual laboratories, faculty enablement and Centre of Excellence proposals."], ["Schools", "Interactive physics for classrooms."], ["Industry", "Engineering simulation, embedded and automation requirements."], ["Print and document businesses", "Self-service printing and document workflow software."], ["Research institutions", "Joint work in simulation, robotics and quantum technologies."]],
    casesTitle: "Customers and partners", cases: [["Institutional work to date", "4 schools and 3 engineering colleges, alongside startups, healthcare organisations and technology companies, as published on keplabs.in."]],
    desk: { cta: "Request Corporate Meeting", type: "General Business Enquiry", points: ["Corporate meetings and presentations", "Company profile on request", "Strategic and investor conversations"] }, url: "keplabs.in" },

  { id: "kls", name: "KLS Studio", nav: "KLS Studio", product: 1, district: "engineering", category: "Engineering Simulation and Robotics", line: "Virtual engineering centre",
    heading: "Build. Simulate. Learn. Innovate.", url: "kls.keshavaeliteprojects.co.in", img: "kls.jpg", page: "kls-page.jpg",
    about: ["KLS Studio is a browser-based virtual engineering platform where students, engineers and innovators design, connect, program, simulate and validate engineering systems before moving to physical hardware."],
    problem: "Physical laboratories are limited by equipment, scheduling and maintenance.", solution: "A complete engineering workflow in the browser, repeatable by every student.", audience: "Universities, engineering departments, researchers and industrial customers.",
    flow: [["Idea", "Define the engineering problem"], ["Design", "Create the system architecture"], ["Connect", "Wire electronic and hardware components"], ["Code", "Develop embedded or control logic"], ["Simulate", "Run the virtual system"], ["Debug", "Find and correct errors"], ["Prototype", "Prepare for physical build"]],
    demos: ["led", "controller", "iot", "arm", "pcb", "pid"],
    techTitle: "Engineering stations",
    tech: [["Electronics Studio", "Components, circuits and measurements.", "live"], ["Embedded Studio", "Microcontrollers, GPIO and programming.", "live"], ["IoT Studio", "Sensors, connectivity and data monitoring.", "live"], ["Robot Arm Studio", "Kinematics, control and robotic operations.", "live"], ["PCB Studio", "Schematic and PCB design workflow.", "live"], ["Control Systems", "PID, LQR and system response.", "plan"], ["Digital Twins", "Virtual representation of engineering systems.", "plan"]],
    apps: [["Engineering colleges", "Digital labs across departments and batches, alongside physical labs."], ["Faculty development", "Lab exercises that faculty can prepare, repeat and assess."], ["Robotics training", "Kinematics and pick-and-place practice before touching a real arm."], ["Industrial prototyping", "Early checks of circuits and control logic before hardware."]],
    desk: { cta: "Request Institutional Demo", type: "Institutional Partnership", points: ["Institutional licensing", "Faculty development and curriculum integration", "Virtual laboratory deployment", "Workshops and technical support", "Centre of Excellence opportunities"] } },

  { id: "quanta", name: CONFIG.quantumName, nav: "Quanta Studio", product: 1, district: "scientific", category: "Quantum Computing and Research Centre", line: "Quantum computing and research",
    heading: "Explore. Experiment. Engineer Quantum Systems.", url: "quantamlabs.keplabs.in", img: "quanta.jpg", page: "quanta-page.jpg",
    about: ["The platform supports quantum computing education, quantum circuit modelling, scientific experimentation and reproducible research workflows.", "Students, faculty and researchers investigate quantum systems through mathematical models, interactive experiments and computational simulation."],
    problem: "Quantum systems are abstract, and real hardware is hard to access.", solution: "Visual, mathematical experiments that run in the browser.", audience: "Students, faculty and researchers.",
    demos: ["qubit", "gates", "teleport"],
    techTitle: "Research stations",
    tech: [["Quantum fundamentals", "Qubits, superposition and measurement.", "live"], ["Bloch sphere", "State representation and rotation.", "live"], ["Quantum circuits", "Gates and circuits, including a Grover walkthrough.", "live"], ["Post-quantum cryptography", "ML-KEM and ML-DSA demonstrations.", "live"], ["Optimisation", "QAOA energy landscapes.", "live"], ["Research workbench", "Experiment configuration and result analysis.", "plan"], ["Virtual quantum computer", "Simulated hardware parameters.", "plan"]],
    honest: [["Classical simulation", "Every demo in this portfolio computes exact quantum states on your own device."], ["Noise-model simulation", "The noise demo applies a depolarizing model, not measured device data."], ["Quantum hardware", "No demo here runs on a quantum processor."], ["Planned research", "Marked Planned above until released."]],
    apps: [["Undergraduate teaching", "Make superposition, measurement and entanglement visible."], ["Faculty and curriculum", "Structured experiments with stated models and limits."], ["Research groups", "Joint development of reproducible simulation workflows."]],
    desk: { cta: "Request Research Collaboration", type: "Research Collaboration", points: ["Research collaboration", "Institutional demonstrations", "Curriculum and faculty programmes"] } },

  { id: "qbitro", name: "Qbitro Studio", nav: "Qbitro", product: 1, district: "scientific", category: "Quantum Learning and Experimentation", line: "Quantum circuits and virtual labs",
    heading: "Your quantum ideas. Ready to experiment.", url: "qbitro.keplabs.in", img: "qbitro.jpg", page: "qbitro-page.jpg",
    about: ["Qbitro Studio is a workspace for designing quantum circuits, running virtual laboratories and studying simulated quantum systems.", "Learners predict an outcome, choose the inputs, run the experiment and record what they found."],
    problem: "Quantum ideas are hard to test without a lab.", solution: "Guided virtual experiments and a circuit studio in the browser.", audience: "Students, faculty and institutions.",
    demos: ["bell", "noise", "gates"],
    techTitle: "Inside Qbitro Studio",
    tech: [["Circuit Studio", "Place gates, inspect states and compare measurements.", "live"], ["Virtual labs", "Born’s rule, photon polarisation, Bell states, Grover’s search, decoherence and Ramsey interference.", "live"], ["Virtual quantum computer", "Processor connectivity and noise models, all simulated.", "live"], ["Institution tools", "Guided experiments and assignment templates.", "live"], ["Research workflows", "Measurement analysis and reproducible experiments. A preview on the product site.", "research"]],
    honest: [["Software simulation", "Results come from simulation, not from a physical quantum processor."]],
    apps: [["Learn quantum", "Guided, interactive experiments for beginners."], ["Build circuits", "Design, run and compare small circuits."], ["Teach a class", "Structured experiments with faculty review."], ["Research pilots", "Help shape the research tools."]],
    desk: { cta: "Book a Qbitro Demo", type: "Product Demo", points: ["Product demonstration", "Institution pilot", "Faculty demo"] } },

  { id: "spandrya", name: "Spandrya", nav: "Spandrya", product: 1, district: "scientific", category: "Interactive Physics and Scientific Learning", line: "Scientific discovery centre",
    heading: "Don’t Learn Physics. Experience It.", url: "spandrya.keplabs.in",
    about: ["Spandrya is an interactive physics platform that turns theoretical concepts into visual, mathematical and experimental learning.", "Students explore physical phenomena, change parameters, observe system behaviour and connect equations to real-world science."],
    problem: "Physics is often taught as formulas without seeing the system behave.", solution: "Experiments where every parameter can be changed and measured.", audience: "Schools, colleges and physics teachers.",
    demos: ["projectile", "pendulum", "ohm", "refraction", "waves", "heat"],
    techTitle: "Exhibition stations",
    tech: [["Mechanics", "Projectile motion.", "model"], ["Energy and work", "Pendulum with kinetic and potential energy.", "model"], ["Electricity", "Ohm’s law circuit.", "model"], ["Optics", "Refraction and total internal reflection.", "model"], ["Waves and sound", "Two-source interference.", "model"], ["Thermodynamics", "Heat conduction in a rod.", "model"], ["Magnetism", "Field visualisation.", "plan"], ["Modern physics", "Atomic and quantum concepts.", "plan"], ["Teacher Studio", "Classroom and assignment workflows.", "ask"]],
    apps: [["Classroom demonstrations", "Show the effect of one parameter at a time on a projector."], ["Student practice", "Predict, change, observe and explain."], ["Remote learning", "Experiments that need only a browser."]],
    desk: { cta: "Request School or Institutional Demo", type: "Institutional Partnership", points: ["School and college demonstrations", "Classroom pilots", "Teacher orientation"] } },

  { id: "qringet", name: "QRinGet", nav: "QRinGet", product: 1, district: "enterprise", category: "Business Automation and Printing Technology", line: "Smart printing centre",
    heading: "Scan. Upload. Pay. Print.", url: "qringet.keplabs.in", img: "qringet.jpg", page: "qringet-page.jpg",
    about: ["QRinGet simplifies document printing through QR-based customer access, digital uploads, payment processing and print-order management."],
    problem: "Counter queues, files sent over chat and lost USB drives.", solution: "Customers prepare and pay from their phone; the shop manages every job in one place.", audience: "Print shops, universities, libraries and commercial organisations.",
    demos: ["print"],
    techTitle: "How it is built",
    tech: [["Permanent shop QR", "The code stays the same when printers change.", "live"], ["Document upload and settings", "Copies, colour, sides and paper size.", "live"], ["Payment and tracking", "Online or counter payment with order tracking.", "live"], ["Printer management", "Route jobs across several printers.", "live"], ["Staff roles", "Operator and manager permissions.", "live"], ["Campus controls", "Budgets, approvals and print centres.", "live"]],
    apps: [["Print shops", "Shorter counters and fewer lost files."], ["Universities", "Several print centres with student accounts."], ["Libraries", "Self-service printing without shared computers."], ["Offices", "Track print spending by department."]],
    desk: { cta: "Register Your Print Shop", type: "Enterprise Solutions", register: "qringet.keplabs.in/shop/register/", points: ["Starter plan for small copy shops", "Pro plan for busy commercial shops", "Campus and multi-branch deployment", "Current prices and billing terms on request"] } },

  { id: "getfilepilot", name: "GetFilePilot", nav: "GetFilePilot", product: 1, district: "enterprise", category: "Document Processing and Digital Productivity", line: "Enterprise software centre",
    heading: "Simplify Your Digital Document Workflows.", url: "getfilepilot.keshavaeliteprojects.co.in",
    about: ["GetFilePilot is a digital productivity platform for document management, file conversion, image processing and supported AI-powered utilities."],
    problem: "Everyday file work is spread over many separate tools.", solution: "One place for common document, image and conversion tasks.", audience: "Students, professionals and business teams.",
    demos: ["image"],
    techTitle: "Tool families",
    tech: [["Image tools", "Resize and compress.", "model"], ["PDF tools", "Merge, split and compress.", "ask"], ["File conversion", "Supported document and media formats.", "ask"], ["AI utilities", "Approved AI features such as OCR and summaries.", "ask"], ["Privacy and retention", "Processing and retention terms shared on request.", "ask"]],
    apps: [["Education", "Prepare assignments and applications in the right size and format."], ["Offices", "Combine and shrink documents before sharing."], ["Print preparation", "Clean up files before they reach the QRinGet counter."]],
    desk: { cta: "Explore GetFilePilot", type: "Enterprise Solutions", points: ["Business and team enquiries", "Document workflow requirements", "Privacy and retention questions"] } },

  { id: "campus", name: "KEP Campus", nav: "Campus", district: "academic", category: "Academic Partnerships and Engineering Education", line: "Institutional centre",
    heading: "Bridging Academia, Research and Industry.",
    about: ["KEP Campus connects academic learning with practical engineering, scientific technologies, project-based training and industry-oriented development."],
    audience: "Universities, colleges, schools and training partners.",
    demoTitle: "Try a lab exercise", demos: ["led", "pendulum", "qubit"],
    techTitle: "Programmes",
    tech: [["Institutional solutions", "Academic software licensing and integration.", "offer"], ["Centre of Excellence", "Engineering and scientific laboratory proposals.", "offer"], ["Technical programmes", "IoT, embedded systems, robotics, AI and ML, Python and agentic AI.", "offer"], ["Faculty development", "Training and technical enablement.", "offer"], ["Workshops", "Hands-on sessions led by KEP engineers, with a working project and a certificate.", "offer"], ["Internships", "Six months, project-based, with mentors from the engineering team.", "offer"]],
    apps: [["Memorandum of understanding", "A framework for software, training and joint projects."], ["Workshop on your campus", "Students build a working project in each session."], ["Virtual laboratory", "KLS Studio alongside the existing curriculum."], ["Internship tracks", "Embedded systems, AI and deep learning, robotics, aerospace, DevOps and mobile apps. Apply to " + CONFIG.careersEmail + "."]],
    casesTitle: "Partnerships and student projects",
    desk: { cta: "Become an Institutional Partner", type: "Institutional Partnership", points: ["Academic partnerships and MoUs", "Workshops and faculty development", "Centre of Excellence proposals"] } },

  { id: "research", name: "Research Centre", nav: "Research", district: "academic", category: "Proposed Research and Development Centre", line: "Research directions, proposed", proposed: true,
    heading: "From Research Idea to Engineering Platform.",
    about: ["This proposed centre sets out where KEP Labs intends to invest its research effort. Directions are listed by stage, so an idea is never presented as a finished technology."],
    audience: "Research institutions, government organisations and industrial partners.",
    demoTitle: "Working models", demos: ["pid", "arm", "noise"],
    techTitle: "Research divisions",
    tech: [["Robotics and control", "Robot dynamics, PID, LQR, MPC and autonomous systems.", "research"], ["Embedded intelligence", "Microcontrollers, FPGA, sensor systems and edge AI.", "research"], ["Quantum technologies", "Simulation, algorithms and post-quantum cryptography.", "research"], ["Engineering validation", "Controller testing and hardware-in-the-loop concepts.", "research"], ["Industrial automation", "Digital twins and intelligent industrial systems.", "research"], ["Artificial intelligence", "Agentic and engineering-focused AI systems.", "research"]],
    apps: [["Joint research", "Shared problem definition, methods and publication."], ["Technology evaluation", "Independent testing of controllers and models."], ["Government programmes", "Capability building in simulation and robotics."]],
    casesTitle: "Published evidence",
    desk: { cta: "Propose a Collaboration", type: "Research Collaboration", points: ["Scientific and engineering collaboration", "Government and institutional programmes", "Student and faculty research"] } },

  { id: "ongole", name: "Ongole Gate", nav: "Ongole", district: "business", category: "Our First Office, Narsapur, Ongole", line: "Where KEP Labs began",
    heading: "Where the Journey Began.",
    about: ["Our first office is in Narsapur, Ongole, Andhra Pradesh. This gate marks the start of the KEP Labs story.", "The bull above the arch is a nod to the Ongole breed that carries the region’s name."],
    timeline: true, demoTitle: "Start with the basics", demos: ["led", "ohm", "pendulum"],
    techTitle: "What we set out to do", tech: [["Artificial intelligence", "Practical AI for learning and industry."], ["Robotics", "Hands-on robotics for students and engineers."], ["Internet of Things", "Connected sensors and devices."], ["STEM education", "Closing the gap between academia and industry."]],
    apps: [["Schools", "Early hands-on science and technology learning."], ["Engineering colleges", "Projects, training and academic collaboration."], ["Startups and companies", "Technology development and consulting."]],
    desk: { cta: "Contact KEP Labs", type: "General Business Enquiry", points: [] } },

  { id: "contact", name: "Hyderabad Gate", nav: "Hyderabad", district: "business", category: "Client Experience Centre", line: "Sales, partnerships and enquiries",
    heading: "Let’s Build the Future Together.",
    about: ["Meet KEP Labs in Hyderabad, or tell us what you need and the right team will reply."],
    contact: true, demoTitle: "Choose a demonstration", demos: ["led", "bell", "pendulum", "print", "image"],
    techTitle: "How we work", tech: [["Understand", "Your goal, users and constraints.", "offer"], ["Demonstrate", "The product or model that fits.", "offer"], ["Propose", "Scope, licensing and timeline.", "offer"], ["Deliver", "Deployment, training and support.", "offer"]],
    apps: [["Product demo", "See a specific product with your use case."], ["Institutional partnership", "Academic licensing and MoUs."], ["Enterprise solutions", "Commercial engineering and software requirements."], ["Research collaboration", "Scientific and engineering work together."], ["Investment enquiry", "Investor and strategic partner communication."]],
    desk: { cta: "Send Business Enquiry", type: "General Business Enquiry", points: [] } }
];
/* The order of the journey through the city */
const ORDER = ["ongole", "hq", "getfilepilot", "kls", "qringet", "spandrya", "quanta", "qbitro", "campus", "research", "contact"];
TOWERS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
/* What travels between one stop and the next: [button, caption while moving] */
const TRIPS = [
  ["Assemble the robot", "A humanoid robot assembles itself and walks to KEP Tower"],
  ["Launch the paper rocket", "A paper rocket flies to GetFilePilot"],
  ["Send the mobile robot", "A mobile robot with a robotic arm drives to KLS Studio"],
  ["Send the QR robot", "A humanoid robot carries the QR code to QRinGet"],
  ["Push off", "Action and reaction: throwing balls back pushes the cart forward, and the flywheel’s inertia keeps it spinning"],
  ["Send the wave", "An encrypted wave travels to Quanta Studio"],
  ["Send the quantum key", "Encrypted waves carry a key to Qbitro Studio"],
  ["Send the research drone", "A research drone carries a sample to KEP Campus"],
  ["Release the atom", "An atom model travels to the Research Centre"],
  ["Send the satellite", "A research satellite scans its way to Hyderabad"]
];
const PLACES = TOWERS, PRODUCTS = TOWERS.filter(t => t.product), byId = id => TOWERS.find(t => t.id === id);

/* Presenter mode: [tower, zone, presenter note] */
const TOURS = {
  "University": { title: "University management presentation", steps: [["hq", "overview", "Who KEP Labs is and why simulation matters to engineering education."], ["kls", "overview", "Walk through idea to prototype. Then play the robot arm or LED demo."], ["quanta", "demo", "Show one qubit, then its gates. The Bell state is in the Qbitro tower. Say clearly that this is classical simulation."], ["campus", "tech", "Ask which department would run a first workshop."], ["contact", "desk", "Agree the next step and complete the enquiry together."]] },
  "School": { title: "School presentation", steps: [["hq", "overview", "Keep the introduction to one minute."], ["spandrya", "demo", "Let a teacher change the pendulum length and predict the period."], ["campus", "tech", "Workshops and teacher orientation."], ["contact", "desk", "Offer a classroom pilot."]] },
  "Industrial customer": { title: "Industrial customer presentation", steps: [["hq", "tech", "Focus on simulation, embedded and robotics."], ["kls", "demo", "Use the robot arm, then the controller."], ["research", "tech", "Be clear that these are research directions."], ["contact", "desk", "Capture the requirement in the customer’s own words."]] },
  "Print shop": { title: "Print shop presentation", steps: [["qringet", "overview", "Start with the counter queue problem."], ["qringet", "demo", "Run one order from scan to pickup."], ["qringet", "apps", "Pick the use case closest to this shop."], ["qringet", "desk", "Confirm current plan prices before quoting."]] },
  "Investor": { title: "Investor presentation", steps: [["hq", "overview", "Vision and technology ownership."], ["hq", "demo", "The product ecosystem."], ["hq", "cases", "Use only published, verified traction."], ["research", "tech", "Roadmap by stage."], ["contact", "desk", "Set up the follow-up meeting."]] },
  "Government organisation": { title: "Government organisation presentation", steps: [["hq", "overview", "Indian DeepTech, built in India."], ["research", "tech", "Research directions and their stage."], ["kls", "tech", "Technical capability with release status."], ["contact", "desk", "Collaboration route and contacts."]] },
  "General corporate client": { title: "Corporate client presentation", steps: [["hq", "overview", "Company introduction."], ["hq", "demo", "Let the client choose the relevant product."], ["qringet", "apps", "Business applications."], ["getfilepilot", "apps", "Document workflow applications."], ["contact", "desk", "Agree the next step."]] }
};
