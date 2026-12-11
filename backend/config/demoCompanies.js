export const DEMO_COMPANIES = [
  {
    demoKey: 'apex-manufacturing',
    name: 'Apex Precision Manufacturing (Demo)',
    website: 'https://apex-demo.marketpulse.example',
    industry: 'Manufacturing',
    location: 'Pune, India',
    employeeCount: 320,
    annualRevenue: 18500000,
    companySize: 'Medium',
    status: 'Prospect',
  },
  {
    demoKey: 'lumina-jewels',
    name: 'Lumina Fine Jewels (Demo)',
    website: 'https://lumina-demo.marketpulse.example',
    industry: 'Jewellery',
    location: 'Mumbai, India',
    employeeCount: 640,
    annualRevenue: 42000000,
    companySize: 'Large',
    status: 'Prospect',
  },
  {
    demoKey: 'veridian-logistics',
    name: 'Veridian Freight Systems (Demo)',
    website: 'https://veridian-demo.marketpulse.example',
    industry: 'Logistics',
    location: 'Bengaluru, India',
    employeeCount: 210,
    annualRevenue: 12000000,
    companySize: 'Medium',
    status: 'Prospect',
  },
  {
    demoKey: 'aurora-medtech',
    name: 'Aurora MedTech Solutions (Demo)',
    website: 'https://aurora-demo.marketpulse.example',
    industry: 'Healthcare',
    location: 'Hyderabad, India',
    employeeCount: 95,
    annualRevenue: 5400000,
    companySize: 'Small',
    status: 'Prospect',
  },
];

export function getDemoCompanySpecByKey(demoKey) {
  if (typeof demoKey !== 'string') {
    return null;
  }
  const normalized = demoKey.trim().toLowerCase();
  return DEMO_COMPANIES.find((item) => item.demoKey === normalized) || null;
}

export function getDemoCompanySpecByName(name) {
  if (typeof name !== 'string') {
    return null;
  }
  const normalized = name.trim().toLowerCase();
  return (
    DEMO_COMPANIES.find((item) => item.name.toLowerCase() === normalized) || null
  );
}
