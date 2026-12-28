/**
 * Exam Pulse 2027 — Verified Exam Dates, Syllabi & COMEDK Priority Data
 * COMEDK UGET chapter weights, guaranteed slots, repeating topics, and trends
 * are transcribed directly from the user's 10 analysis slides (2023–2026 papers).
 * Secondary exams (AEEE, VITEEE, MET, WBJEE) reflect official 2027 cycle details.
 */

window.EXAM_DATA = {
  version: "2027.1",
  exams: [
    {
      id: "comedk",
      name: "COMEDK UGET 2027",
      shortName: "COMEDK",
      subtitle: "Primary Target",
      isPrimary: true,
      date: "2027-05-08",
      dateNote: "Official (May 8, 2027)",
      isConfirmed: true,
      mode: "CBT · 3 hrs",
      totalQuestions: 180,
      totalMarks: 180,
      marking: "+1 / 0 (No negative marking)",
      sections: [
        { subject: "Physics", questions: 60, marks: 60 },
        { subject: "Chemistry", questions: 60, marks: 60 },
        { subject: "Mathematics", questions: 60, marks: 60 }
      ],
      strategyNote: "Do-or-die chapters cover ≈ 128 of 180 questions (71%). Zero negative marking — attempt every question with speed.",
      officialUrl: "https://www.comedk.org/"
    },
    {
      id: "aeee",
      name: "AEEE 2027",
      shortName: "AEEE",
      subtitle: "Amrita B.Tech",
      isPrimary: false,
      date: "2027-04-15",
      dateEnd: "2027-05-07",
      dateNote: "Official window: Apr 15 – May 7, 2027",
      isConfirmed: true,
      mode: "CBT · 2.5 hrs",
      totalQuestions: 100,
      totalMarks: 300,
      marking: "+3 / −1",
      sections: [
        { subject: "Mathematics", questions: 40, marks: 120 },
        { subject: "Physics", questions: 25, marks: 75 },
        { subject: "Chemistry", questions: 20, marks: 60 },
        { subject: "Aptitude", questions: 10, marks: 30 },
        { subject: "English", questions: 5, marks: 15 }
      ],
      strategyNote: "Maths alone carries 40% of marks (120/300). Added Quantitative Aptitude (10 Qs) & English (5 Qs) are quick high-ROI additions.",
      officialUrl: "https://aeee.amrita.edu/"
    },
    {
      id: "met",
      name: "MET 2027",
      shortName: "MET",
      subtitle: "Manipal (Phase 1)",
      isPrimary: false,
      date: "2027-04-18",
      dateNote: "Expected mid-April 2027 (Phase 2 in May)",
      isConfirmed: false,
      mode: "CBT · 2 hrs",
      totalQuestions: 60,
      totalMarks: 240,
      marking: "+4 / −1 MCQ (0 on NAT)",
      sections: [
        { subject: "Mathematics", questions: 20, marks: 80 },
        { subject: "Physics", questions: 15, marks: 60 },
        { subject: "Chemistry", questions: 15, marks: 60 },
        { subject: "English", questions: 10, marks: 40 }
      ],
      strategyNote: "45 MCQs + 15 NAT questions. English is 10 pure MCQs (40 marks = 16.7%). NAT items carry zero negative marking.",
      officialUrl: "https://www.manipal.edu/admissions/entrance-exams"
    },
    {
      id: "viteee",
      name: "VITEEE 2027",
      shortName: "VITEEE",
      subtitle: "VIT Vellore",
      isPrimary: false,
      date: "2027-04-27",
      dateEnd: "2027-05-02",
      dateNote: "Window: Apr 27 – May 2, 2027",
      isConfirmed: true,
      mode: "CBT · 2 hrs (Sectional)",
      totalQuestions: 100,
      totalMarks: 400,
      marking: "+4 / −1 (Revised pattern)",
      sections: [
        { subject: "Mathematics", questions: 40, marks: 160 },
        { subject: "Physics", questions: 25, marks: 100 },
        { subject: "Chemistry", questions: 25, marks: 100 },
        { subject: "English", questions: 5, marks: 20 },
        { subject: "Aptitude", questions: 5, marks: 20 }
      ],
      strategyNote: "Revised pattern adds −1 negative marking and strict sectional timing (50m Maths, 30m Phy, 30m Chem, 10m Eng & Apt). Aptitude focuses on Data Interpretation & Sufficiency.",
      officialUrl: "https://viteee.vit.ac.in/"
    },
    {
      id: "wbjee",
      name: "WBJEE 2027",
      shortName: "WBJEE",
      subtitle: "Jadavpur / WB",
      isPrimary: false,
      date: "2027-05-23",
      dateNote: "Expected late April / May 2027 (Sunday)",
      isConfirmed: false,
      mode: "OMR Offline · 4 hrs (2 papers)",
      totalQuestions: 155,
      totalMarks: 200,
      marking: "Cat I (+1/−0.25), Cat II (+2/−0.5), Cat III (+2/0 MSQ)",
      sections: [
        { subject: "Mathematics", questions: 75, marks: 100 },
        { subject: "Physics", questions: 40, marks: 50 },
        { subject: "Chemistry", questions: 40, marks: 50 }
      ],
      strategyNote: "Mathematics is 50% of total marks (Paper 1). Unlike COMEDK, WBJEE still retains p-Block Elements, Solid State & classic deleted chapters.",
      officialUrl: "https://wbjeeb.nic.in/wbjee/"
    }
  ],

  /**
   * Unified Chapter Catalog
   * - subject: "Physics" | "Chemistry" | "Mathematics" | "English" | "Aptitude"
   * - tier: "do-or-die" | "tier-2" | "formula" | "low" | "skip" | "extra"
   * - comedkQ: display string from user's slides
   * - avgQ: numeric average questions per COMEDK paper (drives the Smart Weightage Engine)
   * - guaranteed: boolean (from Slide 1 "The Guaranteed Slots")
   * - guaranteedLabel: exact slot text from Slide 1
   * - trend: "rising" | "collapsed" | "vanished" | null
   * - exams: array of exam ids where this chapter is relevant
   * - secondaryNotes: exam-specific relevance tags (e.g., WBJEE keeps p-Block!)
   */
  chapters: [
    // ======================== PHYSICS — DO OR DIE (9 groups, ~39/60) ========================
    {
      id: "phy-electrostatics",
      subject: "Physics",
      name: "Electrostatics + Capacitance",
      tier: "do-or-die",
      comedkQ: "6 – 7",
      avgQ: 6.5,
      guaranteed: true,
      guaranteedLabel: "7 in all 2025–26 shifts",
      repeats: "Superposition, Gauss flux, dipole, capacitors",
      estHours: 6,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "High weightage" }
    },
    {
      id: "phy-current-elec",
      subject: "Physics",
      name: "Current Electricity",
      tier: "do-or-die",
      comedkQ: "4 – 5",
      avgQ: 4.5,
      guaranteed: false,
      repeats: "Galvanometer shunt, R vs T, cells, power",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Physics chapter" }
    },
    {
      id: "phy-atoms-nuclei",
      subject: "Physics",
      name: "Atoms + Nuclei",
      tier: "do-or-die",
      comedkQ: "4 – 5",
      avgQ: 4.5,
      guaranteed: false,
      repeats: "Bohr orbits, nuclear radius, binding energy",
      warning: "Half-life law not asked since 2023",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-ray-optics",
      subject: "Physics",
      name: "Ray Optics",
      tier: "do-or-die",
      comedkQ: "4",
      avgQ: 4.0,
      guaranteed: false,
      repeats: "Microscope / telescope, lens power, TIR, prism",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "High weightage" }
    },
    {
      id: "phy-heat-block",
      subject: "Physics",
      name: "Heat: KTG + Thermo + Thermal",
      tier: "do-or-die",
      comedkQ: "4 always",
      avgQ: 4.0,
      guaranteed: true,
      guaranteedLabel: "Exactly 4 every shift",
      repeats: "Degrees of freedom, rms speed, process graphs",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Physics chapter" }
    },
    {
      id: "phy-moving-charges",
      subject: "Physics",
      name: "Moving Charges + Magnetism",
      tier: "do-or-die",
      comedkQ: "3 – 4",
      avgQ: 3.5,
      guaranteed: false,
      repeats: "Biot-Savart, qvB radius, parallel wires",
      estHours: 4,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Physics chapter" }
    },
    {
      id: "phy-wave-optics",
      subject: "Physics",
      name: "Wave Optics",
      tier: "do-or-die",
      comedkQ: "3 – 4",
      avgQ: 3.5,
      guaranteed: false,
      repeats: "Single slit every paper, YDSE fringe width",
      warning: "Polarisation not asked since 2023",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-ac",
      subject: "Physics",
      name: "Alternating Current",
      tier: "do-or-die",
      comedkQ: "3",
      avgQ: 3.0,
      guaranteed: false,
      repeats: "Transformer, LCR resonance, average power",
      estHours: 2.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-semiconductors",
      subject: "Physics",
      name: "Semiconductors",
      tier: "do-or-die",
      comedkQ: "3 always",
      avgQ: 3.0,
      guaranteed: true,
      guaranteedLabel: "Exactly 3 every shift",
      repeats: "Band gap vs wavelength, Zener, diode circuits",
      warning: "Logic gates not asked since 2023",
      estHours: 2.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },

    // ======================== PHYSICS — TIER 2 ========================
    {
      id: "phy-kinematics",
      subject: "Physics",
      name: "Kinematics (1D, 2D, Vectors)",
      tier: "tier-2",
      comedkQ: "2 – 4",
      avgQ: 3.0,
      guaranteed: false,
      repeats: "Projectile ratios, graphs, resultant",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-rotation-com",
      subject: "Physics",
      name: "Rotation + Centre of Mass",
      tier: "tier-2",
      comedkQ: "2 – 3",
      avgQ: 2.5,
      guaranteed: false,
      repeats: "Angular momentum, torque, COM",
      estHours: 5.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-dual-nature",
      subject: "Physics",
      name: "Dual Nature of Radiation & Matter",
      tier: "tier-2",
      comedkQ: "2 – 3",
      avgQ: 2.5,
      guaranteed: false,
      repeats: "Stopping potential graph, de Broglie",
      estHours: 2,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-gravitation",
      subject: "Physics",
      name: "Gravitation",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: true,
      guaranteedLabel: "Guaranteed: 2 every shift",
      repeats: "Escape velocity, g vs height, Kepler",
      estHours: 2,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-emi",
      subject: "Physics",
      name: "EMI (Electromagnetic Induction)",
      tier: "tier-2",
      comedkQ: "2 (4 in 2024)",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "Rotating coil emf, mutual inductance",
      estHours: 2.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-magnetism-matter",
      subject: "Physics",
      name: "Magnetism and Matter",
      tier: "tier-2",
      comedkQ: "1 – 2",
      avgQ: 1.5,
      guaranteed: false,
      repeats: "Dia / para / ferro, bar magnet",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },

    // ======================== PHYSICS — FORMULA SHEET ONLY (0–1 Q each) ========================
    {
      id: "phy-units",
      subject: "Physics",
      name: "Units & Measurements",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: dimensional analysis, errors",
      estHours: 1,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-lom",
      subject: "Physics",
      name: "Laws of Motion",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: friction, pulley, impulse",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-wep",
      subject: "Physics",
      name: "Work, Energy, Power",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: work-energy theorem, collisions",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-solids",
      subject: "Physics",
      name: "Solids (Elasticity)",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: Young's modulus, stress-strain",
      estHours: 0.8,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-fluids",
      subject: "Physics",
      name: "Fluids",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: Bernoulli, viscosity, surface tension",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-oscillations",
      subject: "Physics",
      name: "Oscillations (SHM)",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: pendulum, spring period, phase",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "phy-waves",
      subject: "Physics",
      name: "Waves",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: organ pipes, beats, Doppler",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Higher weightage in WBJEE" }
    },
    {
      id: "phy-em-waves",
      subject: "Physics",
      name: "EM Waves",
      tier: "formula",
      comedkQ: "0 – 1",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "One formula sheet: spectrum order, E/B = c",
      estHours: 0.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },

    // ======================== PHYSICS — SKIP ========================
    {
      id: "phy-comm",
      subject: "Physics",
      name: "Communication Systems",
      tier: "skip",
      comedkQ: "Skip",
      avgQ: 0.0,
      guaranteed: false,
      repeats: "Marked 'skip' in COMEDK priority analysis",
      estHours: 0.5,
      exams: ["comedk", "wbjee"],
      secondaryNotes: { wbjee: "Check official brochure before skipping" }
    },

    // ======================== CHEMISTRY — DO OR DIE (10 chapters, ~38/60) ========================
    {
      id: "chem-electrochem",
      subject: "Chemistry",
      name: "Electrochemistry",
      tier: "do-or-die",
      comedkQ: "5",
      avgQ: 5.0,
      guaranteed: true,
      guaranteedLabel: "Guaranteed: 5 every shift",
      repeats: "Nernst, Faraday, Kohlrausch, cell constant",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-kinetics",
      subject: "Chemistry",
      name: "Chemical Kinetics",
      tier: "do-or-die",
      comedkQ: "5",
      avgQ: 5.0,
      guaranteed: true,
      guaranteedLabel: "Guaranteed: 5 every shift",
      repeats: "Arrhenius, half-life (1st / 0 order), rate law",
      estHours: 4,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Chemistry chapter" }
    },
    {
      id: "chem-solutions",
      subject: "Chemistry",
      name: "Solutions",
      tier: "do-or-die",
      comedkQ: "4 – 5",
      avgQ: 4.5,
      guaranteed: true,
      guaranteedLabel: "Guaranteed: 4–5 every shift",
      repeats: "van't Hoff factor, Raoult, azeotropes, Henry",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-aldehydes",
      subject: "Chemistry",
      name: "Aldehydes, Ketones, Acids",
      tier: "do-or-die",
      comedkQ: "4 – 5",
      avgQ: 4.5,
      guaranteed: false,
      repeats: "Aldol, Cannizzaro, Tollens, iodoform, HVZ",
      estHours: 5.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-hydrocarbons",
      subject: "Chemistry",
      name: "Hydrocarbons",
      tier: "do-or-die",
      comedkQ: "3 – 4",
      avgQ: 3.5,
      guaranteed: false,
      repeats: "Ozonolysis, Huckel rule, peroxide effect",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-alcohols",
      subject: "Chemistry",
      name: "Alcohols, Phenols, Ethers",
      tier: "do-or-die",
      comedkQ: "3",
      avgQ: 3.0,
      guaranteed: false,
      repeats: "Phenol acidity, Williamson, Lucas, Kolbe",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-thermo",
      subject: "Chemistry",
      name: "Thermodynamics",
      tier: "do-or-die",
      comedkQ: "3 always",
      avgQ: 3.0,
      guaranteed: true,
      guaranteedLabel: "3 every year",
      repeats: "Hess law, ΔH vs ΔU, bond enthalpy, ΔG sign",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-bonding",
      subject: "Chemistry",
      name: "Chemical Bonding",
      tier: "do-or-die",
      comedkQ: "3",
      avgQ: 3.0,
      guaranteed: false,
      repeats: "MOT bond order, VSEPR, dipole moment",
      estHours: 4,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Chemistry chapter" }
    },
    {
      id: "chem-df-block",
      subject: "Chemistry",
      name: "d- and f-Block Elements",
      tier: "do-or-die",
      comedkQ: "3",
      avgQ: 3.0,
      guaranteed: false,
      repeats: "Spin-only moment, lanthanoids, Cr / Mn",
      estHours: 3,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Chemistry chapter" }
    },
    {
      id: "chem-goc",
      subject: "Chemistry",
      name: "GOC + IUPAC + Isomerism",
      tier: "do-or-die",
      comedkQ: "3",
      avgQ: 3.0,
      guaranteed: false,
      repeats: "Naming, carbocation stability, isomer count",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Chemistry chapter" }
    },

    // ======================== CHEMISTRY — SECOND TIER (Top 5 + Do-or-Die = 50-54/60) ========================
    {
      id: "chem-coordination",
      subject: "Chemistry",
      name: "Coordination Compounds",
      tier: "tier-2",
      comedkQ: "2 – 3",
      avgQ: 2.5,
      guaranteed: false,
      repeats: "CFT / CFSE, VBT, isomerism, AgCl test",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-amines",
      subject: "Chemistry",
      name: "Amines",
      tier: "tier-2",
      comedkQ: "2 – 3",
      avgQ: 2.5,
      guaranteed: false,
      repeats: "Carbylamine, Hinsberg, Hofmann, diazonium",
      estHours: 3,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-biomolecules",
      subject: "Chemistry",
      name: "Biomolecules",
      tier: "tier-2",
      comedkQ: "2 – 3",
      avgQ: 2.5,
      guaranteed: false,
      repeats: "Vitamins, glucose reactions, proteins",
      estHours: 2,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-atom",
      subject: "Chemistry",
      name: "Structure of Atom",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "Bohr ratios, Rydberg, quantum numbers",
      estHours: 2.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-equilibrium",
      subject: "Chemistry",
      name: "Equilibrium",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "Buffer pH, Ksp, Kc / Kp, Le Chatelier",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-haloalkanes",
      subject: "Chemistry",
      name: "Haloalkanes & Haloarenes",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "SN1 / SN2, Saytzeff, name reactions",
      estHours: 3,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },

    // ======================== CHEMISTRY — LOW (0–2 Q, learn inside other chapters) ========================
    {
      id: "chem-periodicity",
      subject: "Chemistry",
      name: "Periodicity (Classification)",
      tier: "low",
      comedkQ: "0 – 2",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "Do inside other chapters — trends, IE, electronegativity",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-basic-concepts",
      subject: "Chemistry",
      name: "Some Basic Concepts (Mole)",
      tier: "low",
      comedkQ: "0 – 2",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "Do inside other chapters — stoichiometry, molarity",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "chem-redox",
      subject: "Chemistry",
      name: "Redox Reactions",
      tier: "low",
      comedkQ: "0 – 2",
      avgQ: 0.7,
      guaranteed: false,
      repeats: "Do inside Electrochemistry — oxidation state, balancing",
      estHours: 1,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },

    // ======================== CHEMISTRY — ZERO SINCE 2024 ========================
    {
      id: "chem-pblock",
      subject: "Chemistry",
      name: "p-Block Elements",
      tier: "skip",
      comedkQ: "0 (since 2024)",
      avgQ: 0.1,
      guaranteed: false,
      repeats: "At most 1 stray question/year in COMEDK",
      warning: "Skip for COMEDK — still HIGH weightage in WBJEE!",
      estHours: 4,
      exams: ["comedk", "wbjee", "aeee"],
      secondaryNotes: { wbjee: "Top 5 Chemistry chapter in WBJEE!" }
    },
    {
      id: "chem-solid-state",
      subject: "Chemistry",
      name: "Solid State",
      tier: "skip",
      comedkQ: "0 (since 2024)",
      avgQ: 0.05,
      guaranteed: false,
      repeats: "At most 1 stray question per year",
      estHours: 2,
      exams: ["comedk", "wbjee"],
      secondaryNotes: { wbjee: "Retained in WBJEE syllabus" }
    },
    {
      id: "chem-surface",
      subject: "Chemistry",
      name: "Surface Chemistry",
      tier: "skip",
      comedkQ: "0 (since 2024)",
      avgQ: 0.05,
      guaranteed: false,
      repeats: "At most 1 stray question per year",
      estHours: 1.5,
      exams: ["comedk", "wbjee"]
    },
    {
      id: "chem-sblock",
      subject: "Chemistry",
      name: "s-Block Elements",
      tier: "skip",
      comedkQ: "0 (since 2024)",
      avgQ: 0.05,
      guaranteed: false,
      repeats: "At most 1 stray question per year",
      estHours: 1.5,
      exams: ["comedk", "wbjee"]
    },
    {
      id: "chem-polymers",
      subject: "Chemistry",
      name: "Polymers",
      tier: "skip",
      comedkQ: "0 (since 2024)",
      avgQ: 0.05,
      guaranteed: false,
      repeats: "At most 1 stray question per year",
      estHours: 1,
      exams: ["comedk", "wbjee"]
    },
    {
      id: "chem-everyday",
      subject: "Chemistry",
      name: "Chemistry in Everyday Life",
      tier: "skip",
      comedkQ: "0 (since 2024)",
      avgQ: 0.05,
      guaranteed: false,
      repeats: "At most 1 stray question per year",
      estHours: 1,
      exams: ["comedk", "wbjee"]
    },
    {
      id: "chem-metallurgy",
      subject: "Chemistry",
      name: "Metallurgy",
      tier: "skip",
      comedkQ: "0 (since 2024)",
      avgQ: 0.05,
      guaranteed: false,
      repeats: "At most 1 stray question per year",
      estHours: 1.5,
      exams: ["comedk", "wbjee"]
    },

    // ======================== MATHS — DO OR DIE (11 chapters; + Vectors = 44-46/60) ========================
    {
      id: "math-continuity-limits",
      subject: "Mathematics",
      name: "Continuity + Limits",
      tier: "do-or-die",
      comedkQ: "5 – 6",
      avgQ: 5.5,
      guaranteed: false,
      repeats: "Continuity constants of piecewise f(x), L'Hôpital, limits",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Maths chapter" }
    },
    {
      id: "math-matrices-det",
      subject: "Mathematics",
      name: "Matrices + Determinants",
      tier: "do-or-die",
      comedkQ: "5",
      avgQ: 5.0,
      guaranteed: true,
      guaranteedLabel: "Guaranteed: 5 every shift",
      repeats: "Adjoint, inverse, rank, system of equations, properties",
      estHours: 4,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Maths chapter", viteee: "Core Unit 1" }
    },
    {
      id: "math-probability",
      subject: "Mathematics",
      name: "Probability",
      tier: "do-or-die",
      comedkQ: "5 always",
      avgQ: 5.0,
      guaranteed: true,
      guaranteedLabel: "Exactly 5 every shift",
      repeats: "Bayes theorem (bags, cards, guessing), conditional prob.",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Maths chapter" }
    },
    {
      id: "math-aod",
      subject: "Mathematics",
      name: "Application of Derivatives",
      tier: "do-or-die",
      comedkQ: "4 – 6",
      avgQ: 5.0,
      guaranteed: false,
      trend: "rising",
      trendLabel: "Rising: 3 (2023) → 5.7 (2025) Q/paper",
      repeats: "Maxima / minima word problems, increasing/decreasing",
      estHours: 4.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-integrals",
      subject: "Mathematics",
      name: "Integrals (Indefinite + Definite)",
      tier: "do-or-die",
      comedkQ: "5",
      avgQ: 5.0,
      guaranteed: false,
      repeats: "Symmetric-limit definite integrals, King's property, parts",
      estHours: 6.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-diff-eq",
      subject: "Mathematics",
      name: "Differential Equations",
      tier: "do-or-die",
      comedkQ: "4 always",
      avgQ: 4.0,
      guaranteed: true,
      guaranteedLabel: "Exactly 4 every shift",
      repeats: "Order & degree (8 of 46 DE Qs), linear DE, separable",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-sets-rel-func",
      subject: "Mathematics",
      name: "Sets, Relations, Functions",
      tier: "do-or-die",
      comedkQ: "3 – 4",
      avgQ: 3.5,
      guaranteed: false,
      repeats: "Number of relations / subsets, domain, range, bijective",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-3d",
      subject: "Mathematics",
      name: "3D Geometry",
      tier: "do-or-die",
      comedkQ: "3 always",
      avgQ: 3.0,
      guaranteed: true,
      guaranteedLabel: "Exactly 3 every shift",
      repeats: "Angle between two lines in 3D, shortest distance, DRs/DCs",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Maths chapter" }
    },
    {
      id: "math-straight-lines",
      subject: "Mathematics",
      name: "Straight Lines",
      tier: "do-or-die",
      comedkQ: "3",
      avgQ: 3.0,
      guaranteed: false,
      repeats: "Distance formula, slope, angle, concurrency, image",
      estHours: 3,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-trig",
      subject: "Mathematics",
      name: "Trigonometric Functions",
      tier: "do-or-die",
      comedkQ: "2 – 3",
      avgQ: 2.5,
      guaranteed: false,
      repeats: "Identities, multiple angles, equations, range",
      estHours: 3,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-itf",
      subject: "Mathematics",
      name: "Inverse Trigonometry",
      tier: "do-or-die",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "Principal values of inverse trig, identities",
      estHours: 2,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },

    // ======================== MATHS — SECOND TIER ========================
    {
      id: "math-vectors",
      subject: "Mathematics",
      name: "Vector Algebra",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "Dot / cross, projection, triple product",
      estHours: 2.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Top 5 Maths chapter" }
    },
    {
      id: "math-pnc",
      subject: "Mathematics",
      name: "Permutations & Combinations",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "Word arrangements, dictionary rank",
      estHours: 3,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "High weightage Algebra" }
    },
    {
      id: "math-seq-series",
      subject: "Mathematics",
      name: "Sequences and Series",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "GP term / sum, AM-GM, infinite GP",
      estHours: 2.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "High weightage Algebra" }
    },
    {
      id: "math-conics",
      subject: "Mathematics",
      name: "Conic Sections (Ellipse & Hyperbola)",
      tier: "tier-2",
      comedkQ: "2",
      avgQ: 2.0,
      guaranteed: false,
      repeats: "Ellipse / hyperbola eccentricity, foci",
      estHours: 3,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-aoi",
      subject: "Mathematics",
      name: "Application of Integrals",
      tier: "tier-2",
      comedkQ: "1 – 2",
      avgQ: 1.5,
      guaranteed: false,
      repeats: "Area: curve and line, parabola, sine",
      estHours: 2,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },

    // ======================== MATHS — SURE SLOTS (1 each) ========================
    {
      id: "math-lpp",
      subject: "Mathematics",
      name: "Linear Programming (LPP)",
      tier: "formula",
      comedkQ: "1",
      avgQ: 1.0,
      guaranteed: false,
      repeats: "Sure slot: corner points, max/min objective value",
      estHours: 1,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-stats",
      subject: "Mathematics",
      name: "Statistics",
      tier: "formula",
      comedkQ: "1",
      avgQ: 1.0,
      guaranteed: false,
      repeats: "Sure slot: variance & standard deviation",
      estHours: 1.2,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-binomial",
      subject: "Mathematics",
      name: "Binomial Theorem",
      tier: "formula",
      comedkQ: "1",
      avgQ: 1.0,
      guaranteed: false,
      trend: "collapsed",
      trendLabel: "Collapsed: 3/paper (2023) → 1 since 2024",
      repeats: "Sure slot: general term, constant term",
      estHours: 1.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"]
    },
    {
      id: "math-complex",
      subject: "Mathematics",
      name: "Complex Numbers & Quadratic",
      tier: "formula",
      comedkQ: "1",
      avgQ: 1.0,
      guaranteed: false,
      repeats: "Sure slot: powers of i, modulus, roots",
      estHours: 2,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "High weightage Algebra" }
    },

    // ======================== MATHS — VANISHED IN COMEDK 2026 ========================
    {
      id: "math-circles-parabola",
      subject: "Mathematics",
      name: "Circles & Parabola",
      tier: "skip",
      comedkQ: "0 (both 2026 shifts)",
      avgQ: 0.1,
      guaranteed: false,
      trend: "vanished",
      trendLabel: "Vanished: 0 Qs in both 2026 shifts",
      repeats: "Skipped in 2026 COMEDK shifts — keep low priority",
      warning: "Low ROI for COMEDK; still useful for WBJEE / MET / AEEE",
      estHours: 3.5,
      exams: ["comedk", "aeee", "met", "viteee", "wbjee"],
      secondaryNotes: { wbjee: "Relevant for WBJEE" }
    },

    // ======================== ENGLISH & APTITUDE (AEEE / MET / VITEEE) ========================
    {
      id: "eng-grammar",
      subject: "English",
      name: "Grammar: Tenses, SVA & Prepositions",
      tier: "extra",
      comedkQ: "Not in COMEDK",
      avgQ: 0,
      guaranteed: false,
      repeats: "MET (10Q / 40 marks), AEEE (5Q), VITEEE (5Q)",
      estHours: 1.5,
      exams: ["aeee", "met", "viteee"]
    },
    {
      id: "eng-comprehension",
      subject: "English",
      name: "Reading Comprehension & Vocab",
      tier: "extra",
      comedkQ: "Not in COMEDK",
      avgQ: 0,
      guaranteed: false,
      repeats: "Synonyms, antonyms, idioms, short passages",
      estHours: 1.5,
      exams: ["aeee", "met", "viteee"]
    },
    {
      id: "apt-data-interp",
      subject: "Aptitude",
      name: "Data Interpretation & Sufficiency",
      tier: "extra",
      comedkQ: "Not in COMEDK",
      avgQ: 0,
      guaranteed: false,
      repeats: "VITEEE 2027 official: tables, bar, pie, line, mixed charts",
      estHours: 2,
      exams: ["viteee", "aeee"]
    },
    {
      id: "apt-quant",
      subject: "Aptitude",
      name: "Quantitative Aptitude & Series",
      tier: "extra",
      comedkQ: "Not in COMEDK",
      avgQ: 0,
      guaranteed: false,
      repeats: "AEEE 2027 (10Q / 30 marks): ratios, %, speed, series, logic",
      estHours: 2.5,
      exams: ["aeee", "viteee"]
    }
  ],

  /**
   * 24+ High-Frequency Recurring Question Types (Slides 3, 5, 10)
   * Every single card transcribed verbatim!
   */
  questionTypes: [
    // PHYSICS (Slide 10)
    { id: "qt-phy-1", subject: "Physics", title: "Microscope / telescope magnification", freq: "7 of 8 papers" },
    { id: "qt-phy-2", subject: "Physics", title: "Single-slit diffraction", freq: "every paper" },
    { id: "qt-phy-3", subject: "Physics", title: "Galvanometer to ammeter / voltmeter", freq: "all 2024–25 shifts" },
    { id: "qt-phy-4", subject: "Physics", title: "Binding energy / mass defect", freq: "all 2025–26 shifts" },
    { id: "qt-phy-5", subject: "Physics", title: "Band gap to threshold wavelength", freq: "6 questions in 2024–26" },
    { id: "qt-phy-6", subject: "Physics", title: "Escape velocity comparison", freq: "5 of 8 papers" },
    { id: "qt-phy-7", subject: "Physics", title: "Bohr orbit: frequency, radius, transitions", freq: "every paper" },
    { id: "qt-phy-8", subject: "Physics", title: "Transformer turns / power", freq: "5 of 8 papers" },

    // CHEMISTRY (Slide 5)
    { id: "qt-chem-1", subject: "Chemistry", title: "Arrhenius equation (two temperatures)", freq: "every shift" },
    { id: "qt-chem-2", subject: "Chemistry", title: "Faraday: mass or charge deposited", freq: "every year" },
    { id: "qt-chem-3", subject: "Chemistry", title: "van't Hoff factor: % dissociation / association", freq: "6 questions in 2024–26" },
    { id: "qt-chem-4", subject: "Chemistry", title: "MOT bond order and magnetism", freq: "7 of 8 shifts" },
    { id: "qt-chem-5", subject: "Chemistry", title: "Spin-only magnetic moment", freq: "6 questions in 2024–26" },
    { id: "qt-chem-6", subject: "Chemistry", title: "Aldol / Cannizzaro / Tollens chains", freq: "every shift" },
    { id: "qt-chem-7", subject: "Chemistry", title: "ΔG = ΔH − TΔS spontaneity temperature", freq: "5 of 8 shifts" },
    { id: "qt-chem-8", subject: "Chemistry", title: "Hinsberg / carbylamine / Hofmann", freq: "every year" },

    // MATHEMATICS (Slide 3)
    { id: "qt-math-1", subject: "Mathematics", title: "Bayes theorem (bags, cards, guessing)", freq: "every shift" },
    { id: "qt-math-2", subject: "Mathematics", title: "Order and degree of a DE", freq: "8 of 46 DE questions" },
    { id: "qt-math-3", subject: "Mathematics", title: "Maxima / minima word problems", freq: "every shift" },
    { id: "qt-math-4", subject: "Mathematics", title: "Angle between two lines in 3D", freq: "most frequent 3D item" },
    { id: "qt-math-5", subject: "Mathematics", title: "Continuity constants of piecewise f(x)", freq: "every year" },
    { id: "qt-math-6", subject: "Mathematics", title: "Symmetric-limit definite integrals", freq: "every year" },
    { id: "qt-math-7", subject: "Mathematics", title: "Number of relations / subsets", freq: "every year" },
    { id: "qt-math-8", subject: "Mathematics", title: "Principal values of inverse trig", freq: "every year" }
  ],

  subjectAlerts: {
    Physics: {
      tag: "Do not over-invest",
      text: "Not asked since 2023: logic gates, half-life law, polarisation. Skip Communication Systems."
    },
    Chemistry: {
      tag: "Read NCERT lines",
      text: "5–9 NCERT 'correct statement' items appear in every shift. Solid State, Surface Chem, p-Block, s-Block, Polymers, Everyday Life & Metallurgy: 0 since 2024 (at most 1 stray Q/year)."
    },
    Mathematics: {
      tag: "Speed is the skill",
      text: "Rated toughest and lengthiest section in 2025 and 2026. Rising: Application of Derivatives (3 → 5.7/paper). Collapsed: Binomial (3 → 1). Vanished: Circles & Parabola (0 in 2026)."
    }
  },

  tiers: {
    "do-or-die": { label: "Do-or-Die", short: "Do-or-Die", order: 1, desc: "Highest ROI core — ≈128 of 180 COMEDK Qs (71%)" },
    "tier-2": { label: "Tier 2", short: "Tier 2", order: 2, desc: "Solid 2–3 Q chapters to push score past 145+" },
    "formula": { label: "Formula-Sheet / Sure 1", short: "Quick 1Q", order: 3, desc: "0–1 Q each — master via a single formula sheet" },
    "low": { label: "Low (0–2 Q)", short: "Low", order: 4, desc: "Cover naturally inside other chapters" },
    "skip": { label: "Zero / Skip (COMEDK)", short: "Skip", order: 5, desc: "Dropped/vanished in COMEDK since 2024" },
    "extra": { label: "Other Exams Only", short: "AEEE/MET/VIT", order: 6, desc: "English & Aptitude sections for secondary exams" }
  }
};
