/* KEP Labs Experience City: ALL content and settings live in this file. Nothing here is repeated in another file. */
const QR = "1111111001000000101111111|1000001001000011101000001|1011101010110010001011101|1011101011010110001011101|1011101010111010101011101|1000001011001001001000001|1111111010101010101111111|0000000011010000100000000|1011111001011110001111100|1101010111010100010100010|0101001100110011001101011|0110110110001001100000001|1001001110101111111110111|1111000100101000100101010|1011111000001001100111011|1011100010110011111110001|1010101001011111111110100|0000000010010001100011000|1111111000000100101010111|1000001010101000100011000|1011101011011111111110100|1011101011110010111011111|1011101011001100000001101|1000001001110011110111001|1111111010111100000111111".split("|");

const CONFIG = {
  version: "5.0",
  heading: "Engineering Tomorrow’s Technologies.",
  intro: "An Indian deep-tech company developing engineering software, scientific computing platforms, intelligent hardware systems and next-generation research technologies.",
  explore: "Explore our technology ecosystem and discover how we are working to connect scientific discovery, virtual engineering, physical experimentation and industrial innovation.",
  corporate: "Built in India. Engineered for the World.",
  words: "Science. Engineering. Research. Technology.",
  /* Secure lead API. While empty, enquiries are prepared as an email and never shown as sent. */
  leadEndpoint: "",
  businessEmail: "info@keplabs.in",
  careersEmail: "hr@keshavaeliteprojects.in",
  phone: "+91 76598 67411", phoneRaw: "+917659867411",
  site: "keplabs.in", experience: "portfolio.keplabs.in",
  privacyUrl: "https://keplabs.in/privacy-policy",
  /* Addresses where product sites may load live inside the portfolio. Elsewhere the captures are shown. */
  liveHosts: /(^|\.)(keplabs\.in|keshavaeliteprojects\.(co\.)?in|keshavaeliteprojects\.github\.io|srivanikeplabs-source\.github\.io)$/
};

/* Status shown beside every capability */
const STATUS = { live: "On the product site", model: "Working model here", plan: "Future extension", proposed: "Proposed", offer: "Offered", emerging: "Emerging initiative", research: "Research", long: "Long-term research", pilot: "Pilot", ask: "Pilot, ask for status" };

const DISTRICTS = {
  corporate: { name: "KEP HQ", no: "", c: "#f58e37" },
  engineering: { name: "KLS Studio Engineering Park", no: "District 01", c: "#2f7bff" },
  quantum: { name: "Quantum Technology Research Park", no: "District 02", c: "#7a5cff", head: "Building the Future of Scientific Computing", intro: "Our quantum technology initiative focuses on developing accessible computational research environments, quantum experimentation tools and future research capabilities." },
  robotics: { name: "Quantum Robotics Research Centre", no: "District 03", c: "#a34de0" },
  science: { name: "Spandrya Science Park", no: "District 04", c: "#12929c" },
  techbench: { name: "KEP TechBench Industrial Park", no: "District 05", c: "#d9731a" },
  automation: { name: "KEP Digital Automation Park", no: "District 06", c: "#0f9d70", head: "Simplifying Everyday Digital Operations", intro: "Our digital automation division develops practical commercial technologies that improve document workflows, operational efficiency and digital productivity." },
  academic: { name: "KEP Campus", no: "", c: "#7f8fae" },
  future: { name: "Vision 2030", no: "", c: "#1f8fd0" }
};

const JOURNEY = [
  ["2022", "Founded Keshava Elite Projects", "The company journey starts."],
  ["2023", "Building the foundation", "Keshava Elite Projects Private Limited is established."],
  ["2024", "Growing through collaborations", "Work with schools, engineering colleges and technology companies."],
  ["2025", "From services to products", "Development of our own technology platforms begins."],
  ["2026", "Building the future", "Engineering, quantum, physics and digital automation platforms come together as one ecosystem."]
];

