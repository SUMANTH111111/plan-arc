import { text as en } from './en';

function mergeDeep(base, override) {
  if (!override || typeof override !== 'object') return base;
  const out = { ...base };
  for (const key of Object.keys(override)) {
    const bv = base[key];
    const ov = override[key];
    if (ov && typeof ov === 'object' && !Array.isArray(ov) && bv && typeof bv === 'object') {
      out[key] = mergeDeep(bv, ov);
    } else {
      out[key] = ov;
    }
  }
  return out;
}

const teOverrides = {
  common: {
    loading: 'లోడ్ అవుతోంది...',
    retry: 'మళ్లీ ప్రయత్నించండి',
    logout: 'లాగ్ అవుట్',
    loggingOut: 'లాగ్ అవుట్ అవుతోంది...',
  },
  roles: {
    user: 'ఇంటి నిర్మాణదారు',
    client: 'సేవా ప్రదాత',
    admin: 'అడ్మిన్',
  },
  nav: {
    home: 'హోమ్',
    design: 'డిజైన్',
    fix: 'రిపేర్',
    projects: 'ప్రాజెక్ట్',
    search: 'వెతకండి',
    requests: 'అభ్యర్థనలు',
    profile: 'ప్రొఫైల్',
  },
  services: {
    architect: 'ఆర్కిటెక్ట్',
    mason: 'మేస్త్రీ',
    electrician: 'ఎలక్ట్రీషియన్',
    plumber: 'ప్లంబర్',
  },
  home: {
    title: 'ఈరోజు మీకు ఏమి కావాలి?',
    subtitle: 'ప్రారంభించడానికి ఒక విభాగాన్ని ఎంచుకోండి.',
    designCardTitle: 'నా ఇంటిని డిజైన్ చేయండి',
    designCardSubtitle: 'మీ ప్లాట్ ప్లాన్ చేయండి, ఇంటి ఆలోచనలు చూడండి, ఆర్కిటెక్ట్‌ను కనుగొనండి.',
    fixCardTitle: 'సమస్యను పరిష్కరించండి',
    fixCardSubtitle: 'లీక్, పగుళ్లు లేదా విద్యుత్ సమస్యా? సరైన నిపుణుడిని కనుగొనండి.',
  },
  design: {
    title: 'నా ఇంటిని డిజైన్ చేయండి',
    subtitle: 'మీ ప్లాట్ ప్లాన్ చేయండి, ఇంటి ఆలోచనలు చూడండి, ఆర్కిటెక్ట్‌ను కనుగొనండి.',
    plotTitle: 'ప్లాట్ ప్లానర్',
    plotHint: 'ప్లాట్ విస్తీర్ణం మరియు గదుల కొలతలు (AI లేకుండానే పని చేస్తుంది).',
    widthLabel: 'వెడల్పు (అడుగులు)',
    lengthLabel: 'పొడవు (అడుగులు)',
    floorsLabel: 'అంతస్తులు',
    bedroomsLabel: 'బెడ్‌రూమ్‌లు',
    explainLangLabel: 'వివరణ భాష',
    explainButton: 'నా ప్లాన్‌ను వివరించండి (AI)',
    explainingButton: 'వివరిస్తోంది...',
    aiBadge: 'AI సూచన, దయచేసి నిర్ధారించుకోండి',
    topArchitects: 'ఈ ప్లాన్‌కు ఉత్తమ ఆర్కిటెక్ట్‌లు:',
    conceptPlansTitle: 'ఇంటి ఉదాహరణలు',
    findTitle: 'నిపుణుడిని కనుగొనండి',
    findArchitect: 'ఆర్కిటెక్ట్‌ను కనుగొనండి',
    findMason: 'మేస్త్రీని కనుగొనండి',
  },
  fix: {
    title: 'సమస్యను పరిష్కరించండి',
    subtitle: 'లీక్, పగుళ్లు లేదా విద్యుత్ సమస్యా? సరైన నిపుణుడిని కనుగొనండి.',
    snapTitle: 'ఫోటో తీసి కనుగొనండి (AI)',
    snapHint: 'సరైన నిపుణుడిని కనుగొనడానికి సమస్య ఫోటోను అప్‌లోడ్ చేయండి లేదా తీయండి.',
    safetyWarning:
      'భద్రతా హెచ్చరిక: గ్యాస్, మంటలు, కాలిన వాసన లేదా భవనం కూలిపోయే ప్రమాదం కనిపిస్తే వెంటనే ఆ ప్రాంతం నుండి బయటకు వెళ్లి అత్యవసర సేవలను సంప్రదించండి.',
    cameraButton: 'కెమెరాతో ఫోటో తీయండి',
    captureButton: 'ఫోటో తీయి',
    cancelCamera: 'రద్దు',
    analyzeButton: 'ఫోటోను విశ్లేషించండి (AI)',
    analyzingButton: 'విశ్లేషిస్తోంది...',
    findProvidersButton: 'ఆమోదించిన నిపుణులను చూడండి',
    manualTitle: 'లేదా నేరుగా సేవను ఎంచుకోండి',
    manualHint: 'AI లేకుండానే వెంటనే నిపుణులను చూడండి.',
  },
  projects: {
    title: 'నా ప్రాజెక్ట్',
    subtitle: 'దశలు, డైరీ, ప్రైవేట్ ఫోటోలు మరియు బడ్జెట్ ఖర్చులను ట్రాక్ చేయండి.',
    createTitle: 'కొత్త ప్రాజెక్ట్ సృష్టించండి',
    createButton: 'ప్రాజెక్ట్ సృష్టించు',
    materialTitle: 'మెటీరియల్ అంచనా',
    approxBadge: 'సుమారు అంచనా',
  },
  search: {
    title: 'నిపుణులను కనుగొనండి',
    callButton: 'కాల్',
    whatsappButton: 'వాట్సాప్',
    requestButton: 'అభ్యర్థన పంపండి',
    noRatings: 'ఇంకా రేటింగ్‌లు లేవు',
  },
};

