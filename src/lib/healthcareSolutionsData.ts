export interface ProcedureCostItem {
  id: string;
  name: string;
  category: 'Orthopedics' | 'General Surgery' | 'Cardiology' | 'Obstetrics & Gynecology' | 'Ophthalmology' | 'Diagnostics & Imaging' | 'Urology';
  description: string;
  avgStayDays: number;
  recoveryDays: number;
  fairBenchmarkINR: number;
  nationalUpperLimitCapINR: number;
  breakdown: {
    surgeonAndAnesthesia: number;
    operatingTheater: number;
    roomRentPerDay: number;
    implantsAndProsthetics: number;
    consumablesAndPPE: number;
    medsAndDiagnostics: number;
  };
  statutoryCaps: {
    rule: string;
    description: string;
  }[];
  hospitalTiers: {
    tierName: string;
    hospitalName: string;
    city: string;
    estimatedCost: number;
    accreditation: string;
    varianceVsBenchmark: number; // percentage
    emergencyAvailable: boolean;
  }[];
}

export interface TeleSpecialist {
  id: string;
  name: string;
  qualifications: string;
  specialty: 'Cardiology' | 'Neurology' | 'Oncology' | 'Nephrology' | 'Endocrinology' | 'Rheumatology';
  experienceYears: number;
  metroHospital: string;
  metroCity: string;
  rating: number;
  reviewCount: number;
  languages: string[];
  teleConsultFee: number;
  typicalWaitTimeInPerson: string; // e.g. "3-4 weeks"
  teleConsultWaitTime: string; // e.g. "Within 45 mins" or "Today"
  tier2TargetCoverage: string[];
  isOnline: boolean;
  availableSlotsToday: string[];
  bio: string;
}

export interface EmergencyPatientRecord {
  opNumber: string;
  universalHealthId: string;
  name: string;
  age: number;
  gender: string;
  bloodGroup: string;
  phone: string;
  emergencyContact: {
    name: string;
    relation: string;
    phone: string;
  };
  severeAllergies: {
    allergen: string;
    reaction: string;
    severity: 'CRITICAL' | 'HIGH' | 'MODERATE';
    identifiedAt: string;
  }[];
  activeMedications: {
    drugName: string;
    dosage: string;
    frequency: string;
    indication: string;
    prescribedByHospital: string;
    prescribedDate: string;
    potentialInteractions: string[];
  }[];
  criticalConditions: string[];
  implantedDevices: string[];
  recentHospitalAdmissions: {
    hospitalName: string;
    city: string;
    admissionDate: string;
    dischargeDate: string;
    diagnosis: string;
    treatingDoctor: string;
    dischargeSummaryKey: string;
  }[];
  lastVitals: {
    bp: string;
    heartRate: number;
    spo2: number;
    temperature: number;
    recordedAt: string;
  };
}

export interface MedicinePriceRecord {
  id: string;
  brandName: string;
  genericMolecule: string;
  category: 'Antibiotics' | 'Cardiovascular' | 'Diabetes' | 'Gastrointestinal' | 'Respiratory' | 'Analgesics';
  dosage: string;
  packSize: string;
  mrpMaxRetailINR: number;
  pharmacyPrices: {
    pharmacyName: string;
    type: 'Online' | 'Retail Chain' | 'Government Generic' | 'Neighborhood';
    priceINR: number;
    discountPercent: number;
    inStock: boolean;
    deliveryOrPickup: string;
  }[];
  genericAlternative: {
    genericName: string;
    manufacturer: string;
    janAushadhiPriceINR: number;
    savingsPercent: number;
    bioequivalentApproved: boolean;
    licenseVerification: string;
  };
  nearbyPharmacies: {
    name: string;
    address: string;
    distanceKm: number;
    priceINR: number;
    stockStatus: 'In Stock' | 'Low Stock' | 'Order on Request';
    phone: string;
  }[];
}