const COMPANY = {
  about: ["KEP Labs (Keshava Elite Projects) is an Indian deep-tech product and research company focused on building technologies that bridge the gap between scientific knowledge and real-world engineering.",
    "Our work brings together robotics, embedded systems, electronics, semiconductor engineering, scientific computing, quantum technologies, artificial intelligence and intelligent automation.",
    "We believe that engineering innovation begins with understanding, experimentation and validation. Our approach connects digital platforms with future physical engineering systems, enabling students, researchers and industries to explore ideas before committing to physical implementation."],
  vision: "To establish an indigenous engineering and scientific technology ecosystem that supports research, innovation, experimentation, industrial validation and the development of advanced physical technologies.",
  mission: ["Develop accessible and scientifically grounded engineering platforms.", "Build indigenous research and computational technologies.", "Bridge virtual simulation and physical engineering.", "Enable academic, industrial and government research collaborations.", "Develop sustainable, commercially viable technology products from India for global markets."],
  philosophy: ["Learn", "Design", "Simulate", "Experiment", "Validate", "Build"]
};
const INDUSTRIES = ["Higher education and academic research", "Electronics and embedded systems", "Robotics and industrial automation", "Semiconductor engineering", "Aerospace and avionics research", "Automotive and electric mobility", "Scientific computing and quantum technologies", "Digital productivity and business automation"];
/* which centres serve each industry */
const SERVES = [["kls", "quanta", "spandrya", "campus"], ["kls", "techbench"], ["kls", "robotics", "techbench"], ["kls", "techbench"], ["kls", "techbench"], ["kls", "techbench"], ["qbitro", "quanta", "security"], ["qringet", "getfilepilot"]];
const VISION = {
  title: "Building an Indigenous Deep-Tech Ecosystem",
  text: "Our Vision 2030 represents the long-term direction of KEP Labs as a product-driven engineering and research technology company.",
  close: "Our vision is not simply to develop individual products. It is to create an interconnected ecosystem that enables the progression from scientific understanding to engineering innovation and physical technology development.",
  years: [
    ["2027", "Master Engineering", "Strengthen engineering and scientific platforms, validate core products, expand institutional collaborations and initiate industrial hardware development.", ["Engineering product maturity", "Scientific validation", "Commercial deployments", "Industrial proof-of-concept development"]],
    ["2028", "Connected Technology Ecosystem", "Integrate engineering platforms, develop advanced scientific research workflows and establish initial industrial validation capabilities.", ["Unified engineering infrastructure", "Advanced research environments", "FPGA development", "Industrial testing platforms"], "Integrate technologies"],
    ["2029", "Advanced Research and Hardware Development", "Advance semiconductor engineering, quantum robotics research, hardware validation technologies and physical engineering prototypes.", ["Hardware validation systems", "Advanced robotics experiments", "Semiconductor characterisation", "Research-driven industrial pilots"], "Move towards physical technologies"],
    ["2030", "International Technology Ecosystem", "Establish a globally relevant portfolio of indigenous scientific computing platforms, engineering software, research technologies and validated hardware solutions.", ["Indigenous scientific computing", "Engineering software", "Research-led hardware", "International technology collaborations"], "Establish an international deep-tech ecosystem"]
  ]
};
const PAGES = {
  rnd: { title: "From Research Ideas to Engineering Technologies", lead: "At KEP Labs, research is intended to form the foundation of future product innovation. Our approach combines scientific literature, mathematical modelling, computational experimentation, engineering design, comparative benchmarking and physical validation.",
    steps: ["Scientific literature", "Mathematical modelling", "Computational experimentation", "Engineering design", "Comparative benchmarking", "Physical validation"],
    listTitle: "Research focus areas", list: ["Robotics and intelligent systems", "Embedded and electronic systems", "Semiconductor engineering", "Quantum computing and scientific algorithms", "Quantum-assisted robotics", "Post-quantum cryptography", "Digital twins and engineering simulation", "Industrial testing and validation", "Engineering-focused artificial intelligence"],
    towers: ["robotics", "security", "hardware", "techbench", "qbitro"], cta: "Collaborate on Research", type: "Research Collaboration",
    note: "Our objective is to produce reproducible results, technically validated prototypes, research publications and commercially relevant intellectual property through structured development and collaboration." },
  academics: { title: "Connecting Academia, Research and Industry", lead: "KEP Campus is our institutional partnership initiative, connecting educational institutions with virtual engineering platforms, scientific laboratories, practical training and research-oriented technology development.",
    listTitle: "Partnership opportunities", list: ["Virtual engineering laboratories", "Quantum and physics laboratories", "Centres of Excellence", "Faculty development programmes", "Hands-on engineering workshops", "Project-based learning", "Research collaborations", "Student innovation programmes"],
    towers: ["campus", "kls", "quanta", "spandrya"], cta: "Become an Institutional Partner", type: "Institutional Partnership",
    note: "Our goal is to empower institutions to develop stronger engineering, scientific and research capabilities." }
};
const LEADERS = [
  ["Mahesh Kalluri", "Co-Founder and CFO", "Financial strategy, business planning and sustainable growth."],
  ["Krishna", "Senior Software Developer", "Scalable software and the technical foundations of the engineering products."],
  ["Anusha", "Embedded Systems Engineer", "Embedded and hardware-integrated solutions for robotics and IoT."],
  ["Srinivas", "Software Developer, PhysicsVerse", "Interactive physics simulations and digital learning."]
];
const ENQUIRIES = ["Request a Demonstration", "Discuss a Partnership", "Collaborate on Research", "Institutional Partnership", "Industrial Pilot", "General Enquiry"];

/* The same ten sections inside every building */
const ZONES = [["intro", "Introduction"], ["problem", "Problem"], ["caps", "Capabilities"], ["arch", "Architecture"], ["demo", "Demonstration"], ["industries", "Industries"], ["status", "Status"], ["apps", "Use cases"], ["roadmap", "Roadmap"], ["desk", "Enquiry"]];