const taOverrides = {
  common: {
    loading: 'ஏற்றப்படுகிறது...',
    retry: 'மீண்டும் முயற்சிக்கவும்',
    logout: 'வெளியேறு',
    loggingOut: 'வெளியேறுகிறது...',
  },
  roles: {
    user: 'வீடு கட்டுபவர்',
    client: 'சேவை வழங்குநர்',
    admin: 'நிர்வாகி',
  },
  nav: {
    home: 'முகப்பு',
    design: 'வடிவமைப்பு',
    fix: 'பழுது',
    projects: 'திட்டம்',
    search: 'தேடு',
    requests: 'கோரிக்கைகள்',
    profile: 'சுயவிவரம்',
  },
  services: {
    architect: 'கட்டிடக் கலைஞர்',
    mason: 'கொத்தனார்',
    electrician: 'எலக்ட்ரீஷியன்',
    plumber: 'பிளம்பர்',
  },
  home: {
    title: 'இன்று உங்களுக்கு என்ன தேவை?',
    subtitle: 'தொடங்க ஒரு பிரிவைத் தேர்ந்தெடுக்கவும்.',
    designCardTitle: 'என் வீட்டை வடிவமைக்க',
    designCardSubtitle: 'மனையைத் திட்டமிடுங்கள், வீட்டு யோசனைகளைப் பாருங்கள், கலைஞரைக் கண்டறியுங்கள்.',
    fixCardTitle: 'சிக்கலைச் சரிசெய்ய',
    fixCardSubtitle: 'கசிவு, விரிசல் அல்லது மின் சிக்கலா? சரியான நிபுணரைக் கண்டறியுங்கள்.',
  },
  design: {
    title: 'என் வீட்டை வடிவமைக்க',
    subtitle: 'மனையைத் திட்டமிடுங்கள், வீட்டு யோசனைகளைப் பாருங்கள், கலைஞரைக் கண்டறியுங்கள்.',
    plotTitle: 'மனை திட்டமிடுபவர்',
    plotHint: 'மனை பரப்பளவு மற்றும் அறை அளவுகள் (AI இல்லாமலும் வேலை செய்யும்).',
    widthLabel: 'அகலம் (அடி)',
    lengthLabel: 'நீளம் (அடி)',
    floorsLabel: 'தளங்கள்',
    bedroomsLabel: 'படுக்கையறைகள்',
    explainLangLabel: 'விளக்க மொழி',
    explainButton: 'என் திட்டத்தை விளக்கு (AI)',
    explainingButton: 'விளக்குகிறது...',
    aiBadge: 'AI பரிந்துரை, சரிபார்க்கவும்',
    topArchitects: 'இந்தத் திட்டத்திற்கான சிறந்த கட்டிடக் கலைஞர்கள்:',
    conceptPlansTitle: 'வீட்டு மாதிரி யோசனைகள்',
    findTitle: 'நிபுணரைக் கண்டறியவும்',
    findArchitect: 'கட்டிடக் கலைஞரைக் கண்டறியவும்',
    findMason: 'கொத்தனாரைக் கண்டறியவும்',
  },
  fix: {
    title: 'சிக்கலைச் சரிசெய்ய',
    subtitle: 'கசிவு, விரிசல் அல்லது மின் சிக்கலா? சரியான நிபுணரைக் கண்டறியுங்கள்.',
    snapTitle: 'புகைப்படம் எடுத்து கண்டறி (AI)',
    snapHint: 'சரியான நிபுணரைக் கண்டறிய பிரச்சனையின் புகைப்படத்தை பதிவேற்றவும் அல்லது எடுக்கவும்.',
    safetyWarning:
      'பாதுகாப்பு எச்சரிக்கை: எரிவாயு, தீப்பொறி, எரிந்த வாசனை அல்லது இடிந்து விழும் ஆபத்து இருந்தால் உடனடியாக வெளியேறி அவசர சேவைகளை அழைக்கவும்.',
    cameraButton: 'கேமரா மூலம் படம் எடு',
    captureButton: 'படம் எடு',
    cancelCamera: 'ரத்து',
    analyzeButton: 'படத்தை ஆய்வு செய் (AI)',
    analyzingButton: 'ஆய்வு செய்கிறது...',
    findProvidersButton: 'அங்கீகரிக்கப்பட்ட நிபுணர்களைக் காண்',
    manualTitle: 'அல்லது நேரடியாக சேவையைத் தேர்ந்தெடுங்கள்',
    manualHint: 'AI இல்லாமல் உடனடியாக நிபுணர்களைப் பாருங்கள்.',
  },
  projects: {
    title: 'என் திட்டம்',
    subtitle: 'நிலைகளை, நாட்குறிப்பை, தனிப்பட்ட படங்களை மற்றும் செலவுகளைக் கண்காணிக்கவும்.',
    createTitle: 'புதிய திட்டத்தை உருவாக்கு',
    createButton: 'திட்டத்தை உருவாக்கு',
    materialTitle: 'பொருள் மதிப்பீடு',
    approxBadge: 'தோராய மதிப்பீடு',
  },
  search: {
    title: 'நிபுணர்களைக் கண்டறியவும்',
    callButton: 'அழை',
    whatsappButton: 'வாட்ஸ்அப்',
    requestButton: 'கோரிக்கை அனுப்பு',
    noRatings: 'இன்னும் மதிப்பீடுகள் இல்லை',
  },
};

export const translations = {
  en: mergeDeep(en, {
    nav: { projects: 'Projects' },
    projects: {
      title: 'My Project',
      subtitle: 'Track stages, diary notes, private photos, and expenses against your budget.',
      createTitle: 'Create a project',
      createButton: 'Create Project',
      materialTitle: 'Material Estimate',
      approxBadge: 'Approximate estimate',
    },
  }),
  te: mergeDeep(en, teOverrides),
  ta: mergeDeep(en, taOverrides),
};