// -------------------------------------------------------------
// SEED DATA: 1. PROCEDURE PRICING & ANTI-PRICE GOUGING DIRECTORY
// -------------------------------------------------------------
export const PROCEDURE_PRICING_DATABASE: ProcedureCostItem[] = [
  {
    id: 'proc-cholecystectomy',
    name: 'Laparoscopic Cholecystectomy (Gallbladder Removal)',
    category: 'General Surgery',
    description: 'Minimally invasive keyhole surgery to remove an inflamed or gallstone-laden gallbladder.',
    avgStayDays: 2,
    recoveryDays: 7,
    fairBenchmarkINR: 48000,
    nationalUpperLimitCapINR: 65000,
    breakdown: {
      surgeonAndAnesthesia: 18000,
      operatingTheater: 12000,
      roomRentPerDay: 5000,
      implantsAndProsthetics: 3000,
      consumablesAndPPE: 4000,
      medsAndDiagnostics: 6000,
    },
    statutoryCaps: [
      {
        rule: 'Consumables & Disposables Ceiling',
        description: 'Trocar ports, suction cannulas, and surgical drapes cannot exceed 10% of total package charge.'
      },
      {
        rule: 'Standard Emergency OT Surcharge Cap',
        description: 'Night or emergency OT utilization surcharges are capped at maximum 15% of basic OT rate.'
      },
      {
        rule: 'Transparent Pre-Operative Diagnostic Package',
        description: 'Pre-anesthesia checkup (PAC), liver function tests, and abdominal ultrasound bundled at standard rate.'
      }
    ],
    hospitalTiers: [
      {
        tierName: 'Tier 1 Corporate Tertiary',
        hospitalName: 'Apollo Speciality Hospital',
        city: 'Metro / Capital',
        estimatedCost: 64000,
        accreditation: 'JCI / NABH Digital',
        varianceVsBenchmark: 33.3,
        emergencyAvailable: true,
      },
      {
        tierName: 'NABH Multi-Speciality',
        hospitalName: 'MedStar Care Hospital',
        city: 'Tier-2 Hub',
        estimatedCost: 49500,
        accreditation: 'NABH Accredited',
        varianceVsBenchmark: 3.1,
        emergencyAvailable: true,
      },
      {
        tierName: 'District Charitable / Trust',
        hospitalName: 'Mission General Hospital',
        city: 'District Headquarters',
        estimatedCost: 32000,
        accreditation: 'State Healthcare Board',
        varianceVsBenchmark: -33.3,
        emergencyAvailable: true,
      },
      {
        tierName: 'Government Medical College',
        hospitalName: 'District Civil Hospital',
        city: 'Regional Center',
        estimatedCost: 4500,
        accreditation: 'NMC / Ayushman PMJAY',
        varianceVsBenchmark: -90.6,
        emergencyAvailable: true,
      }
    ]
  },
  {
    id: 'proc-knee-replacement',
    name: 'Total Knee Replacement (Unilateral TKR with Titanium Implant)',
    category: 'Orthopedics',
    description: 'Resurfacing of arthritic or traumatized knee joint with high-flexion biocompatible implant.',
    avgStayDays: 4,
    recoveryDays: 30,
    fairBenchmarkINR: 115000,
    nationalUpperLimitCapINR: 145000,
    breakdown: {
      surgeonAndAnesthesia: 35000,
      operatingTheater: 22000,
      roomRentPerDay: 16000,
      implantsAndProsthetics: 24000, // Capped under NPPA Drug/Device Order
      consumablesAndPPE: 7000,
      medsAndDiagnostics: 11000,
    },
    statutoryCaps: [
      {
        rule: 'NPPA Orthopedic Implant Price Ceiling',
        description: 'Cobalt-chromium and titanium knee prosthetics are price-capped under National Pharmaceutical Pricing Authority order.'
      },
      {
        rule: 'Physiotherapy & Rehabilitation Standard Protocol',
        description: 'Post-operative in-bed mobilization sessions capped at ₹600/day during inpatient admission.'
      }
    ],
    hospitalTiers: [
      {
        tierName: 'Tier 1 Corporate Tertiary',
        hospitalName: 'Max Super Speciality Hospital',
        city: 'Metro',
        estimatedCost: 142000,
        accreditation: 'NABH / ISO 9001',
        varianceVsBenchmark: 23.5,
        emergencyAvailable: true,
      },
      {
        tierName: 'NABH Multi-Speciality',
        hospitalName: 'LifeLine Ortho Centre',
        city: 'Tier-2 City',
        estimatedCost: 118000,
        accreditation: 'NABH Certified',
        varianceVsBenchmark: 2.6,
        emergencyAvailable: true,
      },
      {
        tierName: 'District Charitable / Trust',
        hospitalName: 'Sri Sathya Seva Trust Hospital',
        city: 'Semi-Urban',
        estimatedCost: 78000,
        accreditation: 'State Medical Trust',
        varianceVsBenchmark: -32.1,
        emergencyAvailable: false,
      },
      {
        tierName: 'Government Medical College',
        hospitalName: 'Govt. Orthopedic Institute',
        city: 'State Capital',
        estimatedCost: 12000,
        accreditation: 'NMC / Ayushman PMJAY',
        varianceVsBenchmark: -89.5,
        emergencyAvailable: true,
      }
    ]
  },
  {
    id: 'proc-cesarean-section',
    name: 'Cesarean Delivery (Emergency / Elective LSCS)',
    category: 'Obstetrics & Gynecology',
    description: 'Surgical delivery of neonate via lower-segment uterine incision including neonatal resuscitation.',
    avgStayDays: 3,
    recoveryDays: 14,
    fairBenchmarkINR: 36000,
    nationalUpperLimitCapINR: 48000,
    breakdown: {
      surgeonAndAnesthesia: 14000,
      operatingTheater: 9000,
      roomRentPerDay: 6000,
      implantsAndProsthetics: 0,
      consumablesAndPPE: 3000,
      medsAndDiagnostics: 4000,
    },
    statutoryCaps: [
      {
        rule: 'Pediatrician / Neonatologist Attendance Cap',
        description: 'Standard newborn nursery transition fee capped; no hidden resuscitation charges for healthy newborns.'
      },
      {
        rule: 'Blood & Cross-match Standardized Tariffs',
        description: 'Mandatory standby crossmatched packed red cells charged strictly at state blood bank guidelines.'
      }
    ],
    hospitalTiers: [
      {
        tierName: 'Tier 1 Corporate Tertiary',
        hospitalName: 'Motherhood & CloudNine Super Specialty',
        city: 'Metro',
        estimatedCost: 47000,
        accreditation: 'NABH Gold',
        varianceVsBenchmark: 30.5,
        emergencyAvailable: true,
      },
      {
        tierName: 'NABH Multi-Speciality',
        hospitalName: 'Suraksha Maternity Hospital',
        city: 'Tier-2 City',
        estimatedCost: 37500,
        accreditation: 'NABH',
        varianceVsBenchmark: 4.1,
        emergencyAvailable: true,
      },
      {
        tierName: 'District Charitable / Trust',
        hospitalName: 'Red Cross Maternity Hospital',
        city: 'Tier-3 Town',
        estimatedCost: 21000,
        accreditation: 'District Health Society',
        varianceVsBenchmark: -41.6,
        emergencyAvailable: true,
      },
      {
        tierName: 'Government Medical College',
        hospitalName: 'District Women and Child Hospital',
        city: 'District Headquarter',
        estimatedCost: 1200,
        accreditation: 'Janani Suraksha Yojana Free',
        varianceVsBenchmark: -96.6,
        emergencyAvailable: true,
      }
    ]
  },
  {
    id: 'proc-angioplasty',
    name: 'Coronary Angioplasty (PTCA with 1 Drug-Eluting Stent)',
    category: 'Cardiology',
    description: 'Percutaneous catheter intervention to restore blood flow in occluded coronary arteries using DES.',
    avgStayDays: 3,
    recoveryDays: 10,
    fairBenchmarkINR: 135000,
    nationalUpperLimitCapINR: 168000,
    breakdown: {
      surgeonAndAnesthesia: 38000,
      operatingTheater: 32000,
      roomRentPerDay: 18000,
      implantsAndProsthetics: 30080, // Statutory NPPA ceiling for DES Stent
      consumablesAndPPE: 8000,
      medsAndDiagnostics: 8920,
    },
    statutoryCaps: [
      {
        rule: 'NPPA DES Stent Statutory Cap (₹30,080 + GST)',
        description: 'All US-FDA and CE approved Drug-Eluting Stents must strictly be billed at or below the NPPA gazetted price.'
      },
      {
        rule: 'Cath Lab Emergency Hour Parity',
        description: 'Primary PCI during acute myocardial infarction cannot levy unapproved after-hours markups over standard Cath lab fee.'
      }
    ],
    hospitalTiers: [
      {
        tierName: 'Tier 1 Corporate Tertiary',
        hospitalName: 'Fortis Escorts Heart Institute',
        city: 'Metro',
        estimatedCost: 165000,
        accreditation: 'JCI / NABH',
        varianceVsBenchmark: 22.2,
        emergencyAvailable: true,
      },
      {
        tierName: 'NABH Multi-Speciality',
        hospitalName: 'Heart & Vascular Institute',
        city: 'Tier-2 Capital',
        estimatedCost: 138000,
        accreditation: 'NABH Level 3',
        varianceVsBenchmark: 2.2,
        emergencyAvailable: true,
      },
      {
        tierName: 'District Charitable / Trust',
        hospitalName: 'Rotary Cardiac Care Hospital',
        city: 'Tier-2/3 District',
        estimatedCost: 95000,
        accreditation: 'State Cardiology Trust',
        varianceVsBenchmark: -29.6,
        emergencyAvailable: true,
      },
      {
        tierName: 'Government Medical College',
        hospitalName: 'AIIMS / State Cardiology Hospital',
        city: 'Regional Medical Center',
        estimatedCost: 35000,
        accreditation: 'Ayushman Bharat PMJAY Free',
        varianceVsBenchmark: -74.0,
        emergencyAvailable: true,
      }
    ]
  },
  {
    id: 'proc-cataract',
    name: 'Cataract Phacoemulsification with Foldable Monofocal IOL',
    category: 'Ophthalmology',
    description: 'Daycare ultrasonic cataract extraction with implantation of foldable intraocular lens.',
    avgStayDays: 0.5,
    recoveryDays: 3,
    fairBenchmarkINR: 19500,
    nationalUpperLimitCapINR: 26000,
    breakdown: {
      surgeonAndAnesthesia: 7500,
      operatingTheater: 5000,
      roomRentPerDay: 1500,
      implantsAndProsthetics: 3500,
      consumablesAndPPE: 1000,
      medsAndDiagnostics: 1000,
    },
    statutoryCaps: [
      {
        rule: 'Intraocular Lens (IOL) MRP Transparency',
        description: 'Implant serial number, brand, and verified manufacturer MRP invoice must be attached directly to the patient pass.'
      }
    ],
    hospitalTiers: [
      {
        tierName: 'Tier 1 Corporate Tertiary',
        hospitalName: 'Dr. Agarwal Eye Hospital',
        city: 'Metro',
        estimatedCost: 25000,
        accreditation: 'NABH Eye Care',
        varianceVsBenchmark: 28.2,
        emergencyAvailable: false,
      },
      {
        tierName: 'NABH Multi-Speciality',
        hospitalName: 'Sankara Eye Centre',
        city: 'Tier-2 Hub',
        estimatedCost: 19000,
        accreditation: 'NABH Certified',
        varianceVsBenchmark: -2.5,
        emergencyAvailable: false,
      },
      {
        tierName: 'District Charitable / Trust',
        hospitalName: 'Aravind Eye Hospital Trust',
        city: 'Tier-3 Town',
        estimatedCost: 9500,
        accreditation: 'Trust Nonprofit',
        varianceVsBenchmark: -51.2,
        emergencyAvailable: false,
      },
      {
        tierName: 'Government Medical College',
        hospitalName: 'District Civil Eye Hospital',
        city: 'District Headquarter',
        estimatedCost: 500,
        accreditation: 'National Blindness Control Free',
        varianceVsBenchmark: -97.4,
        emergencyAvailable: false,
      }
    ]
  },
  {
    id: 'proc-mri-contrast',
    name: 'Whole Brain Contrast MRI with Diffusion & Angio Sequence',
    category: 'Diagnostics & Imaging',
    description: 'High-tesla magnetic resonance imaging with gadolinium contrast for neurological emergencies and stroke evaluation.',
    avgStayDays: 0.2,
    recoveryDays: 0,
    fairBenchmarkINR: 7500,
    nationalUpperLimitCapINR: 10500,
    breakdown: {
      surgeonAndAnesthesia: 1500,
      operatingTheater: 3500,
      roomRentPerDay: 0,
      implantsAndProsthetics: 0,
      consumablesAndPPE: 1000,
      medsAndDiagnostics: 1500, // Contrast agent
    },
    statutoryCaps: [
      {
        rule: 'Gadolinium Contrast Agent Ceiling',
        description: 'Contrast vial fee must not exceed maximum retail price; bundled film and cloud PACS link must be provided without surcharge.'
      }
    ],
    hospitalTiers: [
      {
        tierName: 'Tier 1 Corporate Tertiary',
        hospitalName: 'Apollo Diagnostics 3-Tesla',
        city: 'Metro',
        estimatedCost: 9800,
        accreditation: 'NABL Certified',
        varianceVsBenchmark: 30.6,
        emergencyAvailable: true,
      },
      {
        tierName: 'NABH Multi-Speciality',
        hospitalName: 'Apex Scan & Imaging Hub',
        city: 'Tier-2 Hub',
        estimatedCost: 7200,
        accreditation: 'NABL / AERB',
        varianceVsBenchmark: -4.0,
        emergencyAvailable: true,
      },
      {
        tierName: 'District Charitable / Trust',
        hospitalName: 'Mahavir Imaging Centre',
        city: 'Tier-3 Town',
        estimatedCost: 4800,
        accreditation: 'Trust Diagnostic',
        varianceVsBenchmark: -36.0,
        emergencyAvailable: true,
      },
      {
        tierName: 'Government Medical College',
        hospitalName: 'Govt. Medical College MRI Unit',
        city: 'District Headquarter',
        estimatedCost: 1500,
        accreditation: 'State Health Diagnostic',
        varianceVsBenchmark: -80.0,
        emergencyAvailable: true,
      }
    ]
  }
];

