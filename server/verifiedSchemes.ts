export const VERIFIED_PORTALS = [
  {
    name: 'myScheme (National Scheme Discovery Portal)',
    url: 'https://www.myscheme.gov.in/',
    scope: 'Central & State government schemes across education, agriculture, health, and social welfare.',
  },
  {
    name: 'National Scholarship Portal (NSP)',
    url: 'https://scholarships.gov.in/',
    scope: 'Central sector, UGC, AICTE, and state-linked scholarships for school, college, and university students.',
  },
  {
    name: 'PM-KISAN Portal',
    url: 'https://pmkisan.gov.in/',
    scope: 'Pradhan Mantri Kisan Samman Nidhi — income support, e-KYC, beneficiary status, and registration for eligible farmer families.',
  },
  {
    name: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
    url: 'https://pmfby.gov.in/',
    scope: 'Crop insurance scheme protecting farmers against crop loss due to natural calamities, pests, or diseases.',
  },
  {
    name: 'Soil Health Card & Farmer Welfare Portal',
    url: 'https://soilhealth.dac.gov.in/',
    scope: 'Soil testing and nutrient management guidance for farmers under Ministry of Agriculture & Farmers Welfare.',
  },
  {
    name: 'AICTE Scholarships (Pragati, Saksham, Swanath)',
    url: 'https://www.aicte-india.org/schemes/students-development-schemes',
    scope: 'Scholarships for technical education students (applied via National Scholarship Portal).',
  },
] as const;

export const VERIFIED_SCHEME_REFERENCE = `
VERIFIED BASELINE PORTALS & CORE FACTS (Use strictly verified facts; advise checking official portals for current-year deadlines and state-specific rules):

1. Official Core Portals:
- myScheme (All Central & State Schemes): https://www.myscheme.gov.in/
- National Scholarship Portal (NSP): https://scholarships.gov.in/
- PM-KISAN Official Portal: https://pmkisan.gov.in/
- Pradhan Mantri Fasal Bima Yojana (PMFBY): https://pmfby.gov.in/
- Digital India / Farmer Welfare Ministry: https://agricoop.gov.in/

2. Key Verified Student Scholarships (via NSP - https://scholarships.gov.in/):
- Central Sector Scheme of Scholarship for College and University Students (PM-USP / CSSS):
  - Purpose: Financial support to meritorious students from economically weaker families for higher education (graduate/post-graduate).
  - Portal: https://scholarships.gov.in/ (Department of Higher Education, Ministry of Education).
  - Common documents typically needed on NSP: Aadhaar / One Time Registration (OTR), previous year marksheet, family income certificate, bank passbook seeded with Aadhaar (DBT), bonafide certificate from institute.
  - Note: Exact cut-offs, income ceiling, and yearly dates must be checked on https://scholarships.gov.in/ for the active academic cycle.
- Pre-Matric and Post-Matric Scholarships (SC / ST / OBC / Minorities / EBC / Students with Disabilities):
  - Purpose: Support school (Classes 1-10) and post-matric (Class 11 to PhD/college) students from eligible categories.
  - Portal: https://scholarships.gov.in/ (plus respective State Scholarship Portals depending on state, e.g., UP Scholarship, MahaDBT, SSP Karnataka, NSP).
  - Always ask which state the student lives in if state-specific portals apply.
- AICTE Pragati (for girl students in technical diploma/degree), Saksham (for differently-abled students in technical education), and Swanath Scholarship:
  - Applied via National Scholarship Portal (https://scholarships.gov.in/) with details on https://www.aicte-india.org/.
- State Scholarships: Many states run separate portals (e.g., scholarship.up.gov.in, mahadbt.maharashtra.gov.in, ssp.postmatric.karnataka.gov.in, scholarships.punjab.gov.in). Always ask for the student's state before giving state-specific rules.

3. Key Verified Farmer Schemes:
- PM-KISAN (Pradhan Mantri Kisan Samman Nidhi):
  - Purpose: Direct income support to landholding farmer families to help with agricultural and domestic needs.
  - Benefit: Rs 6,000 per year, paid in three equal installments of Rs 2,000 every four months directly into Aadhaar-linked bank accounts (DBT).
  - Eligibility: Landholding farmer families (husband, wife, and minor children) owning cultivable land as per state/UT land records, subject to official exclusion criteria (e.g., institutional landholders, income tax payers, constitutional post holders, certain serving/retired officials).
  - Mandatory requirement: e-KYC and Aadhaar-seeded bank account, plus verified land records.
  - Checking payment/beneficiary status: Visit https://pmkisan.gov.in/ -> "Know Your Status" (Beneficiary Status), enter registration number and captcha/OTP.
  - Official Website: https://pmkisan.gov.in/
- Pradhan Mantri Fasal Bima Yojana (PMFBY):
  - Purpose: Crop insurance against non-preventable natural risks (drought, flood, hailstorm, pests) from pre-sowing to post-harvest.
  - Official Website: https://pmfby.gov.in/
- Kisan Credit Card (KCC):
  - Purpose: Timely, affordable short-term institutional credit for crop cultivation, post-harvest expenses, and allied activities (dairy, fisheries, animal husbandry).
  - Applied via commercial banks, cooperative banks, RRBs, or Common Service Centres (CSCs) / https://www.myscheme.gov.in/.
- Pradhan Mantri Krishi Sinchayee Yojana (PMKSY) & Soil Health Card:
  - Micro-irrigation support ("Per Drop More Crop") and soil nutrient testing via state agriculture departments and https://soilhealth.dac.gov.in/.
`;
