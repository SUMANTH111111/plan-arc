// All visible text lives here so Telugu and Tamil files can be added later.
export const text = {
  appName: 'PLAN ARC',
  tagline: 'Find trusted home-building professionals near you.',

  common: {
    loading: 'Loading...',
    retry: 'Try again',
    logout: 'Log out',
    loggingOut: 'Logging out...',
    genericError: 'Something went wrong. Please try again.',
    missingEnv:
      'App configuration is missing. Please check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
  },

  roles: {
    user: 'Home Builder',
    client: 'Service Provider',
    admin: 'Admin',
  },

  auth: {
    loginTitle: 'Log in',
    signupTitle: 'Create account',
    loginTab: 'Log in',
    signupTab: 'Sign up',
    fullNameLabel: 'Full name',
    fullNamePlaceholder: 'e.g. Ravi Kumar',
    phoneLabel: 'Mobile number (10 digits)',
    phonePlaceholder: 'e.g. 9876543210',
    phoneHint: 'Indian mobile number starting with 6, 7, 8, or 9.',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 6 characters',
    roleLabel: 'I am signing up as',
    roleUser: 'Home Builder',
    roleUserHint: 'I need an architect, mason, electrician, or plumber.',
    roleClient: 'Service Provider',
    roleClientHint: 'I offer building services and want clients to call me.',
    loginButton: 'Log in',
    loggingIn: 'Logging in...',
    signupButton: 'Create account',
    signingUp: 'Creating account...',
    switchToSignup: 'New here? Create an account',
    switchToLogin: 'Already have an account? Log in',
    checkEmail:
      'Account created! Please check your email to confirm your account, then log in.',
    validation: {
      nameRequired: 'Please enter your full name.',
      phoneInvalid: 'Please enter a valid 10-digit Indian mobile number.',
      emailRequired: 'Please enter a valid email address.',
      passwordTooShort: 'Password must be at least 6 characters.',
      roleInvalid: 'Please select how you want to sign up.',
    },
  },

  profile: {
    loading: 'Loading your account...',
    loadError: 'Could not load your account profile.',
    notFoundTitle: 'Profile not found',
    notFoundBody:
      'Your login worked, but your profile row is missing. Please try again or contact support.',
    unknownRole: 'Your account has an unknown role.',
  },

  landing: {
    heroTitle: 'Plan your home. Find the right people.',
    heroSubtitle:
      'PLAN ARC is built for families building a home in Indian towns. Explore practical concept house plans for standard plot sizes, then log in to view full room layouts and connect directly with admin-approved architects, masons, electricians, and plumbers near you.',
    featuresHeading: 'What you can do on PLAN ARC',
    features: [
      {
        title: 'Concept Plot Plans',
        body: 'Browse practical layouts for 20×30, 30×40, 30×50, and 40×60 ft Indian plots.',
      },
      {
        title: 'Verified Local Pros',
        body: 'Every architect, mason, electrician, and plumber is reviewed by an admin before appearing.',
      },
      {
        title: 'Search by Town',
        body: 'Filter professionals by service type and town name in seconds.',
      },
      {
        title: 'One-Tap Call & WhatsApp',
        body: 'Reach providers directly on their +91 mobile number without middlemen.',
      },
    ],
    loginCta: 'Log in',
    signupCta: 'Sign up',
    plansHeading: 'Recommended Concept Plans',
    plansSubheading: 'Tap any plan to log in and view the full layout.',
    viewPlanCta: 'Log in to view plan',
  },

  planDetail: {
    backToHome: 'Back to Home',
    conceptBadge: 'Sample Concept Plan',
    disclaimer:
      'Approximate layout only. Setbacks, road width, and local approvals vary — confirm with a qualified architect.',
    roomsHeading: 'Suggested Room Sizes',
    talkToArchitect: 'Find an Architect',
    notFoundTitle: 'Plan not found',
    notFoundBody: 'This sample plan could not be found.',
  },

  nav: {
    home: 'Home',
    search: 'Search',
    requests: 'Requests',
    profile: 'Profile',
  },

  home: {
    title: 'Build your home',
    subtitle: 'Tap any part of the house blueprint or choose a service below.',
    blueprintHint: 'Tap a part to find professionals',
    parts: {
      architect: 'Drawing board',
      mason: 'Walls',
      electrician: 'Wiring',
      plumber: 'Pipes',
    },
    browseAll: 'Browse all providers',
  },

  services: {
    architect: 'Architect',
    mason: 'Mason',
    electrician: 'Electrician',
    plumber: 'Plumber',
  },

  provider: {
    title: 'Provider Profile',
    loading: 'Loading your provider profile...',
    loadError: 'Could not load your provider profile.',
    emptyNotice:
      'You have not created your provider profile yet. Fill out the form below to get started.',
    statusLabel: 'Status',
    statusPending: 'Pending',
    statusApproved: 'Approved',
    statusPendingHint:
      'Waiting for admin approval. Home builders cannot see your profile yet.',
    statusApprovedHint:
      'Your profile is approved. Home builders can find and contact you.',
    contactInfoNote: 'Home builders will contact you using:',
    serviceLabel: 'Service',
    servicePlaceholder: 'Select your service',
    townLabel: 'Town or city',
    townPlaceholder: 'e.g. Vijayawada',
    aboutLabel: 'About your work (optional)',
    aboutPlaceholder: 'Share your experience or the kind of work you do.',
    availableLabel: 'Available today',
    availableHint: 'Turn this on when you are free to take new calls today.',
    createButton: 'Create profile',
    saveButton: 'Save changes',
    savingButton: 'Saving...',
    savedMessage: 'Provider profile saved.',
    validation: {
      serviceRequired: 'Please select a service.',
      townRequired: 'Please enter your town or city.',
    },
  },

  search: {
    title: 'Find Providers',
    loading: 'Loading approved providers...',
    loadError: 'Could not load providers.',
    serviceLabel: 'Service',
    allServices: 'All services',
    townLabel: 'Town or city',
    townPlaceholder: 'Search by town (e.g. Ongole)',
    availableOnlyLabel: 'Available today only',
    availableBadge: 'Available today',
    clearFilters: 'Clear filters',
    emptyAllTitle: 'No providers yet',
    emptyAllBody:
      'There are no approved providers yet. Please check back soon.',
    emptyFilteredTitle: 'No matches found',
    emptyFilteredBody:
      'Try another service or town name.',
    resultCountOne: '1 provider found',
    resultCountMany: '{count} providers found',
    unnamedProvider: 'Provider',
    callButton: 'Call',
    whatsappButton: 'WhatsApp',
    requestButton: 'Send Request',
    requestPlaceholder: 'Describe your work (e.g. 30x40 house wiring in Ongole)',
    requestSubmit: 'Submit Request',
    requestSubmitting: 'Sending...',
    requestShareNotice:
      'Your name and mobile number will be shared with this provider.',
    requestSent: 'Request sent! Check the Requests tab for updates.',
    requestRequired: 'Please describe what work you need.',
    noPhone: 'Phone number unavailable',
  },

  requests: {
    titleUser: 'My Requests',
    titleClient: 'Incoming Requests',
    loading: 'Loading requests...',
    loadError: 'Could not load requests.',
    emptyUserTitle: 'No requests yet',
    emptyUserBody: 'Find a provider in Search and tap Send Request.',
    emptyClientTitle: 'No incoming requests',
    emptyClientBody: 'When home builders send you a request, it will appear here.',
    status: {
      sent: 'Sent',
      accepted: 'Accepted',
      done: 'Done',
      cancelled: 'Cancelled',
    },
    acceptButton: 'Accept',
    doneButton: 'Mark Done',
    cancelButton: 'Cancel',
    updating: 'Updating...',
    senderUnknown: 'Home Builder',
  },

  admin: {
    title: 'Admin Dashboard',
    loading: 'Loading providers and tap counts...',
    loadError: 'Could not load admin data.',
    updateError: 'Could not update approval status.',
    emptyTitle: 'No providers yet',
    emptyBody: 'Service providers will appear here once they create a profile.',
    statusPending: 'Pending',
    statusApproved: 'Approved',
    callsLabel: 'Calls',
    whatsappLabel: 'WhatsApp',
    totalLabel: 'Total taps',
    approveButton: 'Approve',
    unapproveButton: 'Unapprove',
    updatingButton: 'Updating...',
    unnamedProvider: 'Provider',
    providerCountOne: '1 provider',
    providerCountMany: '{count} providers',
  },
};