// -------------------------------------------------------------
// SEED DATA: 2. TIER-2/3 SUPER-SPECIALIST TELEMEDICINE DIRECTORY
// -------------------------------------------------------------
export const TELE_SPECIALISTS_DATABASE: TeleSpecialist[] = [
  {
    id: 'spec-neuro-01',
    name: 'Dr. Anandita Sen',
    qualifications: 'MBBS, MD (Med), DM (Neurology - AIIMS), Fellowship Stroke Care',
    specialty: 'Neurology',
    experienceYears: 16,
    metroHospital: 'AIIMS New Delhi & Max Neurosciences',
    metroCity: 'New Delhi',
    rating: 4.95,
    reviewCount: 342,
    languages: ['Hindi', 'English', 'Bengali', 'Bhojpuri'],
    teleConsultFee: 750,
    typicalWaitTimeInPerson: '3 to 4 Weeks in Delhi OPD',
    teleConsultWaitTime: 'Today in 25 mins',
    tier2TargetCoverage: ['Patna', 'Varanasi', 'Ranchi', 'Gorakhpur', 'Muzaffarpur', 'Darbhanga'],
    isOnline: true,
    availableSlotsToday: ['18:30', '19:15', '20:00', '20:45'],
    bio: 'Specialist in acute ischemic stroke, refractory epilepsy, migraine, and Parkinsonian movement disorders. Committed to serving tier-2 and tier-3 patients via high-definition digital triage without costly travel.'
  },
  {
    id: 'spec-cardio-02',
    name: 'Dr. Raghuram Krishnamurthy',
    qualifications: 'MBBS, MD, DM (Cardiology - PGIMER), FACC (USA)',
    specialty: 'Cardiology',
    experienceYears: 21,
    metroHospital: 'Narayana Institute of Cardiac Sciences',
    metroCity: 'Bengaluru',
    rating: 4.98,
    reviewCount: 512,
    languages: ['English', 'Kannada', 'Telugu', 'Hindi'],
    teleConsultFee: 850,
    typicalWaitTimeInPerson: '4 Weeks in Bangalore Clinic',
    teleConsultWaitTime: 'Today in 40 mins',
    tier2TargetCoverage: ['Hubli-Dharwad', 'Belagavi', 'Ballari', 'Kalaburagi', 'Salem', 'Kurnool'],
    isOnline: true,
    availableSlotsToday: ['18:45', '19:30', '20:15'],
    bio: 'Renowned interventional cardiologist specializing in complex coronary lesions, valvular heart disease, heart failure management, and post-angioplasty remote tele-monitoring.'
  },
  {
    id: 'spec-onco-03',
    name: 'Dr. Meera Nambiar',
    qualifications: 'MBBS, MD, DNB (Medical Oncology - Tata Memorial Hospital Mumbai)',
    specialty: 'Oncology',
    experienceYears: 14,
    metroHospital: 'Apollo Proton Cancer Centre & TMC Alumni Network',
    metroCity: 'Chennai',
    rating: 4.92,
    reviewCount: 289,
    languages: ['English', 'Hindi', 'Tamil', 'Malayalam'],
    teleConsultFee: 900,
    typicalWaitTimeInPerson: '3 Weeks for Tumor Board Consultation',
    teleConsultWaitTime: 'Tomorrow at 09:30 AM',
    tier2TargetCoverage: ['Madurai', 'Tiruchirappalli', 'Kollam', 'Palakkad', 'Guntur', 'Nellore'],
    isOnline: true,
    availableSlotsToday: ['Tomorrow 09:30', 'Tomorrow 10:15', 'Tomorrow 11:00'],
    bio: 'Comprehensive solid tumor oncologist, chemotherapy protocol designer, targeted immunotherapy specialist, and remote second-opinion coordinator for regional cancer patients.'
  },
  {
    id: 'spec-nephro-04',
    name: 'Dr. Rajeshwar Deshmukh',
    qualifications: 'MBBS, MD, DM (Nephrology - KEM Hospital Mumbai), FISN',
    specialty: 'Nephrology',
    experienceYears: 18,
    metroHospital: 'Hinduja National Hospital & Medical Research Centre',
    metroCity: 'Mumbai',
    rating: 4.89,
    reviewCount: 210,
    languages: ['Marathi', 'Hindi', 'English', 'Gujarati'],
    teleConsultFee: 700,
    typicalWaitTimeInPerson: '3 Weeks for Chronic Kidney Clinic',
    teleConsultWaitTime: 'Today in 60 mins',
    tier2TargetCoverage: ['Jabalpur', 'Solapur', 'Nashik', 'Aurangabad / Chhatrapati Sambhajinagar', 'Amravati', 'Indore'],
    isOnline: true,
    availableSlotsToday: ['19:00', '19:45', '20:30'],
    bio: 'Expert in diabetic nephropathy progression retardation, acute kidney injury recovery, peritoneal & hemodialysis optimization, and pre-transplant workup guidance.'
  },
  {
    id: 'spec-endo-05',
    name: 'Dr. Priya V. Sharma',
    qualifications: 'MBBS, MD, DM (Endocrinology - SGPGI Lucknow), FACE (USA)',
    specialty: 'Endocrinology',
    experienceYears: 13,
    metroHospital: 'Medanta - The Medicity',
    metroCity: 'Gurugram / Delhi NCR',
    rating: 4.91,
    reviewCount: 194,
    languages: ['Hindi', 'English', 'Punjabi'],
    teleConsultFee: 650,
    typicalWaitTimeInPerson: '2 to 3 Weeks in OPD',
    teleConsultWaitTime: 'Today in 15 mins',
    tier2TargetCoverage: ['Kanpur', 'Agra', 'Meerut', 'Bareilly', 'Gwalior', 'Aligarh'],
    isOnline: true,
    availableSlotsToday: ['18:15', '19:00', '19:45', '20:30'],
    bio: 'Specialist in brittle diabetes, continuous glucose telemetry, thyroid carcinoma, pituitary disorders, gestational endocrinopathies, and hormone-replacement regimens.'
  },
  {
    id: 'spec-rheum-06',
    name: 'Dr. Farhan Qureshi',
    qualifications: 'MBBS, MD, Fellowship in Clinical Immunology & Rheumatology (NIMS)',
    specialty: 'Rheumatology',
    experienceYears: 12,
    metroHospital: 'Yashoda Institute of Rheumatology',
    metroCity: 'Hyderabad',
    rating: 4.88,
    reviewCount: 165,
    languages: ['Urdu', 'Hindi', 'Telugu', 'English'],
    teleConsultFee: 600,
    typicalWaitTimeInPerson: '3 Weeks',
    teleConsultWaitTime: 'Tomorrow at 10:00 AM',
    tier2TargetCoverage: ['Warangal', 'Nizamabad', 'Khammam', 'Karimnagar', 'Vijayawada', 'Rajahmundry'],
    isOnline: true,
    availableSlotsToday: ['Tomorrow 10:00', 'Tomorrow 11:30', 'Tomorrow 12:15'],
    bio: 'Dedicated to early diagnosis of rheumatoid arthritis, systemic lupus erythematosus (SLE), ankylosing spondylitis, and biologic therapy titration for tier-2/3 patients.'
  }
];