/* In the order of the journey: KEP HQ, districts 01 to 06, KEP Campus, Vision 2030 */
const TOWERS = [
  { id: "hq", name: "KEP HQ", nav: "KEP HQ", district: "corporate", category: "Corporate Headquarters", line: "Company, vision and technology ecosystem",
    heading: "Engineering Tomorrow’s Technologies.", about: COMPANY.about.slice(0, 2), company: true, url: "keplabs.in",
    problem: "Scientific knowledge and real-world engineering often stay apart. Ideas reach physical hardware before they have been understood, simulated and tested.",
    solution: COMPANY.about[2],
    capsTitle: "What we work on", caps: [["Robotics and embedded systems", "Simulated and programmed in KLS Studio.", "live"], ["Electronics and semiconductor engineering", "Circuits, PCB design and the emerging KLS Silicon Lab.", "emerging"], ["Scientific computing and quantum technologies", "Qbitro Studio and the Quantum Learning Lab.", "live"], ["Artificial intelligence and intelligent automation", "Engineering-focused research and digital automation products.", "research"]],
    archTitle: "Our engineering philosophy", arch: [["Learn", "Understand the science."], ["Design", "Turn the idea into a system."], ["Simulate", "Run it virtually."], ["Experiment", "Change the conditions and measure."], ["Validate", "Compare with what was expected."], ["Build", "Move to the physical technology."]],
    demoTitle: "Technology ecosystem", demos: [], ecosystem: true, industries: INDUSTRIES,
    status: ["Product and research company, operating from Hyderabad and Ongole.", "Software platforms are available today. Hardware and quantum robotics divisions are proposed."],
    apps: [["Academic institutions", "Virtual laboratories, training and Centres of Excellence."], ["Researchers", "Joint work in simulation, robotics and quantum technologies."], ["Government organisations", "Security research and validation capability."], ["Technology companies and industry", "Engineering software, automation and industrial pilots."]],
    roadmap: ["2027: Master Engineering", "2028: Connected Technology Ecosystem", "2029: Advanced Research and Hardware Development", "2030: International Technology Ecosystem"],
    desk: { cta: "Discuss a Partnership", type: "Discuss a Partnership", points: ["Corporate meetings and presentations", "Academic, research and government collaboration", "Strategic partnerships"] } },

  { id: "kls", name: "KLS Studio", nav: "KLS Studio", product: 1, district: "engineering", category: "Virtual Engineering & Robotics Platform", line: "Eight floors of virtual laboratories",
    heading: "Build. Simulate. Learn. Innovate.", url: "kls.keshavaeliteprojects.co.in", img: "kls.jpg", page: "kls-page.jpg",
    about: ["KLS Studio is a browser-based virtual engineering platform designed to help students, engineers and researchers develop, simulate and evaluate engineering systems before transitioning to physical prototypes."],
    problem: "Physical laboratories are limited by equipment, time and cost, and electronics, code, robotics and PCB work usually sit in separate tools.",
    solution: "An integrated engineering environment where electronics, embedded systems, IoT, robotics, PCB development and system modelling can work together.",
    capsTitle: "Engineering laboratories",
    floors: [["G", "Engineering Innovation Centre", "", "Start here: what KLS Studio is and how the laboratories connect.", ""], ["1", "Electronics & Embedded Systems", "live", "Circuit simulation and microcontroller programming.", "led"], ["2", "IoT & Connected Systems", "live", "Sensors, rules, alarms and live data.", "iot"], ["3", "Robotics & Industrial Robotics", "live", "Kinematics and control for robot arms.", "arm"], ["4", "PCB Design & Fabrication Workflow", "live", "From schematic to a checked board layout.", "pcb"], ["5", "KLS Silicon: VLSI & FPGA", "emerging", "Digital logic, VLSI, HDL programming, FPGA development, verification and hardware characterisation.", ""], ["6", "Control Systems & Digital Twins", "plan", "System response, controllers and virtual copies of real equipment.", "pid"], ["7", "Future Aerospace, Avionics & Automotive Systems", "plan", "Aerospace and avionics simulation, automotive and electric vehicle engineering.", ""]],
    caps: [["Electronics and circuit simulation", "Components, circuits and measurements.", "live"], ["Embedded systems and microcontroller programming", "GPIO, logic and code.", "live"], ["Internet of Things and connected systems", "Sensors, connectivity and monitoring.", "live"], ["Industrial and mobile robotics", "Kinematics, control and operations.", "live"], ["PCB design and development", "Schematic to layout.", "live"], ["Control systems engineering", "PID and system response.", "model"], ["Industrial automation and digital twins", "Virtual representation of engineering systems.", "plan"]],
    arch: [["Browser workspace", "Nothing to install for students or faculty."], ["Engineering laboratories", "Electronics, embedded, IoT, robotics and PCB."], ["Simulation engine", "Runs circuits, code and robot motion together."], ["Results and review", "Measurements, debugging and lab records."], ["Path to prototype", "Designs that are ready for a physical build."]],
    demos: ["arm", "led", "controller", "iot", "pcb", "pid"],
    industries: ["Engineering institutions", "Faculty", "Students", "Electronics manufacturers", "Robotics developers", "Engineering research organisations"],
    status: ["Live product. KLS Silicon is an emerging initiative.", "The laboratories on floors G to 4 are on the product site. Floors 5 to 7 are emerging or future extensions."],
    apps: [["Virtual laboratory for a department", "Students repeat an experiment as often as they need."], ["Faculty preparation", "Prepare, demonstrate and assess a lab in the browser."], ["Robotics training", "Practise arm movement before touching a real machine."], ["Early engineering checks", "Test a circuit or control idea before hardware."]],
    roadmap: ["KLS Silicon Lab", "Aerospace and avionics simulation", "Automotive and electric vehicle engineering", "Advanced autonomous systems", "Industrial process simulation"],
    desk: { cta: "Request an Engineering Demo", type: "Request a Demonstration", points: ["Institutional demonstrations and licensing", "Virtual laboratory set-up", "Faculty workshops"] } },

  { id: "qbitro", name: "Qbitro Studio", nav: "Qbitro", product: 1, district: "quantum", category: "Quantum Scientific Computing and Research", line: "Quantum experimentation platform",
    heading: "Building the Future of Scientific Computing.", url: "qbitro.keplabs.in", img: "qbitro.jpg", page: "qbitro-page.jpg",
    about: ["Qbitro Studio is an indigenous scientific computing and quantum experimentation platform for modelling, simulation, computational benchmarking and reproducible decision support across research, government and industry.", "Qbitro aims to enable researchers, scientists, educators and engineers to explore quantum systems through structured scientific experimentation."],
    problem: "Quantum systems are hard to study: hardware access is rare and results are difficult to reproduce.", solution: "Structured virtual experiments with stated models, repeatable settings and recorded results.",
    capsTitle: "Technology areas", caps: [["Quantum circuits and programming", "Place gates and run small circuits.", "live"], ["Interactive quantum experiments", "Guided experiments with changeable inputs.", "live"], ["Virtual quantum systems", "Simulated systems, not physical processors.", "live"], ["Quantum state visualisation", "State vectors, Bloch sphere and probabilities.", "live"], ["Computational benchmarking", "Compare methods on the same problem.", "research"], ["Research workflows", "Reproducible experiment records.", "research"], ["Hybrid quantum-classical algorithms", "Quantum routines inside classical solvers.", "research"]],
    arch: [["Circuit and experiment builder", "Gates, parameters and shots."], ["State simulator", "Exact quantum states on a classical computer."], ["Measurement", "Sampled outcomes and probabilities."], ["Analysis", "Visualisation and benchmarking."], ["Research record", "Settings and results that can be repeated."]],
    demoTitle: "Design a quantum circuit", demos: ["gates", "bell", "noise"],
    industries: ["Research", "Government", "Industry", "Education"],
    status: ["Live product, with research workflows in development.", "Every result comes from classical simulation, not from a physical quantum processor."],
    apps: [["Quantum research", "Model an experiment before seeking hardware time."], ["Teaching", "Structured experiments for a class."], ["Decision support", "Compare computational approaches with evidence."]],
    roadmap: ["Computational benchmarking", "Hybrid quantum-classical algorithms", "Reproducible research workflows"],
    desk: { cta: "Request a Research Collaboration", type: "Collaborate on Research", points: ["Research collaboration", "Product demonstration", "Institutional use"] } },

  { id: "quanta", name: "Quantum Learning Lab", nav: "Learning Lab", product: 1, district: "quantum", category: "Quantum Education and Virtual Experiments", line: "Guided quantum learning",
    heading: "Quantum Science, Made Accessible.", url: "quantamlabs.keplabs.in", img: "quanta.jpg", page: "quanta-page.jpg",
    about: ["An educational environment designed to make quantum science accessible through interactive experiments, mathematical models and guided learning."],
    problem: "Superposition, measurement and entanglement are taught as equations that students cannot see.", solution: "Each idea becomes an experiment: change one parameter, look at the state and read the probabilities.",
    caps: [["Interactive experiments", "Qubits, gates and measurement.", "live"], ["Mathematical models", "The equation is shown beside the result.", "live"], ["Guided learning", "Step-by-step lessons.", "live"], ["Virtual experiments", "Runs in a browser.", "live"]],
    arch: [["Lesson", "The idea and its equation."], ["Experiment", "Controls for each parameter."], ["Simulator", "Exact state calculation."], ["Visualisation", "Bloch sphere and probability chart."], ["Review", "Predict, observe and explain."]],
    demos: ["qubit", "teleport", "bell"], industries: ["Universities", "Engineering colleges", "Schools", "Faculty"],
    status: ["Live learning platform.", "Simulated on a classical computer with ideal qubits."],
    apps: [["Undergraduate teaching", "Make abstract ideas visible."], ["Faculty workshops", "Ready-made experiments."], ["Self-study", "Learn at your own pace."]],
    roadmap: ["More guided experiments", "Classroom activities for faculty", "Links to Qbitro Studio research workflows"],
    desk: { cta: "Request a Demonstration", type: "Request a Demonstration", points: ["Classroom demonstration", "Faculty workshop", "Institutional access"] } },

  { id: "security", name: "Quantum Security Centre", nav: "Security", district: "quantum", category: "Post-Quantum Cryptography", line: "Research and development initiative", proposed: true,
    heading: "Future-Ready Security Technologies.",
    about: ["A research and development initiative focused on post-quantum cryptography, cryptographic evaluation and future-ready security technologies."],
    problem: "Large quantum computers could one day break public-key methods that protect today’s data.", solution: "Study and evaluate cryptography that is designed to resist both classical and quantum attacks.",
    caps: [["Post-quantum cryptography", "Key exchange and signatures for the quantum era.", "research"], ["Cryptographic evaluation", "Compare strength, speed and key size.", "research"], ["Future-ready security technologies", "Planning the move to new methods.", "research"]],
    arch: [["Standards and literature", "Published algorithms and parameters."], ["Implementation study", "How a method behaves in practice."], ["Evaluation", "Speed, size and resistance."], ["Migration planning", "Where old methods must be replaced."]],
    demoTitle: "Encrypt one bit against quantum attack", demos: ["lwe"], industries: ["Government organisations", "Research institutions", "Technology companies"],
    status: ["Research and development initiative.", "No security product is offered yet."],
    apps: [["Government security research", "Evaluate methods before adoption."], ["Joint studies", "Publish comparisons with partners."], ["Awareness training", "Explain the change to technical teams."]],
    roadmap: ["Cryptographic evaluation methods", "Reproducible comparisons", "Research publications"],
    desk: { cta: "Request a Research Collaboration", type: "Collaborate on Research", points: ["Security research collaboration", "Government programmes", "Technical workshops"] } },

  { id: "hardware", name: "Quantum Hardware R&D", nav: "Hardware R&D", district: "quantum", category: "Future Quantum Sensing and Control Research", line: "Long-term research initiative", proposed: true,
    heading: "A Long-Term Research Initiative.",
    about: ["Our long-term research direction includes quantum sensing, control electronics and experimental hardware integration through collaboration and scientific validation.", "This centre represents future research. It is not an existing physical quantum computing facility."],
    problem: "Quantum devices need very precise control and measurement electronics, and few groups can build them alone.", solution: "Work with partners, beginning with control electronics and sensing, and validate each step scientifically.",
    caps: [["Quantum sensing", "Measuring very small signals.", "long"], ["Control electronics", "Precise signals for experiments.", "long"], ["Experimental hardware integration", "Through collaboration and validation.", "long"]],
    arch: [["Model", "Simulate the device and its noise."], ["Control", "Design the signals that drive it."], ["Sense", "Read very small responses."], ["Validate", "Compare experiment with model."]],
    demoTitle: "See how noise changes a result", demos: ["noise"], industries: ["Research institutions", "Government organisations", "Electronics companies"],
    status: ["Long-term research initiative. No physical facility exists today.", "The model on the roof and in this room is an illustration."],
    apps: [["Joint laboratory work", "With institutions that have experimental facilities."], ["Control electronics", "Shared design and testing."], ["Sensing studies", "Early feasibility work."]],
    roadmap: ["Control electronics studies", "Quantum sensing research", "Experimental integration with partners"],
    desk: { cta: "Request a Research Collaboration", type: "Collaborate on Research", points: ["Joint research proposals", "Access to experimental facilities", "Control electronics"] } },

  { id: "robotics", name: "KEP Quantum Robotics", nav: "Quantum Robotics", district: "robotics", category: "Proposed Advanced Research Division", line: "Where quantum computing meets robotics", proposed: true,
    heading: "Where Quantum Computing Meets Robotics.",
    about: ["KEP Quantum Robotics is a proposed advanced research division investigating the intersection of quantum computing, optimisation, robotics and autonomous intelligent systems.", "Our research direction focuses on developing and evaluating hybrid quantum-classical approaches to robotic engineering problems.", "Our development approach begins with mathematical modelling, algorithm development and computational benchmarking, followed by virtual experimentation and physical research prototypes. The research seeks to establish measurable capabilities through comparison with classical approaches, without assuming quantum advantage."],
    problem: "Planning the best movement for one robot is hard. For many robots sharing a space, the number of options grows very quickly.", solution: "Measure hybrid approaches against classical ones on the same robot and the same constraints, without assuming quantum advantage.",
    capsTitle: "Research areas", caps: [["Robotic trajectory optimisation", "Short, smooth and collision-free paths.", "model"], ["Motion planning", "Quantum-assisted motion planning.", "research"], ["Multi-robot systems", "Scheduling robots that share space.", "research"], ["Hybrid optimisation algorithms", "Quantum and classical steps together.", "research"], ["Quantum machine learning applications", "Learning methods for robots.", "research"], ["Autonomous system optimisation", "Decisions under constraints.", "research"], ["Virtual and physical experimental validation", "Simulation first, then real robots.", "long"]],
    arch: [["Mathematical modelling", "Describe the robot and its limits."], ["Algorithm development", "Classical and hybrid methods."], ["Computational benchmarking", "Same problem, same measure."], ["Virtual experimentation", "Virtual Quantum Robotics Laboratory."], ["Physical prototypes", "Future physical robot validation."]],
    demoTitle: "Compare trajectory optimisation methods", demos: ["trajectory", "arm"], industries: ["Robotics", "Industrial automation", "Autonomous systems", "Research institutions"],
    status: ["Proposed research division.", "The demonstration runs on a classical computer. Its third method is quantum-inspired."],
    apps: [["Multi-robot scheduling", "Share tasks between mobile robots."], ["Robot arm movement", "Shorten a cycle between stations."], ["Algorithm benchmarking", "Classical versus quantum approaches."]],
    roadmap: ["Virtual Quantum Robotics Laboratory", "Algorithm benchmarks", "Future physical robot validation"],
    desk: { cta: "Collaborate With Our Research Team", type: "Collaborate on Research", points: ["Joint benchmarking", "Shared robot models", "Student and faculty research"] } },

  { id: "spandrya", name: "Spandrya", nav: "Spandrya", product: 1, district: "science", category: "PhysicsVerse", line: "A virtual science museum",
    heading: "Don’t Learn Physics. Experience It.", url: "spandrya.keplabs.in",
    about: ["Spandrya is an interactive scientific learning platform designed to transform theoretical physics into a visual, mathematical and experimental experience.", "Learners can explore scientific phenomena, modify experimental parameters, observe system behaviour and understand the relationship between physical laws and real-world applications."],
    problem: "Physics is often learned as formulas, without seeing how a system behaves.", solution: "An accessible digital scientific experimentation environment for schools, colleges, universities and future researchers.",
    capsTitle: "Experiment rooms", caps: [["Mechanics and motion", "Projectiles and pendulums.", "model"], ["Electricity and magnetism", "Circuits today, fields to follow.", "model"], ["Optics and photonics", "Refraction and reflection.", "model"], ["Thermodynamics", "Heat conduction.", "model"], ["Waves and sound", "Interference.", "model"], ["Modern physics", "Atomic and quantum ideas.", "plan"], ["Fluid mechanics", "Flow and pressure.", "plan"], ["Engineering physics", "Physics inside engineering systems.", "plan"]],
    arch: [["Experiment", "Choose a room and a phenomenon."], ["Parameters", "Change mass, angle, voltage or wavelength."], ["Physics model", "Equations solved as you watch."], ["Graphs and measurements", "Results you can read."], ["Real-world link", "Where the law is used."]],
    demoTitle: "Change a parameter, see the physics", demos: ["projectile", "pendulum", "ohm", "refraction", "waves", "heat"], industries: ["Schools", "Colleges", "Universities", "Future researchers"],
    status: ["In development, with working experiments here.", "Rooms marked Working model run in this portfolio now."],
    apps: [["Classroom demonstration", "Show the effect of one parameter on a projector."], ["Student practice", "Predict, change, observe and explain."], ["Institutional laboratory", "Experiments without equipment limits."]],
    roadmap: ["Modern physics room", "Fluid mechanics room", "Engineering physics room"],
    desk: { cta: "Request an Institutional Demo", type: "Institutional Partnership", points: ["School and college demonstrations", "Classroom pilots", "Teacher orientation"] } },

  { id: "techbench", name: "KEP TechBench", nav: "TechBench", district: "techbench", category: "Engineering Validation & Hardware Technologies", line: "Proposed industrial division", proposed: true,
    heading: "Connecting Digital Engineering With Physical Validation.",
    about: ["KEP TechBench represents our emerging industrial engineering and hardware development initiative.", "The objective is to develop physical testing systems and supporting software that allow engineers to configure experiments, simulate inputs, observe system responses and generate traceable validation results."],
    problem: "Controllers and electronics that are not tested against known signals fail in the field.", solution: "Connect digital engineering with physical validation, supporting reliable electronics, intelligent systems and industrial technologies.",
    capsTitle: "Laboratories", caps: [["Embedded Validation Lab", "Embedded controller testing, including firmware.", "proposed"], ["Sensor Emulation Lab", "Programmable sensor emulation.", "proposed"], ["Battery Validation Lab", "BMS and electronic controller validation.", "proposed"], ["Silicon Characterisation Lab", "FPGA and semiconductor characterisation.", "proposed"], ["Hardware-in-the-Loop Lab", "Virtual and physical engineering testing.", "proposed"], ["Prototype Development Lab", "Hardware integration and production preparation.", "proposed"]],
    arch: [["Test configuration", "Define the experiment and its limits."], ["Signal and sensor emulation", "Programmable inputs."], ["Device under test", "Controller, battery system or chip."], ["Data acquisition and analysis", "Expected against measured."], ["Engineering validation reporting", "Traceable result for every test."]],
    demoTitle: "Expected versus measured response", demos: ["validate", "controller"], industries: ["Electronics", "Automotive and electric mobility", "Industrial automation", "Aerospace research", "Semiconductor engineering"],
    status: ["Proposed hardware and manufacturing division.", "The demonstration uses simulated test data. No physical controller was tested."],
    apps: [["Controller release testing", "Check the response before shipping."], ["Battery controller validation", "Test limits without a real pack."], ["Automated engineering testing", "Repeat the same test and keep the record."]],
    roadmap: ["Industrial proof-of-concept development", "Hardware validation systems", "Research-driven industrial pilots"],
    desk: { cta: "Discuss an Industrial Pilot", type: "Industrial Pilot", points: ["Industrial pilots", "Validation requirements", "Hardware R&D collaboration"] } },

  { id: "qringet", name: "QRinGet", nav: "QRinGet", product: 1, district: "automation", category: "QR-Enabled Printing Workflow Platform", line: "Smart printing",
    heading: "Scan. Upload. Pay. Print.", url: "qringet.keplabs.in", img: "qringet.jpg", page: "qringet-page.jpg",
    about: ["QRinGet is a QR-enabled printing workflow platform designed to simplify document uploading, printing orders, payments and print shop operations.", "Our long-term objective is to support smarter printing infrastructure across commercial printing centres, educational institutions and workplaces."],
    problem: "Print counters lose time to queues, files sent over chat and manual payments.", solution: "Customers scan, upload and pay from their phone. The shop manages every order in one place.",
    caps: [["Smart printing", "Orders with copies, colour, sides and paper size.", "live"], ["Document upload", "From the customer’s own phone.", "live"], ["Payments", "Paid before printing.", "live"], ["Printer management", "Jobs routed to the right printer.", "live"], ["Commercial print workflow automation", "From order to collection.", "live"]],
    arch: [["Scan", "Shop QR code."], ["Upload", "Document and print settings."], ["Pay", "Order confirmed."], ["Print", "Sent to the shop’s printer."], ["Collect", "Order status updated."]],
    demoTitle: "Place a print order", demos: ["print"], industries: ["Commercial printing centres", "Educational institutions", "Workplaces"],
    status: ["Live product.", "The order in this portfolio is a demonstration. No payment is taken."],
    apps: [["Print shops", "Shorter queues and fewer lost files."], ["Campus printing", "Students order from anywhere on campus."], ["Office printing", "One process for every department."]],
    roadmap: ["Smarter printing infrastructure for commercial centres", "Educational institutions", "Workplaces"],
    desk: { cta: "Request a Product Demo", type: "Request a Demonstration", register: "qringet.keplabs.in/shop/register/", points: ["Product demonstration", "Print shop onboarding", "Campus and workplace deployment"] } },

  { id: "getfilepilot", name: "GetFilePilot", nav: "GetFilePilot", product: 1, district: "automation", category: "Digital Productivity Pilot", line: "Document and file utilities",
    heading: "Document Processing and Digital Productivity.", url: "getfilepilot.keshavaeliteprojects.co.in",
    about: ["GetFilePilot is a digital productivity pilot focused on document processing, file conversion, image processing and related workflow utilities.", "Its future direction will be guided by customer requirements, pilot results and validated commercial opportunities."],
    problem: "Everyday file work is spread across many small tools.", solution: "One place for common document, conversion and image tasks.",
    caps: [["Image processing", "Resize and compress. Try it here.", "model"], ["Document processing", "Common document tasks.", "ask"], ["File conversion", "Between common formats.", "ask"], ["Workflow utilities", "Repeated office tasks.", "ask"]],
    arch: [["Choose a file", "From your device."], ["Pick a task", "Document, conversion or image."], ["Process", "The pilot tool runs the task."], ["Download", "Save the finished file."]],
    demoTitle: "Process an image", demos: ["image"], industries: ["Education", "Offices", "Print services"],
    status: ["Pilot. Features are labelled by verified readiness.", "The image tool here runs on your own device. Ask us about the other features."],
    apps: [["Students", "Prepare files in the right size and format."], ["Offices", "Reduce repeated document work."], ["Before printing", "Get a file ready for QRinGet."]],
    roadmap: ["Customer requirements", "Pilot results", "Validated commercial opportunities"],
    desk: { cta: "Request a Product Demo", type: "Request a Demonstration", points: ["Pilot participation", "Document workflow requirements"] } },

  { id: "campus", name: "KEP Campus", nav: "KEP Campus", district: "academic", category: "Institutional Partnership Initiative", line: "Connecting academia, research and industry",
    heading: "Connecting Academia, Research and Industry.",
    about: [PAGES.academics.lead],
    problem: "Students need practical engineering and research experience that is hard to provide with limited laboratories.", solution: PAGES.academics.note,
    capsTitle: "Partnership opportunities", caps: [["Virtual engineering laboratories", "With KLS Studio.", "offer"], ["Quantum and physics laboratories", "With the Quantum Learning Lab and Spandrya.", "offer"], ["Centres of Excellence", "Planned with the institution.", "offer"], ["Faculty development programmes", "Training for teaching staff.", "offer"], ["Hands-on engineering workshops", "Students build a working project.", "offer"], ["Project-based learning", "Learning through real problems.", "offer"], ["Research collaborations", "Shared questions and methods.", "offer"], ["Student innovation programmes", "From idea to prototype.", "offer"]],
    archTitle: "How a partnership works", arch: [["Understand", "Departments, students and goals."], ["Choose", "Laboratories, training or research."], ["Pilot", "Begin with one department."], ["Review", "Measure what changed."], ["Extend", "Centre of Excellence or wider licence."]],
    demoTitle: "Try a laboratory exercise", demos: ["led", "pendulum", "qubit"], industries: ["Universities", "Engineering colleges", "Schools", "Faculty and students"],
    status: ["Open to institutional partners.", "Each programme is agreed with the institution."],
    apps: [["Virtual laboratory for a college", "Alongside physical laboratories."], ["Faculty development week", "Hands-on sessions for staff."], ["Student innovation programme", "Mentored projects."]],
    roadmap: ["Expand institutional collaborations", "Centres of Excellence", "Joint research programmes"],
    desk: { cta: "Become an Institutional Partner", type: "Institutional Partnership", points: ["Academic partnerships", "Virtual laboratories and CoEs", "Training and institutional licensing"] } },

  { id: "vision", name: "Vision 2030", nav: "Vision 2030", district: "future", category: "Future Technology Exhibition Centre", line: "The road to 2030", vision: true,
    heading: "Building an Indigenous Deep-Tech Ecosystem.", about: [VISION.text, VISION.close],
    problem: "Separate products cannot take an idea all the way from science to a physical technology.", solution: "An interconnected ecosystem that links scientific understanding, engineering and hardware.",
    capsTitle: "What we plan to connect", caps: [["Indigenous scientific computing platforms", "Qbitro and the Quantum Learning Lab.", "plan"], ["Engineering software", "KLS Studio and its future laboratories.", "plan"], ["Research technologies", "Quantum robotics and security research.", "plan"], ["Validated hardware solutions", "KEP TechBench and semiconductor engineering.", "plan"]],
    arch: [["Scientific understanding", "Learn and experiment."], ["Engineering innovation", "Design and simulate."], ["Validation", "Test against evidence."], ["Physical technology", "Build and deploy."]],
    demoTitle: "The road to 2030", demos: [], industries: INDUSTRIES,
    status: ["Long-term direction. These are goals, not completed work.", "Each year builds on the one before it."],
    apps: [["Investors", "See the direction and the order of work."], ["Government organisations", "Indigenous research and validation capability."], ["International partners", "Technology collaborations."]],
    roadmap: VISION.years.map(y => y[0] + ": " + y[1]),
    desk: { cta: "Discuss a Partnership", type: "Discuss a Partnership", points: ["Strategic partnerships", "Investor conversations", "Government and international collaboration"] } }
];
/* What travels between one stop and the next: [button, caption while moving] */
const TRIPS = [
  ["Next: KLS Studio", "A mobile robot with a robotic arm drives to KLS Studio"],
  ["Next: Qbitro Studio", "A wave of quantum information travels to Qbitro Studio"],
  ["Next: Quantum Learning Lab", "An atom model travels to the Quantum Learning Lab"],
  ["Next: Quantum Security", "An encrypted wave carries a key to the Quantum Security Centre"],
  ["Next: Quantum Hardware R&D", "A sensing satellite scans its way to Quantum Hardware R&D"],
  ["Next: Quantum Robotics", "Three robots plan their route together to KEP Quantum Robotics"],
  ["Next: Spandrya", "Action and reaction: throwing balls back pushes the cart forward to Spandrya"],
  ["Next: KEP TechBench", "A drone carries a test sample to KEP TechBench"],
  ["Next: QRinGet", "A robot carries the QR code to QRinGet"],
  ["Next: GetFilePilot", "A paper plane flies to GetFilePilot"],
  ["Next: KEP Campus", "An open book flies to KEP Campus"],
  ["Next: Vision 2030", "A rocket lifts off for Vision 2030"]
];
const PRODUCTS = TOWERS.filter(t => t.product), byId = id => TOWERS.find(t => t.id === id);

