// Sample medicine pictures drawn as SVG so the app can be tried without a real photo.
const createSampleSvgDataUrl = (type: string): string => {
  let svgString = '';
  if (type === 'augmentin') {
    svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
      <rect width="600" height="360" fill="#f1f5f9"/>
      <!-- Blister Pack -->
      <rect x="30" y="30" width="320" height="300" rx="18" fill="#e2e8f0" stroke="#94a3b8" stroke-width="3"/>
      <rect x="45" y="45" width="290" height="75" rx="8" fill="#0f766e"/>
      <text x="60" y="78" fill="#ffffff" font-family="sans-serif" font-weight="bold" font-size="22">AUGMENTIN 625 DUO</text>
      <text x="60" y="103" fill="#ccfbf1" font-family="sans-serif" font-size="13">Amoxicillin 500mg + Clavulanic Acid 125mg</text>
      <!-- Pills -->
      <rect x="65" y="145" width="65" height="32" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="155" y="145" width="65" height="32" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="245" y="145" width="65" height="32" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="65" y="205" width="65" height="32" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="155" y="205" width="65" height="32" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="245" y="205" width="65" height="32" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <text x="60" y="280" fill="#b91c1c" font-family="sans-serif" font-weight="bold" font-size="12">SCHEDULE H PRESCRIPTION DRUG</text>
      <text x="60" y="302" fill="#475569" font-family="sans-serif" font-size="12">Dosage: 1 Tab BD (Morning &amp; Night) after food x 5 days</text>
      <!-- Second Strip Pan-D -->
      <rect x="370" y="55" width="200" height="250" rx="16" fill="#fef3c7" stroke="#f59e0b" stroke-width="3"/>
      <rect x="382" y="70" width="176" height="60" rx="6" fill="#d97706"/>
      <text x="392" y="96" fill="#ffffff" font-family="sans-serif" font-weight="bold" font-size="20">PAN-D CAPSULES</text>
      <text x="392" y="116" fill="#fef3c7" font-family="sans-serif" font-size="11">Pantoprazole 40mg + Domperidone 30mg</text>
      <circle cx="425" cy="175" r="18" fill="#f97316"/>
      <circle cx="515" cy="175" r="18" fill="#f97316"/>
      <circle cx="425" cy="235" r="18" fill="#f97316"/>
      <circle cx="515" cy="235" r="18" fill="#f97316"/>
      <text x="388" y="285" fill="#92400e" font-family="sans-serif" font-weight="bold" font-size="11">Take 1 Cap OD Before Breakfast</text>
    </svg>`;
  } else if (type === 'cardiac') {
    svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
      <rect width="600" height="360" fill="#fffbeb"/>
      <rect x="25" y="20" width="550" height="320" rx="12" fill="#ffffff" stroke="#d1d5db" stroke-width="2"/>
      <text x="45" y="55" fill="#0f766e" font-family="sans-serif" font-weight="bold" font-size="20">Dr. R. K. Sharma, MD (Cardiology)</text>
      <text x="45" y="76" fill="#64748b" font-family="sans-serif" font-size="12">Heart &amp; Vascular Care Clinic • Reg No: MMC-49201</text>
      <line x1="45" y1="90" x2="555" y2="90" stroke="#cbd5e1" stroke-width="2"/>
      <text x="45" y="122" fill="#1e293b" font-family="serif" font-style="italic" font-weight="bold" font-size="24">Rx</text>
      <text x="85" y="140" fill="#1e3a8a" font-family="cursive, sans-serif" font-size="18">1. Tab. Ecosprin AV 75/10  ----- 0 - 0 - 1 (After Dinner)</text>
      <text x="85" y="178" fill="#1e3a8a" font-family="cursive, sans-serif" font-size="18">2. Tab. Telma 40 mg        ----- 1 - 0 - 0 (Morning)</text>
      <text x="85" y="216" fill="#1e3a8a" font-family="cursive, sans-serif" font-size="18">3. Tab. Metolar XR 25 mg   ----- 1 - 0 - 0 (Morning)</text>
      <line x1="45" y1="248" x2="555" y2="248" stroke="#e2e8f0" stroke-width="1.5"/>
      <text x="45" y="276" fill="#b91c1c" font-family="sans-serif" font-weight="bold" font-size="13">Note: Avoid NSAIDs / painkillers like Ibuprofen. Monitor BP weekly.</text>
      <text x="45" y="305" fill="#475569" font-family="sans-serif" font-size="12">Continue all medicines for 30 days. Follow up with Lipid Profile.</text>
    </svg>`;
  } else {
    svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
      <rect width="600" height="360" fill="#ecfeff"/>
      <rect x="60" y="30" width="210" height="300" rx="20" fill="#ffffff" stroke="#06b6d4" stroke-width="3"/>
      <rect x="115" y="15" width="100" height="25" rx="6" fill="#0891b2"/>
      <rect x="75" y="65" width="180" height="75" rx="10" fill="#f43f5e"/>
      <text x="88" y="98" fill="#ffffff" font-family="sans-serif" font-weight="bold" font-size="20">CALPOL 250</text>
      <text x="88" y="122" fill="#ffe4e6" font-family="sans-serif" font-size="12">Paracetamol Paediatric Oral Susp.</text>
      <text x="85" y="175" fill="#0f172a" font-family="sans-serif" font-weight="bold" font-size="14">Strength: 250 mg / 5 ml</text>
      <text x="85" y="205" fill="#334155" font-family="sans-serif" font-size="13">• Shake well before use</text>
      <text x="85" y="230" fill="#334155" font-family="sans-serif" font-size="13">• Strawberry Flavour</text>
      <text x="85" y="265" fill="#be123c" font-family="sans-serif" font-weight="bold" font-size="12">Do not exceed 4 doses in 24h</text>
      <rect x="300" y="50" width="260" height="260" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <text x="320" y="90" fill="#0f766e" font-family="sans-serif" font-weight="bold" font-size="18">Pediatrician Note</text>
      <text x="320" y="125" fill="#1e293b" font-family="sans-serif" font-size="14">Child Weight: 16 kg</text>
      <text x="320" y="155" fill="#1e293b" font-family="sans-serif" font-weight="bold" font-size="15">Give 5 ml SOS for Fever &gt; 100°F</text>
      <text x="320" y="185" fill="#475569" font-family="sans-serif" font-size="13">Minimum gap of 6 hours between</text>
      <text x="320" y="205" fill="#475569" font-family="sans-serif" font-size="13">two doses. Keep hydrated.</text>
    </svg>`;
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
};

export const SAMPLE_PRESETS = [
  {
    id: 'augmentin',
    title: 'Augmentin 625 Duo + Pan-D',
    subtitle: 'Antibiotic & Acidity Strip',
    prompt: 'Explain how and when to take these two medicines safely, and check if they interact.',
    image: createSampleSvgDataUrl('augmentin')
  },
  {
    id: 'cardiac',
    title: 'Handwritten Cardiac Rx',
    subtitle: 'Ecosprin AV, Telma 40, Metolar',
    prompt: 'Decode this handwritten heart prescription, explain the timing, and warn about painkillers.',
    image: createSampleSvgDataUrl('cardiac')
  },
  {
    id: 'pediatric',
    title: 'Pediatric Fever Syrup',
    subtitle: 'Calpol 250mg Suspension',
    prompt: 'How much syrup should I give for fever and what is the safe gap between doses?',
    image: createSampleSvgDataUrl('pediatric')
  }
];