// -------------------------------------------------------------
// SEED DATA: 3. CONSOLIDATED EMERGENCY HEALTH PASSPORT & INTEROPERABILITY
// -------------------------------------------------------------
export const EMERGENCY_PATIENT_RECORDS: EmergencyPatientRecord[] = [
  {
    opNumber: 'OP-2026-9021',
    universalHealthId: 'ABHA-91-8842-1092-4410',
    name: 'Rameshwar Kumar Verma',
    age: 58,
    gender: 'Male',
    bloodGroup: 'O Rh-Negative (RARE)',
    phone: '+91 98765 43210',
    emergencyContact: {
      name: 'Sunita Verma (Wife)',
      relation: 'Spouse / Next of Kin',
      phone: '+91 98765 43211'
    },
    severeAllergies: [
      {
        allergen: 'Penicillin & Beta-Lactam Antibiotics',
        reaction: 'Severe Anaphylactic Shock with Laryngeal Edema (Documented 2021)',
        severity: 'CRITICAL',
        identifiedAt: 'Max Super Speciality Hospital, Emergency Dept'
      },
      {
        allergen: 'Aspirin & All Traditional NSAIDs (Ibuprofen, Diclofenac)',
        reaction: 'Severe Bronchospasm & Samter’s Triad Exacerbation',
        severity: 'HIGH',
        identifiedAt: 'AIIMS New Delhi Chest Medicine'
      },
      {
        allergen: 'Radiocontrast Media (Ionic Iodine)',
        reaction: 'Severe Urticaria and Renal Hemodynamic Dip',
        severity: 'HIGH',
        identifiedAt: 'Fortis Escorts Cath Lab'
      }
    ],
    activeMedications: [
      {
        drugName: 'Ticagrelor (Brilinta)',
        dosage: '90 mg',
        frequency: 'Twice daily (Morning & Evening)',
        indication: 'Dual Antiplatelet Therapy post-DES Stent in LAD',
        prescribedByHospital: 'Apollo Hospitals, Greams Road Chennai',
        prescribedDate: '2025-08-14',
        potentialInteractions: [
          'DO NOT administer with Strong CYP3A4 inhibitors (Ketoconazole, Clarithromycin).',
          'Avoid combining with NSAIDs (extreme GI hemorrhage hazard).'
        ]
      },
      {
        drugName: 'Rosuvastatin + Ezetimibe',
        dosage: '20 mg + 10 mg',
        frequency: 'Once daily at bedtime',
        indication: 'Coronary Artery Disease Secondary Prevention',
        prescribedByHospital: 'Apollo Hospitals, Chennai',
        prescribedDate: '2025-08-14',
        potentialInteractions: ['Monitor LFTs and myopathy signs if combined with Gemfibrozil.']
      },
      {
        drugName: 'Metoprolol Succinate ER',
        dosage: '50 mg',
        frequency: 'Once daily morning',
        indication: 'Ischemic Cardiomyopathy & Rate Control',
        prescribedByHospital: 'Narayana Health, Bengaluru',
        prescribedDate: '2026-01-20',
        potentialInteractions: ['Contraindicated in decompensated heart failure or high-degree AV block.']
      },
      {
        drugName: 'Empagliflozin (Jardiance)',
        dosage: '10 mg',
        frequency: 'Once daily morning',
        indication: 'Type 2 Diabetes Mellitus with Cardiorenal Benefit',
        prescribedByHospital: 'MedStar Care Hospital, Patna',
        prescribedDate: '2026-03-05',
        potentialInteractions: ['Withhold 48 hours prior to major surgery or during acute dehydration/sepsis (Euglycemic DKA risk).']
      }
    ],
    criticalConditions: [
      'Coronary Artery Disease with prior Non-ST Elevation Myocardial Infarction (NSTEMI, 2024)',
      'Type 2 Diabetes Mellitus with Mild Microalbuminuria',
      'Hypertension Stage 2 (Controlled on Beta-Blocker & ARB)',
      'Aspirin-Exacerbated Respiratory Disease (AERD)'
    ],
    implantedDevices: [
      'Drug-Eluting Stent (DES - Synergy 3.0 x 28mm) in Mid-LAD (Placed Aug 2024 at Apollo Chennai)',
      'No Pacemaker / ICD implanted currently'
    ],
    recentHospitalAdmissions: [
      {
        hospitalName: 'Apollo Hospitals, Greams Road',
        city: 'Chennai',
        admissionDate: '2024-08-12',
        dischargeDate: '2024-08-15',
        diagnosis: 'Acute Coronary Syndrome, Primary PCI to LAD with 1 DES',
        treatingDoctor: 'Dr. S. Ramakrishnan, DM (Cardiology)',
        dischargeSummaryKey: 'APO-CHN-2024-8819'
      },
      {
        hospitalName: 'Fortis Escorts Heart Institute',
        city: 'New Delhi',
        admissionDate: '2025-04-10',
        dischargeDate: '2025-04-11',
        diagnosis: 'Chest Pain Evaluation, Coronary CT Angio (Patent Stent, LVEF 52%)',
        treatingDoctor: 'Dr. Ashok Seth, MD, FRCP',
        dischargeSummaryKey: 'FOR-DEL-2025-0193'
      },
      {
        hospitalName: 'MedStar Care Hospital & Research',
        city: 'Patna (Tier-2 Follow-up)',
        admissionDate: '2026-03-04',
        dischargeDate: '2026-03-05',
        diagnosis: 'Glycemic Dysregulation & SGLT2i Initiation, Routine Cardio Check',
        treatingDoctor: 'Dr. V. K. Srivastava, MD (Med)',
        dischargeSummaryKey: 'MED-PAT-2026-7731'
      }
    ],
    lastVitals: {
      bp: '128/82 mmHg',
      heartRate: 74,
      spo2: 98,
      temperature: 98.4,
      recordedAt: '2026-03-05 11:20 AM'
    }
  },
  {
    opNumber: 'OP-2026-4412',
    universalHealthId: 'ABHA-91-3321-9920-1122',
    name: 'Ananya Roy Choudhury',
    age: 34,
    gender: 'Female',
    bloodGroup: 'B Rh-Positive',
    phone: '+91 98111 22334',
    emergencyContact: {
      name: 'Debashis Roy (Brother)',
      relation: 'Brother',
      phone: '+91 98111 22335'
    },
    severeAllergies: [
      {
        allergen: 'Sulfonamide (Sulfa Antibiotics - Bactrim / Septra)',
        reaction: 'Stevens-Johnson Syndrome Early Warning (Severe Erythema & Desquamation)',
        severity: 'CRITICAL',
        identifiedAt: 'AMRI Hospital Kolkata'
      }
    ],
    activeMedications: [
      {
        drugName: 'Levothyroxine Sodium',
        dosage: '75 mcg',
        frequency: 'Once daily empty stomach morning',
        indication: 'Primary Hypothyroidism (Hashimoto’s)',
        prescribedByHospital: 'Woodlands Multispeciality Kolkata',
        prescribedDate: '2025-02-10',
        potentialInteractions: ['Separate from Iron and Calcium supplements by at least 4 hours.']
      },
      {
        drugName: 'Montelukast + Levocetirizine',
        dosage: '10 mg + 5 mg',
        frequency: 'Once daily at night as needed',
        indication: 'Allergic Rhinitis and Mild Reactive Airway',
        prescribedByHospital: 'District Civil Hospital Varanasi',
        prescribedDate: '2026-01-14',
        potentialInteractions: ['Mild sedation potential.']
      }
    ],
    criticalConditions: ['Hashimoto’s Autoimmune Thyroiditis', 'Mild Extrinsic Asthma'],
    implantedDevices: ['None'],
    recentHospitalAdmissions: [
      {
        hospitalName: 'Woodlands Multispeciality Hospital',
        city: 'Kolkata',
        admissionDate: '2025-02-09',
        dischargeDate: '2025-02-10',
        diagnosis: 'Acute Thyrotoxic Flare Transitioning to Hypothyroidism',
        treatingDoctor: 'Dr. Subhash Bose, MD, DM',
        dischargeSummaryKey: 'WDL-KOL-2025-4122'
      }
    ],
    lastVitals: {
      bp: '116/74 mmHg',
      heartRate: 70,
      spo2: 99,
      temperature: 98.6,
      recordedAt: '2026-01-14 04:15 PM'
    }
  }
];