/* Guided routes: [tower, section, name on the route, presenter note] */
const TOURS = {
  "Engineering colleges": [["hq", "intro", "KEP HQ", "Who KEP Labs is, in one minute."], ["kls", "demo", "KLS Studio", "Play the robot arm or the LED circuit."], ["kls", "caps", "KLS Silicon", "Floor 5. Say clearly that it is an emerging initiative."], ["qbitro", "demo", "Qbitro", "Build a small circuit. It is a classical simulation."], ["campus", "desk", "KEP Campus", "Agree which department would begin."]],
  "Schools": [["hq", "intro", "KEP HQ", "Keep it short."], ["spandrya", "demo", "Spandrya", "Let a teacher change one parameter and predict the result."], ["campus", "desk", "KEP Campus", "Offer a classroom pilot."]],
  "Industrial companies": [["hq", "intro", "KEP HQ", "Focus on engineering and validation."], ["kls", "demo", "KLS Studio", "Use the robot arm, then the controller."], ["techbench", "demo", "TechBench", "Add a fault and read the report. The data is simulated."], ["hardware", "intro", "Hardware R&D", "A long-term direction, not a present facility."], ["techbench", "desk", "Industrial pilot", "Write the requirement in the client’s own words."]],
  "Quantum researchers": [["qbitro", "demo", "Qbitro", "Start with the circuit, then the Bell state."], ["quanta", "demo", "Quantum Technology", "Single qubit and teleportation."], ["security", "caps", "Quantum Technology: security", "Post-quantum cryptography research."], ["robotics", "demo", "Quantum Robotics", "Compare the methods. Do not claim a quantum advantage."], ["robotics", "desk", "Collaboration", "Propose a joint benchmark."]],
  "Government organisations": [["hq", "intro", "KEP HQ", "An Indian deep-tech company."], ["security", "caps", "Security R&D", "Research initiative, by stage."], ["techbench", "demo", "TechBench", "Traceable validation, shown with simulated data."], ["vision", "demo", "Vision 2030", "The road to 2030."], ["vision", "desk", "Collaboration", "Agree the next step."]],
  "Investors": [["hq", "intro", "Company overview", "What KEP Labs is building."], ["hq", "demo", "Commercial products", "KLS Studio, Qbitro, Spandrya, QRinGet and GetFilePilot."], ["robotics", "intro", "R&D divisions: Quantum Robotics", "Clearly marked as proposed."], ["techbench", "intro", "R&D divisions: TechBench", "Hardware direction."], ["vision", "demo", "Vision 2030", "Roadmap by year."], ["vision", "desk", "Next step", "Arrange the follow-up meeting."]]
};