// -------------------------------------------------------------
// SEED DATA: 4. MEDICINE PRICE COMPARISON & GENERIC FINDER
// -------------------------------------------------------------
export const MEDICINE_PRICE_DATABASE: MedicinePriceRecord[] = [
  {
    id: 'med-augmentin-625',
    brandName: 'Augmentin 625 Duo Tablet',
    genericMolecule: 'Amoxicillin (500mg) + Clavulanic Acid (125mg)',
    category: 'Antibiotics',
    dosage: '625 mg Oral Tablet',
    packSize: 'Strip of 10 Tablets',
    mrpMaxRetailINR: 228.00,
    pharmacyPrices: [
      {
        pharmacyName: 'Apollo Pharmacy',
        type: 'Retail Chain',
        priceINR: 205.20,
        discountPercent: 10,
        inStock: true,
        deliveryOrPickup: 'Immediate In-Store / 2-Hr Delivery'
      },
      {
        pharmacyName: 'Tata 1mg',
        type: 'Online',
        priceINR: 193.80,
        discountPercent: 15,
        inStock: true,
        deliveryOrPickup: 'Same Day Delivery'
      },
      {
        pharmacyName: 'MedPlus Health',
        type: 'Retail Chain',
        priceINR: 182.40,
        discountPercent: 20,
        inStock: true,
        deliveryOrPickup: 'In-Store Pickup Available'
      },
      {
        pharmacyName: 'Netmeds',
        type: 'Online',
        priceINR: 191.50,
        discountPercent: 16,
        inStock: true,
        deliveryOrPickup: 'Next Day Delivery'
      },
      {
        pharmacyName: 'Pradhan Mantri Jan Aushadhi Kendra (Govt Generic)',
        type: 'Government Generic',
        priceINR: 58.50,
        discountPercent: 74.3,
        inStock: true,
        deliveryOrPickup: 'Direct Walk-in Kendra'
      },
      {
        pharmacyName: 'City Central Local Chemist',
        type: 'Neighborhood',
        priceINR: 228.00,
        discountPercent: 0,
        inStock: true,
        deliveryOrPickup: 'Immediate Counter Sale'
      }
    ],
    genericAlternative: {
      genericName: 'Jan Aushadhi Amoxicillin & Potassium Clavulanate 625mg',
      manufacturer: 'Bureau of Pharma PSUs of India (BPPI) / WHO-GMP Certified',
      janAushadhiPriceINR: 58.50,
      savingsPercent: 74.3,
      bioequivalentApproved: true,
      licenseVerification: 'CDSCO/GEN-1049-APPROVED'
    },
    nearbyPharmacies: [
      {
        name: 'Jan Aushadhi Generic Store #412',
        address: 'Opp. Civil Hospital Gate 2, Station Road',
        distanceKm: 0.8,
        priceINR: 58.50,
        stockStatus: 'In Stock',
        phone: '+91 94310 11223'
      },
      {
        name: 'MedPlus Pharmacy',
        address: 'Plot 45, Commercial Market Complex',
        distanceKm: 1.2,
        priceINR: 182.40,
        stockStatus: 'In Stock',
        phone: '+91 98350 44556'
      },
      {
        name: 'Apollo 24x7 Pharmacy',
        address: 'Main Chowk near Flyover',
        distanceKm: 2.1,
        priceINR: 205.20,
        stockStatus: 'In Stock',
        phone: '+91 98350 77889'
      }
    ]
  },
  {
    id: 'med-lipitor-20',
    brandName: 'Atorva 20 / Lipitor (Atorvastatin 20mg)',
    genericMolecule: 'Atorvastatin Calcium Trihydrate (20mg)',
    category: 'Cardiovascular',
    dosage: '20 mg Film-Coated Tablet',
    packSize: 'Strip of 15 Tablets',
    mrpMaxRetailINR: 312.00,
    pharmacyPrices: [
      {
        pharmacyName: 'Apollo Pharmacy',
        type: 'Retail Chain',
        priceINR: 280.80,
        discountPercent: 10,
        inStock: true,
        deliveryOrPickup: 'Instant In-Store'
      },
      {
        pharmacyName: 'Tata 1mg',
        type: 'Online',
        priceINR: 249.60,
        discountPercent: 20,
        inStock: true,
        deliveryOrPickup: 'Express 4-Hr Delivery'
      },
      {
        pharmacyName: 'MedPlus Health',
        type: 'Retail Chain',
        priceINR: 234.00,
        discountPercent: 25,
        inStock: true,
        deliveryOrPickup: 'Counter Pickup'
      },
      {
        pharmacyName: 'Netmeds',
        type: 'Online',
        priceINR: 255.80,
        discountPercent: 18,
        inStock: true,
        deliveryOrPickup: '1-2 Days'
      },
      {
        pharmacyName: 'Pradhan Mantri Jan Aushadhi Kendra (Govt Generic)',
        type: 'Government Generic',
        priceINR: 28.00,
        discountPercent: 91.0,
        inStock: true,
        deliveryOrPickup: 'Walk-in Kendra'
      },
      {
        pharmacyName: 'Gupta Medical Hall (Neighborhood)',
        type: 'Neighborhood',
        priceINR: 312.00,
        discountPercent: 0,
        inStock: true,
        deliveryOrPickup: 'Instant Counter Sale'
      }
    ],
    genericAlternative: {
      genericName: 'Jan Aushadhi Atorvastatin 20mg IP',
      manufacturer: 'BPPI / Natco Pharma WHO-GMP Unit',
      janAushadhiPriceINR: 28.00,
      savingsPercent: 91.0,
      bioequivalentApproved: true,
      licenseVerification: 'CDSCO/CARDIO-9921-VERIFIED'
    },
    nearbyPharmacies: [
      {
        name: 'Jan Aushadhi Kendra #108',
        address: 'Collectorate Road, Next to Post Office',
        distanceKm: 0.6,
        priceINR: 28.00,
        stockStatus: 'In Stock',
        phone: '+91 94310 55667'
      },
      {
        name: 'MedPlus Branch 12',
        address: 'Boring Road Crossing',
        distanceKm: 1.5,
        priceINR: 234.00,
        stockStatus: 'In Stock',
        phone: '+91 98350 11990'
      }
    ]
  },
  {
    id: 'med-januvia-100',
    brandName: 'Januvia 100mg Tablet (Sitagliptin)',
    genericMolecule: 'Sitagliptin Phosphate Monohydrate (100mg)',
    category: 'Diabetes',
    dosage: '100 mg Tablet',
    packSize: 'Strip of 15 Tablets',
    mrpMaxRetailINR: 620.00,
    pharmacyPrices: [
      {
        pharmacyName: 'Apollo Pharmacy',
        type: 'Retail Chain',
        priceINR: 558.00,
        discountPercent: 10,
        inStock: true,
        deliveryOrPickup: 'In-Store'
      },
      {
        pharmacyName: 'Tata 1mg',
        type: 'Online',
        priceINR: 496.00,
        discountPercent: 20,
        inStock: true,
        deliveryOrPickup: 'Same Day'
      },
      {
        pharmacyName: 'MedPlus Health',
        type: 'Retail Chain',
        priceINR: 465.00,
        discountPercent: 25,
        inStock: true,
        deliveryOrPickup: 'Counter Pickup'
      },
      {
        pharmacyName: 'Netmeds',
        type: 'Online',
        priceINR: 508.40,
        discountPercent: 18,
        inStock: true,
        deliveryOrPickup: 'Express Courier'
      },
      {
        pharmacyName: 'Pradhan Mantri Jan Aushadhi Kendra',
        type: 'Government Generic',
        priceINR: 84.00,
        discountPercent: 86.4,
        inStock: true,
        deliveryOrPickup: 'Walk-in Kendra'
      },
      {
        pharmacyName: 'Modern Chemist (Neighborhood)',
        type: 'Neighborhood',
        priceINR: 620.00,
        discountPercent: 0,
        inStock: true,
        deliveryOrPickup: 'Counter Sale'
      }
    ],
    genericAlternative: {
      genericName: 'Jan Aushadhi Sitagliptin Tablets 100mg',
      manufacturer: 'BPPI / Glenmark Pharma Generic Facility',
      janAushadhiPriceINR: 84.00,
      savingsPercent: 86.4,
      bioequivalentApproved: true,
      licenseVerification: 'CDSCO/DIAB-4410-VERIFIED'
    },
    nearbyPharmacies: [
      {
        name: 'Jan Aushadhi Kendra #108',
        address: 'Collectorate Road, Next to Post Office',
        distanceKm: 0.6,
        priceINR: 84.00,
        stockStatus: 'In Stock',
        phone: '+91 94310 55667'
      },
      {
        name: 'Tata 1mg Pharmacy Store',
        address: 'Fraser Road Commercial Hub',
        distanceKm: 1.8,
        priceINR: 496.00,
        stockStatus: 'In Stock',
        phone: '+91 98350 33221'
      }
    ]
  },
  {
    id: 'med-pan-d',
    brandName: 'Pan-D Capsule (Pantoprazole + Domperidone SR)',
    genericMolecule: 'Pantoprazole (40mg) + Domperidone (30mg SR)',
    category: 'Gastrointestinal',
    dosage: 'Sustained Release Capsule',
    packSize: 'Strip of 15 Capsules',
    mrpMaxRetailINR: 239.00,
    pharmacyPrices: [
      {
        pharmacyName: 'Apollo Pharmacy',
        type: 'Retail Chain',
        priceINR: 215.10,
        discountPercent: 10,
        inStock: true,
        deliveryOrPickup: 'Instant In-Store'
      },
      {
        pharmacyName: 'Tata 1mg',
        type: 'Online',
        priceINR: 191.20,
        discountPercent: 20,
        inStock: true,
        deliveryOrPickup: 'Same Day'
      },
      {
        pharmacyName: 'MedPlus Health',
        type: 'Retail Chain',
        priceINR: 179.25,
        discountPercent: 25,
        inStock: true,
        deliveryOrPickup: 'Counter Pickup'
      },
      {
        pharmacyName: 'Netmeds',
        type: 'Online',
        priceINR: 195.90,
        discountPercent: 18,
        inStock: true,
        deliveryOrPickup: 'Next Day'
      },
      {
        pharmacyName: 'Pradhan Mantri Jan Aushadhi Kendra',
        type: 'Government Generic',
        priceINR: 42.00,
        discountPercent: 82.4,
        inStock: true,
        deliveryOrPickup: 'Walk-in Kendra'
      },
      {
        pharmacyName: 'Standard Chemists',
        type: 'Neighborhood',
        priceINR: 239.00,
        discountPercent: 0,
        inStock: true,
        deliveryOrPickup: 'Immediate Counter Sale'
      }
    ],
    genericAlternative: {
      genericName: 'Jan Aushadhi Pantoprazole & Domperidone SR',
      manufacturer: 'BPPI / Torrent Pharma Generic Line',
      janAushadhiPriceINR: 42.00,
      savingsPercent: 82.4,
      bioequivalentApproved: true,
      licenseVerification: 'CDSCO/GASTRO-7729-VERIFIED'
    },
    nearbyPharmacies: [
      {
        name: 'Jan Aushadhi Generic Store #412',
        address: 'Opp. Civil Hospital Gate 2, Station Road',
        distanceKm: 0.8,
        priceINR: 42.00,
        stockStatus: 'In Stock',
        phone: '+91 94310 11223'
      }
    ]
  },
  {
    id: 'med-telma-40',
    brandName: 'Telma 40 / Micardis (Telmisartan 40mg)',
    genericMolecule: 'Telmisartan (40mg)',
    category: 'Cardiovascular',
    dosage: '40 mg Tablet',
    packSize: 'Strip of 30 Tablets',
    mrpMaxRetailINR: 290.00,
    pharmacyPrices: [
      {
        pharmacyName: 'Apollo Pharmacy',
        type: 'Retail Chain',
        priceINR: 261.00,
        discountPercent: 10,
        inStock: true,
        deliveryOrPickup: 'In-Store'
      },
      {
        pharmacyName: 'Tata 1mg',
        type: 'Online',
        priceINR: 232.00,
        discountPercent: 20,
        inStock: true,
        deliveryOrPickup: 'Same Day Delivery'
      },
      {
        pharmacyName: 'MedPlus Health',
        type: 'Retail Chain',
        priceINR: 217.50,
        discountPercent: 25,
        inStock: true,
        deliveryOrPickup: 'Counter Pickup'
      },
      {
        pharmacyName: 'Netmeds',
        type: 'Online',
        priceINR: 237.80,
        discountPercent: 18,
        inStock: true,
        deliveryOrPickup: 'Standard 24h'
      },
      {
        pharmacyName: 'Pradhan Mantri Jan Aushadhi Kendra',
        type: 'Government Generic',
        priceINR: 35.00,
        discountPercent: 87.9,
        inStock: true,
        deliveryOrPickup: 'Walk-in Kendra'
      },
      {
        pharmacyName: 'Shree Krishna Medical',
        type: 'Neighborhood',
        priceINR: 290.00,
        discountPercent: 0,
        inStock: true,
        deliveryOrPickup: 'Immediate Counter'
      }
    ],
    genericAlternative: {
      genericName: 'Jan Aushadhi Telmisartan Tablets 40mg IP',
      manufacturer: 'BPPI / Micro Labs Certified Unit',
      janAushadhiPriceINR: 35.00,
      savingsPercent: 87.9,
      bioequivalentApproved: true,
      licenseVerification: 'CDSCO/CARDIO-8812-VERIFIED'
    },
    nearbyPharmacies: [
      {
        name: 'Jan Aushadhi Kendra #108',
        address: 'Collectorate Road, Next to Post Office',
        distanceKm: 0.6,
        priceINR: 35.00,
        stockStatus: 'In Stock',
        phone: '+91 94310 55667'
      }
    ]
  }
];
