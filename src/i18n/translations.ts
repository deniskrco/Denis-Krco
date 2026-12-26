import type { SpotStatus } from '../types/parking';

export type AppLanguage = 'sr' | 'en';

export interface TranslationDictionary {
  meta: {
    title: string;
    description: string;
  };
  header: {
    brand: string;
    tapToDrop: string;
    expires45: string;
    liveUpdates: string;
    signIn: string;
    signOut: string;
    signInCancelled: string;
    langToggleAria: string;
  };
  offline: {
    banner: string;
  };
  pwa: {
    installApp: string;
    iosTitle: string;
    closeAria: string;
    iosStep1Pre: string;
    iosShare: string;
    iosStep1Post: string;
    iosStep2Pre: string;
    iosAddHome: string;
    gotIt: string;
    bannerTitle: string;
    bannerSubtitle: string;
    installAppFull: string;
    addToScreenBtn: string;
    dismissAria: string;
    iosTooltipSteps: string;
  };
  statusLabels: Record<SpotStatus, string>;
  pinLabels: {
    free: string;
    availableCompact: string;
    freeParkingCompact: string;
    taken: string;
    stop: string;
    noParkingShort: string;
    roadworksShort: string;
    policeShort: string;
    full: string;
    freeCount: (available: number, capacity: number) => string;
    privateFree: string;
    privateTaken: string;
    accessible: string;
  };
  time: {
    justNow: string;
    minutesAgo: (mins: number) => string;
    hoursAgo: (hrs: number) => string;
    daysAgo: (days: number) => string;
    updatedLabel: (elapsed: string) => string;
    remaining: (duration: string) => string;
    parkedAgo: (elapsed: string) => string;
  };
  map: {
    sidebarTitle: string;
    activeCount: (count: number) => string;
    filtersAria: string;
    filtersMobileAria: string;
    filters: {
      all: string;
      free: string;
      freeParking: string;
      venues: string;
      private: string;
      alerts: string;
    };
    legend: {
      free45: string;
      alwaysFree: string;
      venues: string;
      private: string;
      doNotPark: string;
      noParking: string;
      roadworks24h: string;
      police60m: string;
    };
    layerLegend: {
      ariaLabel: string;
      openBtn: string;
      closeAria: string;
      parkingLabel: string;
      busesLabel: string;
      taxisLabel: string;
      policeLabel: string;
      toggleAria: (label: string, visible: boolean) => string;
    };
    routePreview: {
      ariaLabel: string;
      fromUser: string;
      fromCenter: string;
      approxTime: (mins: number) => string;
      closeAria: string;
      outOfBoundsNotice: string;
    };
    loading: string;
    emptyTitle: {
      alerts: string;
      freeParking: string;
      venues: string;
      private: string;
      default: string;
    };
    emptySubtitle: string;
    markHereBtn: string;
    desktopHint: string;
    recenterAria: string;
    sourceTapped: string;
    sourceGps: string;
    sourceCenter: string;
    gpsUnavailable: string;
    gpsDenied: string;
    gpsCarUnavailable: string;
    gpsCarDenied: string;
    openStreetFallback: string;
    alwaysFreeFallback: string;
    car: {
      saveBtn: string;
      myCarBtn: string;
      saving: string;
      title: string;
      closeAria: string;
      navigateBtn: string;
      removeBtn: string;
      savedToast: string;
      removedToast: string;
      plateLabel: string;
      platePlaceholder: string;
      savePlateBtn: string;
      plateHelper: string;
      sosActiveBadge: string;
      addAnotherPlateBtn: string;
      cancelAddPlateBtn: string;
      plateSavedToast: (plate: string) => string;
      removePlateAria: (plate: string) => string;
    };
    toasts: {
      created: Record<SpotStatus, string>;
      confirmedRoadworks: string;
      confirmedPolice: string;
      confirmedAlert: string;
      confirmedVenue: string;
      confirmedPrivate: string;
      confirmedAlwaysFree: string;
      confirmedFreeNow: string;
      venueReportedTaken: (available: number, capacity: number) => string;
      alertResolved: string;
      markedTaken: string;
      venueFullToast: string;
      venueUpdatedToast: (available: number, capacity: number) => string;
      offerUpdated: string;
      offerRemoved: string;
        privateFreeToast: string;
        privateTakenToast: string;
        spotDeletedToast: string;
        adminUpdatedSpot: string;
        adminDeletedSpot: string;
      };
      errors: {
        savePin: string;
        confirmPin: string;
        updatePin: string;
        updateVenueCount: string;
        updateOffer: string;
        updatePrivateStatus: string;
        deleteSpot: string;
        adminUpdateFailed: string;
        adminDeleteFailed: string;
      };
    };
  createSheet: {
    titleAlert: string;
    titleVenue: string;
    titlePrivate: string;
    titleTaken: string;
    titleFree: string;
    closeAria: string;
    voiceTakenNotice: string;
    voiceBackToFree: string;
    verifyGpsLabel: string;
    verifyingGpsBtn: string;
    geofence: {
      checking: string;
      allowed: (distanceMeters: number, maxMeters: number) => string;
      tooFar: (distanceMeters: number, maxMeters: number) => string;
      requiredDenied: string;
      requiredUnavailable: string;
      requiredTimeout: string;
      requiredUnsupported: string;
      retryBtn: string;
    };
    groupParking: string;
    groupAlerts: string;
    options: {
      freeNowTitle: string;
      freeNowDesc: string;
      alwaysFreeTitle: string;
      alwaysFreeDesc: string;
      venueTitle: string;
      venueDesc: string;
      privateTitle: string;
      privateDesc: string;
      privateBadge: string;
      doNotParkTitle: string;
      doNotParkDesc: string;
      noParkingTitle: string;
      noParkingDesc: string;
      roadworksTitle: string;
      roadworksDesc: string;
      policeTitle: string;
      policeDesc: string;
    };
    privateInfoBanner: string;
    privateTitleLabel: string;
    privateTitlePlaceholder: string;
    privateDescLabel: string;
    privateDescPlaceholder: string;
    privatePinLabel: string;
    privatePinPlaceholder: string;
    privatePinHint: string;
    venueNameLabel: string;
    venueNamePlaceholder: string;
    venueCapacityLabel: string;
    venueAvailableLabel: string;
    venueQuickLabel: string;
    venueQuickPresetUnit: string;
    venueAvailableFull: string;
    venueAvailableSummary: (available: number, capacity: number) => string;
    venueAccessLabel: string;
    venueAccessPlaceholder: string;
    venuePinLabel: string;
    venuePinPlaceholder: string;
    venuePinHint: string;
    venueOfferLabel: string;
    venueOfferPlaceholder: string;
    venueOfferHint: string;
    standardTitleLabelAlert: string;
    standardTitleLabelSpot: string;
    standardTitlePlaceholderAlert: string;
    standardTitlePlaceholderSpot: string;
    standardDescLabelAlert: string;
    standardDescLabelSpot: string;
    standardDescPlaceholderAlert: string;
    standardDescPlaceholderSpot: string;
    quickNotes: {
      parking: string[];
      venue: string[];
      private: string[];
      alert: string[];
    };
    validation: {
      venueNameRequired: string;
      venuePinInvalid: string;
      privateDescRequired: string;
      privatePinRequired: string;
    };
    submit: {
      submitting: string;
      venue: string;
      private: string;
      alert: string;
      taken: string;
      freeParking: string;
      free: string;
    };
  };
  voice: {
    startBtn: string;
    listeningBtn: string;
    heardLabel: string;
    notRecognized: string;
    micDenied: string;
    genericError: string;
    micUnavailable: string;
  };
  pin: {
    defaultHeading: {
      freeNow: string;
      alwaysFree: string;
      disabledSpot: string;
      venue: string;
      private: string;
    };
    lockBtn: string;
    lockTitle: string;
    privateBadge: string;
    privateStatusFree: string;
    privateStatusTaken: string;
    venueLabel: string;
    venueFullBadge: (capacity: number) => string;
    venueAvailBadge: (available: number, capacity: number) => string;
    dailyOfferTitle: string;
    confirmationSingular: string;
    confirmationPlural: string;
    noAccessNotes: string;
    noDriverNotes: string;
    directions: string;
    ownerToggleTaken: string;
    ownerToggleFree: string;
    ownerDeleteBtn: string;
    ownerConfirmDelete: string;
    ownerCancelDelete: string;
    ownerInboxTitle: (count: number) => string;
    loadingMessages: string;
    noMessagesYet: string;
    yourReplyPrefix: string;
    replyEditPlaceholder: string;
    replyPlaceholder: string;
    replyBtn: string;
    driverFormTitle: string;
    nicknamePlaceholder: string;
    nicknameAria: string;
    messagePlaceholder: string;
    messageAria: string;
    messageSentSuccess: string;
    sendingBtn: string;
    sendBtn: string;
    myMessagesTitle: string;
    ownerReplyPrefix: string;
    waitingForReply: string;
    privatePinPrompt: string;
    venuePinPrompt: string;
    pinPlaceholder: string;
    privatePinAria: string;
    venuePinAria: string;
    unlockBtn: string;
    wrongPinError: string;
    minusOneFree: string;
    plusOneFree: string;
    fullZero: string;
    allFreeBtn: string;
    editOfferLabel: string;
    offerSaved: string;
    offerInputPlaceholder: string;
    saveOfferBtn: string;
    cooldownNotice: (mins: number) => string;
    confirmAccurateBtn: string;
    resolveAlertBtn: string;
    reportTakenBtn: string;
    takenDisabledBtn: string;
    fullDisabledBtn: string;
    userLocationTitle: string;
    newPinBadge: string;
    myCarMarkerTitle: string;
    myCarMarkerBadge: string;
  };
  hooks: {
    networkError: string;
    rateLimitError: string;
    cooldownError: (mins: number) => string;
    duplicateError: string;
    supabaseMissing: string;
    loadFailed: string;
    saveFailed: string;
    pinNotFound: string;
    confirmFailed: string;
    venueTakenFailed: string;
    updateFailed: string;
    venueCountFailed: string;
    offerFailed: string;
    privateToggleFailed: string;
    deleteFailed: string;
    msgValidation: string;
    msgLoadFailed: string;
    msgSendFailed: string;
    replyValidation: string;
    replyNotFound: string;
    replyFailed: string;
  };
  sos: {
    triggerBtn: string;
    triggerAria: string;
    modalTitle: string;
    closeAria: string;
    tabs: {
      send: string;
      myPlates: string;
    };
    sendTab: {
      privacyNote: string;
      plateLabel: string;
      platePlaceholder: string;
      formatHint: string;
      normalizedPreview: string;
      locationLabel: string;
      locationPlaceholder: string;
      presetsLabel: string;
      presets: string[];
      messageLabel: string;
      messagePlaceholder: string;
      charCount: (len: number, max: number) => string;
      submitBtn: string;
      submittingBtn: string;
      sentSuccessToast: string;
      validationPlate: string;
      validationMessage: string;
      sendFailed: string;
      activeTrackingTitle: string;
      clearTrackingAria: string;
      statusActive: string;
      statusAcknowledged: string;
      statusResolved: string;
      gpsNoticeWithTarget: (label: string) => string;
      gpsNoticeNoTarget: string;
      gpsCheckingBtn: string;
      gpsTooFarError: (distanceMeters: number) => string;
      gpsDeniedError: string;
      gpsTimeoutError: string;
      gpsUnavailableError: string;
      gpsUnsupportedError: string;
    };
    myPlatesTab: {
      privacyBadge: string;
      addLabel: string;
      addPlaceholder: string;
      formatHint: string;
      addBtn: string;
      limitReached: (max: number) => string;
      savedCount: (count: number, max: number) => string;
      emptyState: string;
      removeAria: (plate: string) => string;
      localHashPrefix: string;
      invalidPlate: string;
      duplicatePlate: string;
    };
    listener: {
      alertTitle: (plate: string) => string;
      comingIn2MinBtn: string;
      acknowledgedBadge: string;
      movedCarBtn: string;
      updatingBtn: string;
      closeBannerAria: string;
      updateFailed: string;
      proofRejected: string;
      proofMismatchWithActive: (activePlates: string, shortHash: string) => string;
      proofMismatchNoSaved: (shortHash: string) => string;
      globalToastTitle: string;
      thatsMyCarBtn: string;
      enterPlateLabel: string;
      enterPlatePlaceholder: string;
      cancelClaimBtn: string;
      invalidPlate: string;
      wrongPlateError: string;
      wrongPlateMismatch: (enteredPlate: string, shortHash: string) => string;
    };
  };
  howItWorks: {
    triggerBtn: string;
    triggerAria: string;
    modalTitle: string;
    modalSubtitle: string;
    closeAria: string;
    gotItBtn: string;
    tabs: {
      main: string;
      venues: string;
      private: string;
      privacy: string;
    };
    tabContent: {
      main: {
        heading: string;
        intro: string;
        bullets: Array<{ title: string; body: string }>;
      };
      venues: {
        heading: string;
        intro: string;
        bullets: Array<{ title: string; body: string }>;
      };
      private: {
        heading: string;
        intro: string;
        bullets: Array<{ title: string; body: string }>;
        disclaimerTitle: string;
        disclaimerBody: string;
      };
      privacy: {
        heading: string;
        intro: string;
        bullets: Array<{ title: string; body: string }>;
        trustNote: string;
      };
    };
  };
  admin: {
    triggerBtn: string;
    triggerAria: string;
    activeBadge: string;
    logoutBtn: string;
    modalTitle: string;
    modalSubtitle: string;
    closeAria: string;
    pinLabel: string;
    pinPlaceholder: string;
    unlockBtn: string;
    verifyingBtn: string;
    cancelBtn: string;
    invalidPinError: string;
    verifyFailedError: string;
    unlockedNotice: string;
    editBtn: string;
    editSpotHeading: string;
    fieldTitle: string;
    fieldStatus: string;
    fieldIsFree: string;
    fieldVenueName: string;
    fieldCapacity: string;
    fieldAvailable: string;
    fieldDescription: string;
    fieldAccessNote: string;
    fieldOffer: string;
    saveBtn: string;
    savingBtn: string;
    deleteBtn: string;
    deletingBtn: string;
    confirmPinDelete: string;
    confirmSosDelete: string;
    confirmBtn: string;
    cancelDeleteBtn: string;
    activeSosHeading: string;
    loadingSos: string;
    noActiveSos: string;
    sosDeletedToast: string;
    sosDeleteFailed: string;
  };
  notifications: {
    triggerBtn: string;
    triggerAria: string;
    panelTitle: string;
    panelSubtitle: string;
    closeAria: string;
    enableBtn: string;
    disableBtn: string;
    enablingBtn: string;
    statusOn: string;
    statusOff: string;
    statusBlocked: string;
    statusUnsupported: string;
    includeSpotsLabel: string;
    iosHintTitle: string;
    iosHintBody: string;
    sosTitleMatched: string;
    sosTitlePublic: string;
    sosPlateMatched: (plate: string) => string;
    sosPlateHash: (shortHash: string) => string;
    spotTitle: (statusLabel: string) => string;
    spotBodyFallback: string;
    testBtn: string;
    testTitle: string;
    testBody: string;
    testSentSw: string;
    testSentBrowser: string;
    testFailedNotEnabled: string;
    testFailedBlocked: string;
    testFailedUnsupported: string;
  };
  taxi: {
    triggerBtn: string;
    triggerAria: string;
    drawerTitle: string;
    drawerSubtitle: string;
    closeAria: string;
    showLayerLabel: string;
    hideLayerLabel: string;
    tabs: {
      nearest: string;
      driver: string;
    };
    nearest: {
      emptyTitle: string;
      emptyBody: string;
      enableGpsHint: string;
      locateMeBtn: string;
      countLabel: (count: number) => string;
      distanceUnknown: string;
      freshNow: string;
      freshCompactLive: string;
      freshMinsAgo: (mins: number) => string;
      callBtn: string;
      routeBtn: string;
      focusOnMapBtn: string;
      schemaMissingNotice: string;
      popupSubtitle: string;
      markerPrefix: string;
      legendLabel: string;
    };
    driver: {
      privacyNote: string;
      pinLabel: string;
      pinPlaceholder: string;
      codeLabel: string;
      codePlaceholder: string;
      associationLabel: string;
      associationPlaceholder: string;
      phoneLabel: string;
      phonePlaceholder: string;
      activateBtn: string;
      activatingBtn: string;
      refreshNowBtn: string;
      offlineBtn: string;
      goingOfflineBtn: string;
      liveBadge: string;
      refreshNote: string;
      lastSentLabel: string;
      pausedTabNote: string;
      validationPin: string;
      validationCode: string;
      validationPhone: string;
      invalidPinError: string;
      schemaMissingError: string;
      gpsUnavailableError: string;
      gpsDeniedError: string;
      updateFailedError: string;
      activatedToast: (code: string) => string;
      offlineToast: string;
      coordsLabel: string;
      rpcErrorCodeLabel: string;
      rpcErrorMessageLabel: string;
      rpcErrorDetailsLabel: string;
      rpcErrorHintLabel: string;
      rpcErrorHostLabel: string;
    };
    loadFailed: string;
  };
  buses: {
    triggerBtn: string;
    triggerAria: string;
    drawerTitle: string;
    drawerSubtitle: string;
    closeAria: string;
    showLayerLabel: string;
    hideLayerLabel: string;
    legendLabel: string;
    tabs: {
      lines: string;
      driver: string;
    };
    realtimeUnavailable: string;
    activeBusesHeading: (count: number) => string;
    channelConnected: string;
    channelConnecting: string;
    channelOffline: string;
    emptyTitle: string;
    emptyBody: string;
    routesHeading: string;
    clearRouteBtn: string;
    filterAll: string;
    stopsCount: (count: number) => string;
    selectiveHint: string;
    noStopsNotice: string;
    focusBtn: string;
    directionOutbound: string;
    directionReturn: string;
    nextStopLabel: string;
    nextStopShort: string;
    stopNumber: (current: number, total: number) => string;
    freshNow: string;
    freshCompactLive: string;
    freshSecondsAgo: (sec: number) => string;
    freshMinsAgo: (mins: number) => string;
    statusLive: string;
    statusSchedule: string;
    statusJustNow: string;
    showOnMapBtn: string;
    searchPlaceholder: string;
    searchNoResults: string;
    categoryCity: string;
    categorySuburban: string;
    driver: {
      broadcastNote: string;
      driverEntryNote: string;
      routeSearchPlaceholder: string;
      noRouteMatch: string;
      pinLabelOptional: string;
      pinLabelRequired: string;
      pinPlaceholder: string;
      pinOptionalHint: string;
      invalidPinError: string;
      pinVerifyingBtn: string;
      pinCooldownBtn: (seconds: number) => string;
      pinCooldownError: (seconds: number) => string;
      operatorLabel: string;
      routeLabel: string;
      assignedCodeLabel: string;
      copyCodeAria: string;
      copiedToast: (code: string) => string;
      directionLabel: string;
      startShiftBtn: string;
      stopShiftBtn: string;
      liveBadge: string;
      wakeLockOn: string;
      wakeLockOff: string;
      lastSentLabel: string;
      waitingGps: string;
      startedToast: (code: string) => string;
      stoppedToast: string;
      geoDenied: string;
      geoUnavailable: string;
      geoTimeout: string;
      geoUnknown: string;
      geoOutOfBounds: string;
      trackingDisabledNotice: string;
    };
  };
  adminPage: {
    brandTitle: string;
    backToMap: string;
    logoutBtn: string;
    supabaseMissing: string;
    verifyingAccess: string;
    loginTitle: string;
    loginSubtitle: string;
    emailLabel: string;
    passwordLabel: string;
    signInBtn: string;
    signingInBtn: string;
    invalidCredentials: string;
    unauthorizedTitle: string;
    unauthorizedBody: string;
    accessCheckFailed: string;
    appAdminsMissing: string;
    dashboardTitle: string;
    refreshBtn: string;
    loadingLabel: string;
    busToggleTitle: string;
    busToggleSubtitle: string;
    busStatusVisible: string;
    busStatusHidden: string;
    sosHeading: string;
    noSosAlerts: string;
    sosLoadError: string;
    sosDeleteError: string;
    deleteBtn: string;
    deletingBtn: string;
    confirmDeleteBtn: string;
    cancelBtn: string;
    driversHeading: string;
    driversTableMissing: string;
    driversLoadError: string;
    driverValidation: string;
    driverAddError: string;
    driverToggleError: string;
    driverDeleteError: string;
    driverNamePlaceholder: string;
    driverPinPlaceholder: string;
    addDriverBtn: string;
    addingBtn: string;
    noDrivers: string;
    showPinsBtn: string;
    hidePinsBtn: string;
    activeStatus: string;
    disabledStatus: string;
    disablePinBtn: string;
    enablePinBtn: string;
    editBtn: string;
    searchPlaceholder: string;
    freeLabel: string;
    occupiedLabel: string;
    noSpots: string;
    spotsLoadError: string;
    spotsUpdateError: string;
    spotsDeleteError: string;
    sosUpdateError: string;
    locationHintPlaceholder: string;
    taxisHeading: string;
    taxisTableMissing: string;
    taxisLoadError: string;
    taxisUpdateError: string;
    taxisDeleteError: string;
    noTaxis: string;
    taxiAssociationPlaceholder: string;
    taxiPhonePlaceholder: string;
    tabs: {
      spots: string;
      sos: string;
      busDrivers: string;
      taxiDrivers: string;
    };
    spotFilters: {
      all: string;
      private: string;
      venues: string;
      alerts: string;
    };
    confirmBusBtn: string;
    confirmTaxiBtn: string;
    confirmingMetaBtn: string;
    metaHeading: string;
    metaLastVerified: (dateLabel: string) => string;
    metaNotVerified: string;
    metaUpdatedSuccess: string;
    metaUpdateError: string;
  };
  freshness: {
    busBannerText: (formattedDate: string) => string;
    taxiBannerText: (formattedDate: string) => string;
  };
  antiAbuse: {
    outOfBoundsError: string;
    cooldownError: (seconds: number) => string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  sr: {
    meta: {
      title: 'Saobraćaj Šabac Uživo',
      description:
        'Nezavisna mapa parkinga, zona, OSI mesta, busa, taksija i SOS prijava',
    },
    header: {
      brand: 'Saobraćaj Šabac Uživo',
      tapToDrop: 'Dodirni mapu da postaviš pin',
      expires45: 'Zelena mesta ističu za 45 min',
      liveUpdates: 'Ažuriranja vozača uživo',
      signIn: 'Prijavi se',
      signOut: 'Odjavi se',
      signInCancelled: 'Prijava je otkazana.',
      langToggleAria: 'Promeni jezik na srpski ili engleski',
    },
    offline: {
      banner: 'Ofline režim — prikazana su sačuvana mesta',
    },
    pwa: {
      installApp: 'Instaliraj',
      iosTitle: 'Instaliraj Saobraćaj Šabac Uživo na iOS',
      closeAria: 'Zatvori uputstvo za instalaciju',
      iosStep1Pre: 'Dodirnite',
      iosShare: 'Podeli (Share)',
      iosStep1Post: 'dugme u Safariju.',
      iosStep2Pre: 'Skrolujte nadole i izaberite',
      iosAddHome: 'Dodaj na početni ekran',
      gotIt: 'Razumem',
      bannerTitle: 'Instaliraj Saobraćaj Šabac Uživo',
      bannerSubtitle: 'Brži pristup mapi i SOS pozivima direktno sa ekrana telefona.',
      installAppFull: 'Instaliraj aplikaciju',
      addToScreenBtn: 'Dodaj na ekran',
      dismissAria: 'Zatvori predlog za instalaciju',
      iosTooltipSteps:
        "1. Dodirni ikonicu Deli (Share) na dnu ekrana → 2. Izaberi 'Dodaj na početni ekran' (Add to Home Screen).",
    },
    statusLabels: {
      free_now: 'Slobodno mesto',
      always_free: 'Besplatan parking',
      disabled_spot: 'Parking za invalide',
      venue_parking: 'Parking lokala',
      private_parking: 'Privatno mesto',
      taken: 'Nedavno zauzeto',
      do_not_park: 'Ne parkiraj / Privatni ulaz',
      no_parking: 'Zabranjeno parkiranje',
      roadworks: 'Radovi na putu',
      police: 'Policija',
    },
    pinLabels: {
      free: 'Besplatan parking',
      availableCompact: 'Slobodno',
      freeParkingCompact: 'Besplatan parking',
      taken: 'ZAUZETO',
      stop: 'STOP',
      noParkingShort: 'ZABRANA',
      roadworksShort: 'RADOVI',
      policeShort: 'POLICIJA',
      full: 'Popunjeno',
      freeCount: (available, capacity) => `${available}/${capacity} slobodno`,
      privateFree: 'Privatno',
      privateTaken: 'Privatno · Zauzeto',
      accessible: 'INVALIDI',
    },
    time: {
      justNow: 'upravo sada',
      minutesAgo: (mins) => `pre ${mins} min`,
      hoursAgo: (hrs) => `pre ${hrs} h`,
      daysAgo: (days) => `pre ${days} d`,
      updatedLabel: (elapsed) => `Ažurirano ${elapsed}`,
      remaining: (duration) => `${duration} preostalo`,
      parkedAgo: (elapsed) => `Parkirano ${elapsed}`,
    },
    map: {
      sidebarTitle: 'Parking i upozorenja u blizini',
      activeCount: (count) => `${count} aktivnih`,
      filtersAria: 'Filtriraj parking mesta i upozorenja',
      filtersMobileAria: 'Filtriraj parking mesta i upozorenja na telefonu',
      filters: {
        all: 'Sve',
        free: 'Slobodno',
        freeParking: 'Besplatan parking',
        venues: 'Lokali',
        private: 'Privatno',
        alerts: 'Upozorenja',
      },
      legend: {
        free45: 'Slobodno mesto (45m)',
        alwaysFree: 'Besplatan parking',
        venues: 'Lokali',
        private: 'Privatno',
        doNotPark: 'Ne parkiraj',
        noParking: 'Zabrana',
        roadworks24h: 'Radovi (24h)',
        police60m: 'Policija (60m)',
      },
      layerLegend: {
        ariaLabel: 'Brza legenda slojeva na mapi',
        openBtn: 'Slojevi',
        closeAria: 'Sakrij legendu slojeva',
        parkingLabel: 'Parking',
        busesLabel: 'Bus',
        taxisLabel: 'Taksi',
        policeLabel: 'Policija',
        toggleAria: (label, visible) =>
          visible ? `Sakrij sloj: ${label}` : `Prikaži sloj: ${label}`,
      },
      routePreview: {
        ariaLabel: 'Pregled rute na mapi',
        fromUser: 'Od vaše lokacije',
        fromCenter: 'Od centra Šapca',
        approxTime: (mins) => `~${mins} min okvirno`,
        closeAria: 'Zatvori prikaz rute',
        outOfBoundsNotice: 'Cilj je van područja Šapca.',
      },
      loading: 'Učitavanje mape parkinga uživo...',
      emptyTitle: {
        alerts: 'Još nema aktivnih upozorenja',
        freeParking: 'Još nema označenih besplatnih parkinga',
        venues: 'Još nema dodatih parkinga lokala',
        private: 'Još nema objavljenih privatnih mesta',
        default: 'Još nema aktivnih slobodnih mesta',
      },
      emptySubtitle:
        'Dodirnite bilo gde na mapi ili kliknite dugme ispod da dodate parking, lokal, privatno mesto ili upozorenje.',
      markHereBtn: 'Dodaj mesto ili upozorenje ovde',
      desktopHint:
        'Dodirnite bilo gde na mapi da prijavite parking, lokal, privatno mesto ili upozorenje',
      recenterAria: 'Centriraj mapu na moju trenutnu lokaciju',
      sourceTapped: 'Izabrano na mapi',
      sourceGps: 'Trenutna GPS lokacija',
      sourceCenter: 'Centar mape',
      gpsUnavailable: 'GPS nije dostupan u ovom pregledaču. Dodirnite mapu da postavite pin.',
      gpsDenied:
        'Dozvola je blokirana u podešavanjima pregledača. Otvori podešavanja sajta i dozvoli Lokaciju/Obaveštenja.',
      gpsCarUnavailable: 'GPS nije dostupan u ovom pregledaču.',
      gpsCarDenied:
        'Dozvola je blokirana u podešavanjima pregledača. Otvori podešavanja sajta i dozvoli Lokaciju/Obaveštenja.',
      openStreetFallback: 'Slobodno mesto na ulici',
      alwaysFreeFallback: 'Besplatan parking',
      car: {
        saveBtn: 'Sačuvaj moj auto',
        myCarBtn: 'Moj auto',
        saving: 'Čuvam GPS...',
        title: 'Gde sam parkirao',
        closeAria: 'Zatvori karticu auta',
        navigateBtn: 'Navigiraj do auta',
        removeBtn: 'Ukloni',
        savedToast: 'Lokacija vašeg auta je sačuvana.',
        removedToast: 'Sačuvana lokacija auta je uklonjena.',
        plateLabel: 'Broj tablica (za SOS)',
        platePlaceholder: 'npr. ŠA-123-AB',
        savePlateBtn: 'Sačuvaj tablicu za SOS',
        plateHelper:
          'Ako te neko blokira, dobićeš SOS upozorenje. Tablica ostaje isključivo u tvom telefonu (SHA-256).',
        sosActiveBadge: 'SOS aktivan',
        addAnotherPlateBtn: 'Dodaj tablicu',
        cancelAddPlateBtn: 'Otkaži',
        plateSavedToast: (plate) => `Tablica ${plate} je sačuvana za SOS upozorenja.`,
        removePlateAria: (plate) => `Ukloni tablicu ${plate} iz SOS zaštite`,
      },
      toasts: {
        created: {
          free_now: 'Slobodno mesto je objavljeno na 45 minuta.',
          always_free: 'Besplatan parking je objavljen.',
          disabled_spot: 'Parking mesto za invalide je objavljeno.',
          venue_parking: 'Parking lokala je objavljen na mapi.',
          private_parking: 'Privatno parking mesto je objavljeno na mapi.',
          taken: 'Zauzeto mesto je zabeleženo.',
          do_not_park: 'Privatni ulaz / Ne parkiraj pin je objavljen.',
          no_parking: 'Zabranjeno parkiranje pin je objavljen.',
          roadworks: 'Radovi su prijavljeni (ističe za 24h).',
          police: 'Policija je prijavljena (ističe za 60 min).',
        },
        confirmedRoadworks: 'Potvrđeno! Tajmer za radove osvežen na 24h.',
        confirmedPolice: 'Potvrđeno! Tajmer za policiju osvežen na 60 min.',
        confirmedAlert: 'Upozorenje je potvrđeno.',
        confirmedVenue: 'Tačnost parkinga lokala je potvrđena.',
        confirmedPrivate: 'Tačnost privatnog mesta je potvrđena.',
        confirmedAlwaysFree: 'Besplatan parking je potvrđen.',
        confirmedFreeNow: 'Tačnost potvrđena! Slobodno mesto produženo na 45 min.',
        venueReportedTaken: (available, capacity) =>
          `Prijavljeno zauzeto: ${available}/${capacity} slobodno.`,
        alertResolved: 'Označeno kao rešeno. Upozorenje se uskoro uklanja.',
        markedTaken: 'Označeno kao zauzeto.',
        venueFullToast: 'Označeno kao popunjeno (0 slobodnih mesta).',
        venueUpdatedToast: (available, capacity) => `Ažurirano: ${available}/${capacity} slobodno.`,
        offerUpdated: 'Dnevna ponuda je ažurirana.',
        offerRemoved: 'Dnevna ponuda je uklonjena.',
        privateFreeToast: 'Privatno mesto označeno kao slobodno.',
        privateTakenToast: 'Privatno mesto označeno kao zauzeto.',
        spotDeletedToast: 'Objava privatnog mesta je obrisana.',
        adminUpdatedSpot: 'Pin je uspešno ažuriran (Admin).',
        adminDeletedSpot: 'Pin je obrisan (Admin).',
      },
      errors: {
        savePin: 'Nije uspelo čuvanje pina.',
        confirmPin: 'Nije uspela potvrda pina.',
        updatePin: 'Nije uspelo ažuriranje pina.',
        updateVenueCount: 'Nije uspelo ažuriranje slobodnih mesta.',
        updateOffer: 'Nije uspela izmena dnevne ponude.',
        updatePrivateStatus: 'Nije uspela izmena statusa privatnog mesta.',
        deleteSpot: 'Nije uspelo brisanje objave.',
        adminUpdateFailed: 'Admin izmena nije uspela. Proverite app_admins RLS politiku.',
        adminDeleteFailed: 'Admin brisanje nije uspelo. Proverite app_admins RLS politiku.',
      },
    },
    createSheet: {
      titleAlert: 'Prijavi zabranu ili upozorenje',
      titleVenue: 'Dodaj parking lokala',
      titlePrivate: 'Ponudi privatno mesto',
      titleTaken: 'Prijavi zauzeto mesto',
      titleFree: 'Označi parking mesto',
      closeAria: 'Otkaži dodavanje pina',
      voiceTakenNotice: 'Glasom izabran status: Zauzeto',
      voiceBackToFree: 'Vrati na slobodno',
      verifyGpsLabel: 'Potvrdi mojom GPS lokacijom (≤ 20m)',
      verifyingGpsBtn: 'Provera GPS lokacije...',
      geofence: {
        checking: 'Provera vaše GPS lokacije...',
        allowed: (distanceMeters, maxMeters) =>
          `GPS lokacija potvrđena (${distanceMeters} m · dozvoljeno do ${maxMeters} m).`,
        tooFar: () =>
          'Udaljen si više od 100 m od ove tačke. Prijava je moguća samo iz neposredne blizine.',
        requiredDenied:
          'Dozvola je blokirana u podešavanjima pregledača. Otvori podešavanja sajta i dozvoli Lokaciju/Obaveštenja.',
        requiredUnavailable:
          'Aktivna GPS lokacija je obavezna za potvrdu slobodnog mesta, ali trenutno nije dostupna.',
        requiredTimeout:
          'Isteklo je vreme za očitavanje GPS lokacije. Aktivna lokacija je obavezna za potvrdu slobodnog mesta.',
        requiredUnsupported:
          'Vaš pregledač ne podržava GPS lokaciju, koja je obavezna za potvrdu slobodnog mesta.',
        retryBtn: 'Proveri ponovo',
      },
      groupParking: 'Parking',
      groupAlerts: 'Zabrane i upozorenja',
      options: {
        freeNowTitle: 'Slobodno mesto',
        freeNowDesc: 'Trenutno prazno · Ističe za 45 min',
        alwaysFreeTitle: 'Besplatan parking',
        alwaysFreeDesc: 'Bez naplate (ne znači da je prazno)',
        venueTitle: 'Parking lokala (restoran, kafić, firma)',
        venueDesc: 'Podesite ukupan kapacitet i koliko mesta je trenutno slobodno',
        privateTitle: 'Privatno mesto (dvorište / prilaz)',
        privateDesc: 'Anonimne poruke na sajtu uz 4-cifreni PIN · bez broja telefona',
        privateBadge: 'Poruke',
        doNotParkTitle: 'Ne parkiraj / Privatni ulaz',
        doNotParkDesc: 'Stalno · Kapija / ulaz',
        noParkingTitle: 'Zabranjeno parkiranje',
        noParkingDesc: 'Stalno',
        roadworksTitle: 'Radovi na putu',
        roadworksDesc: 'Ističe za 24h',
        policeTitle: 'Policija',
        policeDesc: 'Ističe za 60 min',
      },
      privateInfoBanner:
        'Vozači vam pišu direktno na sajtu. Telefon, Viber i WhatsApp nisu potrebni.',
      privateTitleLabel: 'Naziv ili ulica (opcionalno)',
      privateTitlePlaceholder: 'npr. Dvorište · Karađorđeva 18',
      privateDescLabel: 'Kratak opis parkinga',
      privateDescPlaceholder: 'npr. Slobodno radnim danima 8–16h, dvorište iza kapije',
      privatePinLabel: 'PIN za vlasnika (4 cifre)',
      privatePinPlaceholder: 'npr. 1234',
      privatePinHint: 'Samo vi pomoću ovog PIN-a čitate poruke, odgovarate i brišete objavu',
      venueNameLabel: 'Naziv lokala',
      venueNamePlaceholder: 'npr. Restoran Mali Hlad / Kafić Centar',
      venueCapacityLabel: 'Ukupno mesta',
      venueAvailableLabel: 'Trenutno slobodno',
      venueQuickLabel: 'Brzo podešavanje kapaciteta:',
      venueQuickPresetUnit: 'mesta',
      venueAvailableFull: 'Popunjeno (0)',
      venueAvailableSummary: (available, capacity) => `${available}/${capacity} slobodno`,
      venueAccessLabel: 'Napomena za prilaz (opcionalno)',
      venueAccessPlaceholder: 'npr. Ulaz iz dvorišta, besplatno za goste',
      venuePinLabel: 'PIN za lokal (4 cifre)',
      venuePinPlaceholder: 'npr. 1234',
      venuePinHint: 'Štiti izmene broja mesta i ponude',
      venueOfferLabel: 'Dnevna ponuda / pogodnost',
      venueOfferPlaceholder: 'npr. Besplatna kafa uz ručak',
      venueOfferHint: 'Opcionalno · Prikazuje se vozačima',
      standardTitleLabelAlert: 'Lokacija / ulica (opcionalno)',
      standardTitleLabelSpot: 'Ulica ili opis lokacije (opcionalno)',
      standardTitlePlaceholderAlert: 'npr. Ulaz kod broja 14, Karađorđeva',
      standardTitlePlaceholderSpot: 'npr. Karađorđeva kod parka',
      standardDescLabelAlert: 'Napomena / opis (opcionalno)',
      standardDescLabelSpot: 'Kratka napomena (opcionalno)',
      standardDescPlaceholderAlert: 'npr. Privatni prilaz, blokira se ulaz u dvorište',
      standardDescPlaceholderSpot: 'npr. Slobodno posle 17h, 2 mesta slobodna',
      quickNotes: {
        parking: [
          '1 mesto slobodno',
          '2+ mesta slobodno',
          'Slobodno posle 17h',
          'Bez doplate',
        ],
        venue: [
          'Besplatno za goste',
          'Ulaz iz dvorišta',
          'Parking iza lokala',
          'Rampa otvorena',
        ],
        private: [
          'Slobodno radnim danima 8–16h',
          'Dvorište iza kapije',
          'Slobodno popodne i vikendom',
          'Mesto ispred privatne kuće',
        ],
        alert: [
          'Privatni ulaz / kapija',
          'Ulaz u garažu',
          'Pauk zona',
          'Zatvorena traka',
        ],
      },
      validation: {
        venueNameRequired: 'Unesite naziv lokala (npr. restoran, kafić ili firma).',
        venuePinInvalid: 'PIN za lokal mora imati tačno 4 cifre (npr. 1234).',
        privateDescRequired: 'Unesite kratak opis privatnog mesta (npr. vreme i prilaz).',
        privatePinRequired: 'Unesite 4-cifreni PIN za vlasnika (npr. 1234).',
      },
      submit: {
        submitting: 'Objavljivanje...',
        venue: 'Objavi parking lokala',
        private: 'Objavi privatno mesto',
        alert: 'Objavi zabranu / upozorenje',
        taken: 'Objavi da je zauzeto',
        freeParking: 'Objavi besplatan parking',
        free: 'Objavi slobodno mesto',
      },
    },
    voice: {
      startBtn: 'Glasovni unos',
      listeningBtn: 'Slušam... reci status',
      heardLabel: 'Čuto:',
      notRecognized: 'Nije prepoznat govor, pokušaj ponovo.',
      micDenied: 'Dozvola za mikrofon je odbijena.',
      genericError: 'Greška pri glasovnom prepoznavanju.',
      micUnavailable: 'Mikrofon nije dostupan.',
    },
    pin: {
      defaultHeading: {
        freeNow: 'Slobodno mesto',
        alwaysFree: 'Besplatan parking',
        disabledSpot: 'Parking za invalide',
        venue: 'Parking lokala',
        private: 'Privatno mesto',
      },
      lockBtn: 'Zaključaj',
      lockTitle: 'Zaključaj PIN režim',
      privateBadge: 'Privatno',
      privateStatusFree: 'Slobodno',
      privateStatusTaken: 'Zauzeto',
      venueLabel: 'Parking lokala',
      venueFullBadge: (capacity) => `Popunjeno (0/${capacity})`,
      venueAvailBadge: (available, capacity) => `${available}/${capacity} slobodno`,
      dailyOfferTitle: 'Dnevna ponuda',
      confirmationSingular: 'potvrda',
      confirmationPlural: 'potvrde',
      noAccessNotes: 'Nema dodatne napomene za prilaz.',
      noDriverNotes: 'Nema dodatnih napomena vozača.',
      directions: 'Navigacija',
      ownerToggleTaken: 'Označi zauzeto',
      ownerToggleFree: 'Označi slobodno',
      ownerDeleteBtn: 'Obriši objavu',
      ownerConfirmDelete: 'Potvrdi',
      ownerCancelDelete: 'Otkaži',
      ownerInboxTitle: (count) => `Primljene poruke (${count})`,
      loadingMessages: 'Učitavanje poruka...',
      noMessagesYet: 'Još nema poruka vozača za ovo mesto.',
      yourReplyPrefix: 'Vaš odgovor:',
      replyEditPlaceholder: 'Izmeni odgovor...',
      replyPlaceholder: 'Napišite odgovor...',
      replyBtn: 'Odgovori',
      driverFormTitle: 'Pošalji poruku vlasniku na sajtu',
      nicknamePlaceholder: 'Nadimak / Vozilo (npr. Marko - sivi Golf)',
      nicknameAria: 'Nadimak ili vozilo',
      messagePlaceholder: 'Poruka (npr. Da li je slobodno danas 13–15h?)',
      messageAria: 'Poruka vlasniku',
      messageSentSuccess: 'Poruka je poslata vlasniku na sajtu.',
      sendingBtn: 'Slanje...',
      sendBtn: 'Pošalji poruku',
      myMessagesTitle: 'Vaše poruke i odgovori vlasnika',
      ownerReplyPrefix: 'Odgovor vlasnika:',
      waitingForReply: 'Čeka odgovor vlasnika...',
      privatePinPrompt: 'Vlasnik mesta · Unesite 4-cifreni PIN',
      venuePinPrompt: 'Osoblje lokala · Unesite 4-cifreni PIN za izmenu',
      pinPlaceholder: 'PIN (4 cifre)',
      privatePinAria: '4-cifreni PIN vlasnika',
      venuePinAria: '4-cifreni PIN lokala',
      unlockBtn: 'Otključaj',
      wrongPinError: 'Pogrešan PIN. Pokušajte ponovo.',
      minusOneFree: '-1 slobodno',
      plusOneFree: '+1 slobodno',
      fullZero: 'Popunjeno (0)',
      allFreeBtn: 'Sva slobodna',
      editOfferLabel: 'Izmeni dnevnu ponudu',
      offerSaved: 'Sačuvano',
      offerInputPlaceholder: 'npr. Besplatna kafa uz ručak',
      saveOfferBtn: 'Sačuvaj',
      cooldownNotice: (mins) => `Nedavno ste proverili ovu lokaciju (pauza ${mins} min).`,
      confirmAccurateBtn: 'Potvrdi tačnost',
      resolveAlertBtn: 'Ukloni / Rešeno',
      reportTakenBtn: 'Prijavi zauzeto',
      takenDisabledBtn: 'Zauzeto',
      fullDisabledBtn: 'Popunjeno',
      userLocationTitle: 'Vaša trenutna lokacija',
      newPinBadge: 'NOVI PIN',
      myCarMarkerTitle: 'Moj parkirani auto',
      myCarMarkerBadge: 'MOJ AUTO',
    },
    hooks: {
      networkError: 'Nema veze sa serverom. Proverite internet ili pokušajte ponovo.',
      rateLimitError: 'Polako — previše izmena u poslednjih 10 minuta.',
      cooldownError: (mins) =>
        `Već ste poslali proveru za ovu lokaciju. Pokušajte ponovo za ${mins} min.`,
      duplicateError:
        'Sličan aktivan pin već postoji u krugu od 15m. Dodirnite ga da potvrdite.',
      supabaseMissing: 'Supabase nije podešen.',
      loadFailed: 'Neuspešno učitavanje parking mesta iz baze.',
      saveFailed: 'Nije uspelo čuvanje pina.',
      pinNotFound: 'Pin nije pronađen.',
      confirmFailed: 'Nije uspela potvrda pina.',
      venueTakenFailed: 'Nije uspelo ažuriranje zauzetosti lokala.',
      updateFailed: 'Nije uspelo ažuriranje statusa pina.',
      venueCountFailed: 'Nije uspelo ažuriranje broja mesta.',
      offerFailed: 'Nije uspela izmena dnevne ponude.',
      privateToggleFailed: 'Nije uspela izmena statusa privatnog mesta.',
      deleteFailed: 'Nije uspelo brisanje objave.',
      msgValidation: 'Unesite nadimak/vozilo i poruku.',
      msgLoadFailed: 'Nije uspelo učitavanje poruka.',
      msgSendFailed: 'Slanje poruke nije uspelo.',
      replyValidation: 'Unesite tekst odgovora.',
      replyNotFound: 'Poruka nije pronađena.',
      replyFailed: 'Slanje odgovora nije uspelo.',
    },
    sos: {
      triggerBtn: 'SOS / Blokiran sam',
      triggerAria: 'Otvori SOS poziv za blokiran auto ili zaštitu tablice',
      modalTitle: 'SOS / Blokiran sam',
      closeAria: 'Zatvori SOS prozor',
      tabs: {
        send: 'Pozovi vozača',
        myPlates: 'Moja tablica (Zaštita)',
      },
      sendTab: {
        privacyNote:
          'Tablica se pretvara u SHA-256 šifru direktno na tvom uređaju i nikada se ne šalje u bazu.',
        plateLabel: 'Tablica vozila koje te blokira',
        platePlaceholder: 'npr. ŠA-123-AB',
        formatHint: 'Crtice i razmaci nisu bitni — ŠA-123-AB, ŠA 123 AB i ŠA123AB rade isto.',
        normalizedPreview: 'Format za pretragu:',
        locationLabel: 'Kratka lokacija (opcionalno)',
        locationPlaceholder: 'npr. Kod pijace / ulaz u dvorište',
        presetsLabel: 'Brze poruke:',
        presets: [
          'Blokiran mi je izlaz, molim te pomeri auto',
          'Zagrađen prilaz dvorištu',
          'Hitno moram da krenem, molim te pomeri vozilo',
        ],
        messageLabel: 'Poruka vozaču',
        messagePlaceholder: 'Napišite kratku poruku (do 160 karaktera)...',
        charCount: (len, max) => `${len}/${max}`,
        submitBtn: 'Pošalji SOS upozorenje',
        submittingBtn: 'Šifrovanje i slanje...',
        sentSuccessToast: 'SOS upozorenje je poslato anonimno.',
        validationPlate: 'Unesite ispravnu registarsku tablicu (najmanje 3 znaka).',
        validationMessage: 'Unesite poruku za vozača (do 160 karaktera).',
        sendFailed: 'Slanje SOS upozorenja nije uspelo.',
        activeTrackingTitle: 'Poslati SOS pozivi (uživo)',
        clearTrackingAria: 'Ukloni praćenje SOS poziva',
        statusActive: 'Čeka se odgovor vlasnika...',
        statusAcknowledged: 'Vlasnik je video poziv: Stižem za 2 min!',
        statusResolved: 'Vlasnik je označio da je pomerio auto.',
        gpsNoticeWithTarget: (label) =>
          `GPS provera aktivna: morate biti na manje od 20m od "${label}".`,
        gpsNoticeNoTarget:
          'Pre slanja SOS alarma proverava se vaša tačna GPS lokacija (obavezna dozvola).',
        gpsCheckingBtn: 'Provera GPS lokacije...',
        gpsTooFarError: (distanceMeters) =>
          `Morate biti na manje od 20m od lokacije da biste poslali SOS alarm (trenutna udaljenost: ${distanceMeters} m).`,
        gpsDeniedError:
          'Dozvola je blokirana u podešavanjima pregledača. Otvori podešavanja sajta i dozvoli Lokaciju/Obaveštenja.',
        gpsTimeoutError: 'Isteklo je vreme za očitavanje GPS lokacije. Pokušajte ponovo.',
        gpsUnavailableError: 'Trenutno nije moguće odrediti vašu GPS lokaciju.',
        gpsUnsupportedError: 'Vaš pregledač ne podržava GPS geolokaciju.',
      },
      myPlatesTab: {
        privacyBadge:
          'Tvoja tablica ostaje isključivo u memoriji tvog telefona i nikada se ne šalje na server.',
        addLabel: 'Dodaj svoju tablicu za SOS zaštitu',
        addPlaceholder: 'npr. ŠA-123-AB',
        formatHint: 'Crtice i razmaci nisu bitni — ŠA-123-AB i ŠA123AB rade isto.',
        addBtn: 'Sačuvaj',
        limitReached: (max) => `Dostignut maksimum od ${max} sačuvane tablice.`,
        savedCount: (count, max) => `Sačuvano tablica: ${count}/${max}`,
        emptyState:
          'Još nemate sačuvanu tablicu. Dodajte je da biste odmah dobili upozorenje ako nekoga zagradite.',
        removeAria: (plate) => `Ukloni tablicu ${plate}`,
        localHashPrefix: 'Lokalni SHA-256:',
        invalidPlate: 'Unesite važeću tablicu (najmanje 3 znaka).',
        duplicatePlate: 'Ova tablica je već sačuvana.',
      },
      listener: {
        alertTitle: (plate) => `SOS Upozorenje za ${plate}:`,
        comingIn2MinBtn: 'Stižem za 2 min',
        acknowledgedBadge: 'Potvrđeno: Stižem za 2 min',
        movedCarBtn: 'Pomerio sam auto',
        updatingBtn: 'Ažuriram...',
        closeBannerAria: 'Sakrij obaveštenje',
        updateFailed: 'Nije uspelo ažuriranje SOS statusa.',
        proofRejected: 'Potvrda vlasništva nad tablicom nije uspela.',
        proofMismatchWithActive: (activePlates, shortHash) =>
          `Nije moguće potvrditi vlasništvo: sačuvana tablica (${activePlates}) se ne poklapa sa šifrom ovog SOS poziva (#${shortHash}).`,
        proofMismatchNoSaved: (shortHash) =>
          `Nema sačuvane tablice koja se poklapa sa šifrom ovog SOS poziva (#${shortHash}). Sačuvajte tablicu u "Moj auto" ili SOS podešavanjima.`,
        globalToastTitle: 'Novi SOS poziv u blizini:',
        thatsMyCarBtn: 'To je auto koji vozim',
        enterPlateLabel: 'Unesite tablicu vozila koje vozite da biste odgovorili:',
        enterPlatePlaceholder: 'npr. ŠA-123-AB',
        cancelClaimBtn: 'Otkaži',
        invalidPlate: 'Unesite ispravnu tablicu (najmanje 3 znaka).',
        wrongPlateError: 'Uneta tablica se ne poklapa sa ovim SOS pozivom.',
        wrongPlateMismatch: (enteredPlate, shortHash) =>
          `Tablica ${enteredPlate} se ne poklapa sa šifrom ovog SOS poziva (#${shortHash}).`,
      },
    },
    howItWorks: {
      triggerBtn: 'Kako radi',
      triggerAria: 'Otvori uputstvo Kako radi Saobraćaj Šabac Uživo',
      modalTitle: 'Kako radi Saobraćaj Šabac Uživo',
      modalSubtitle: 'Brzi vodič za vozače, lokale i vlasnike privatnih mesta',
      closeAria: 'Zatvori uputstvo',
      gotItBtn: 'Razumem',
      tabs: {
        main: 'Glavna opcija',
        venues: 'Lokali',
        private: 'Privatna lica',
        privacy: 'Privatnost i bezbednost',
      },
      tabContent: {
        main: {
          heading: 'Mapa uživo, lokator auta i SOS',
          intro: 'Sve što vam treba za brže parkiranje u Šapcu na jednom mestu:',
          bullets: [
            {
              title: 'Mapa zajednice u realnom vremenu',
              body: 'Prikazuje slobodna ulična mesta, mesta za invalide, zabrane parkiranja, radove na putu i policijske patrole uživo.',
            },
            {
              title: 'Potvrda zajednice ("Potvrdi tačnost")',
              body: 'Vozači jednim dodirom potvrđuju da je mesto još slobodno ili upozorenje aktivno, pa uvek vidite sveže statuse.',
            },
            {
              title: 'Lokator vozila ("Sačuvaj moj auto")',
              body: 'Čuva GPS lokaciju parkiranog auta isključivo u memoriji vašeg telefona (localStorage) — nikada se ne šalje na server.',
            },
            {
              title: '"SOS / Blokiran sam"',
              body: 'Unesite tablicu auta koji vas blokira da pošaljete anoniman 30-minutni SOS poziv. Ako sačuvate svoju tablicu lokalno u telefonu, dobićete upozorenje kada neko treba da prođe — bez čuvanja tablica ili praćenja na serveru.',
            },
          ],
        },
        venues: {
          heading: 'Za kafiće, restorane i firme',
          intro: 'Pomozite gostima da odmah pronađu vaš parking i vidite trenutnu popunjenost:',
          bullets: [
            {
              title: 'Pin lokala sa kapacitetom i napomenama',
              body: 'Postavite parking svog lokala sa ukupnim brojem mesta, trenutnim brojem slobodnih mesta, napomenom za ulaz i opcionalnom dnevnom ponudom.',
            },
            {
              title: 'Zaštita 4-cifrenim PIN kodom',
              body: 'Samo osoblje sa vašim 4-cifrenim PIN-om može jednim dodirom da menja status (slobodno/popunjeno), broj mesta ili dnevnu ponudu.',
            },
          ],
        },
        private: {
          heading: 'Za vlasnike dvorišta i prilaza',
          intro: 'Podelite slobodno privatno mesto bez ostavljanja broja telefona:',
          bullets: [
            {
              title: 'Objava mesta uz sate i PIN zaštitu',
              body: 'Označite dvorište ili prilaz kao privatno mesto, navedite kada je slobodno i zaključajte upravljanje svojim 4-cifrenim PIN-om.',
            },
            {
              title: 'Poruke direktno na sajtu',
              body: 'Vozači vam pišu anonimno unutar aplikacije — bez prikazivanja broja telefona, Vibera ili WhatsApp-a.',
            },
          ],
          disclaimerTitle: 'Važna napomena',
          disclaimerBody:
            'Platforma je isključivo informativnog karaktera, ne posreduje u naplati niti plaćanjima, i svi korisnici se dogovaraju direktno i na sopstvenu odgovornost.',
        },
        privacy: {
          heading: 'Privatnost na prvom mestu',
          intro: 'Dizajnirano tako da vaši lični podaci nikada ne napuste vaš uređaj:',
          bullets: [
            {
              title: 'Bez naloga i praćenja kretanja',
              body: 'Nema obavezne registracije, nema profila korisnika, nema praćenja GPS istorije niti kretanja vašeg vozila.',
            },
            {
              title: 'Podaci ostaju u vašem telefonu',
              body: 'Sačuvane tablice i lokacija parkiranog auta čuvaju se 100% lokalno u vašem pregledaču (localStorage).',
            },
            {
              title: 'SHA-256 kriptografska zaštita za SOS',
              body: 'Registarske tablice se pretvaraju u nepovratni SHA-256 digitalni otisak pre slanja — sirova tablica se nikada ne čuva u bazi.',
            },
          ],
          trustNote:
            'Sve provere SOS tablica i lokacija automobila izvršavaju se lokalno u vašem pregledaču.',
        },
      },
    },
    admin: {
      triggerBtn: 'Admin',
      triggerAria: 'Otvori Admin PIN prijavu',
      activeBadge: 'Admin aktivan',
      logoutBtn: 'Zaključaj admin',
      modalTitle: 'Admin režim',
      modalSubtitle: 'Brisanje parking pinova i aktivnih SOS poziva',
      closeAria: 'Zatvori Admin prozor',
      pinLabel: 'Unesite Admin PIN',
      pinPlaceholder: 'Unesite Admin PIN...',
      unlockBtn: 'Otključaj',
      verifyingBtn: 'Provera...',
      cancelBtn: 'Otkaži',
      invalidPinError: 'Pogrešan Admin PIN.',
      verifyFailedError: 'Provera Admin PIN-a nije uspela.',
      unlockedNotice: 'Admin režim je aktivan na ovom uređaju.',
      editBtn: 'Izmeni',
      editSpotHeading: 'Izmena markera (Admin)',
      fieldTitle: 'Naslov',
      fieldStatus: 'Status',
      fieldIsFree: 'Slobodno',
      fieldVenueName: 'Naziv lokala / mesta',
      fieldCapacity: 'Kapacitet',
      fieldAvailable: 'Slobodnih mesta',
      fieldDescription: 'Opis',
      fieldAccessNote: 'Napomena o pristupu',
      fieldOffer: 'Dnevna ponuda',
      saveBtn: 'Sačuvaj',
      savingBtn: 'Čuvanje...',
      deleteBtn: 'Obriši',
      deletingBtn: 'Brisanje...',
      confirmPinDelete: 'Obrisati ovaj pin trajno?',
      confirmSosDelete: 'Obrisati ovaj SOS poziv?',
      confirmBtn: 'Potvrdi',
      cancelDeleteBtn: 'Otkaži',
      activeSosHeading: 'Aktivni SOS pozivi (Admin)',
      loadingSos: 'Učitavanje aktivnih SOS poziva...',
      noActiveSos: 'Nema aktivnih SOS poziva.',
      sosDeletedToast: 'SOS poziv je obrisan (Admin).',
      sosDeleteFailed: 'Brisanje SOS poziva nije uspelo. Proverite app_admins RLS politiku.',
    },
    notifications: {
      triggerBtn: 'Obaveštenja',
      triggerAria: 'Podešavanja obaveštenja uživo',
      panelTitle: 'Obaveštenja uživo',
      panelSubtitle: 'Instant upozorenja za SOS pozive i nove parking pinove',
      closeAria: 'Zatvori podešavanja obaveštenja',
      enableBtn: 'Uključi obaveštenja',
      disableBtn: 'Isključi obaveštenja',
      enablingBtn: 'Odobravanje...',
      statusOn: 'Obaveštenja su uključena na ovom uređaju.',
      statusOff: 'Obaveštenja su isključena.',
      statusBlocked:
        'Dozvola je blokirana u podešavanjima pregledača. Otvori podešavanja sajta i dozvoli Lokaciju/Obaveštenja.',
      statusUnsupported: 'Ovaj pregledač ili prozor ne podržava obaveštenja.',
      includeSpotsLabel: 'Obaveštavaj i o novim parking mestima',
      iosHintTitle: 'Obaveštenja na iPhone-u',
      iosHintBody:
        'Za obaveštenja na iPhone-u prvo dodaj aplikaciju na početni ekran (Share -> Add to Home Screen).',
      sosTitleMatched: 'SOS: Tvoje vozilo blokira izlaz!',
      sosTitlePublic: 'Novi SOS poziv u Šapcu',
      sosPlateMatched: (plate) => `Tablica ${plate}`,
      sosPlateHash: (shortHash) => `Šifra tablice #${shortHash}`,
      spotTitle: (statusLabel) => `Novi pin: ${statusLabel}`,
      spotBodyFallback: 'Dodato je novo parking mesto na mapi u Šapcu.',
      testBtn: 'Pošalji test obaveštenje',
      testTitle: 'Saobraćaj Šabac Uživo · Test SOS obaveštenja',
      testBody: 'Obaveštenja rade ispravno na ovom uređaju!',
      testSentSw: 'Test obaveštenje poslato (PWA / Service Worker).',
      testSentBrowser: 'Test obaveštenje poslato (Browser Notification).',
      testFailedNotEnabled: 'Prvo uključite obaveštenja iznad.',
      testFailedBlocked:
        'Dozvola je blokirana u podešavanjima pregledača. Otvori podešavanja sajta i dozvoli Lokaciju/Obaveštenja.',
      testFailedUnsupported: 'Pregledač ne podržava sistemska obaveštenja.',
    },
    taxi: {
      triggerBtn: 'Taksi',
      triggerAria: 'Otvori Taksi na mapi i Najbliži taksi',
      drawerTitle: 'Taksi na mapi',
      drawerSubtitle: 'Aktivni taksisti u Šapcu u poslednjih 30 min',
      closeAria: 'Zatvori taksi panel',
      showLayerLabel: 'Prikaži taksi na mapi',
      hideLayerLabel: 'Sakrij taksi sloj',
      tabs: {
        nearest: 'Najbliži taksi',
        driver: 'Taksi režim',
      },
      nearest: {
        emptyTitle: 'Trenutno nema aktivnih taksija',
        emptyBody: 'Kada vozači uključe Taksi režim, pojaviće se ovde i na mapi u realnom vremenu.',
        enableGpsHint: 'Uključite lokaciju da biste videli tačnu udaljenost i sortiranje od najbližeg.',
        locateMeBtn: 'Pronađi moju lokaciju',
        countLabel: (count) => `Aktivnih vozila: ${count}`,
        distanceUnknown: 'Udaljenost nije poznata',
        freshNow: 'Upravo sada',
        freshCompactLive: 'uživo',
        freshMinsAgo: (mins) => `Pre ${mins} min`,
        callBtn: 'Pozovi',
        routeBtn: 'Ruta',
        focusOnMapBtn: 'Prikaži na mapi',
        schemaMissingNotice:
          'Taksi tabela još nije aktivirana na serveru (primenite migraciju 003_taxi_radar.sql).',
        popupSubtitle: 'Aktivno taksi vozilo',
        markerPrefix: 'TAKSI',
        legendLabel: 'Taksi uživo (30m)',
      },
      driver: {
        privacyNote:
          'Nema istorije kretanja — čuva se samo trenutna lokacija i vreme ažuriranja, a po prelasku van mreže odmah nestajete sa radara.',
        pinLabel: 'PIN za vozača (od vlasnika)',
        pinPlaceholder: 'Unesite dobijeni PIN',
        codeLabel: 'Oznaka vozila / vozača',
        codePlaceholder: 'npr. TX-12',
        associationLabel: 'Udruženje (opcionalno)',
        associationPlaceholder: 'npr. Šabac Taxi',
        phoneLabel: 'Broj telefona za poziv',
        phonePlaceholder: 'npr. +381 64 123 4567',
        activateBtn: 'Aktiviraj Taksi režim',
        activatingBtn: 'Pokretanje GPS...',
        refreshNowBtn: 'Osveži lokaciju sada',
        offlineBtn: 'Van mreže',
        goingOfflineBtn: 'Odjavljivanje...',
        liveBadge: 'UŽIVO NA MAPI',
        refreshNote: 'Lokacija se automatski osvežava svakih 25 s dok je aplikacija aktivna.',
        lastSentLabel: 'Poslednje slanje:',
        pausedTabNote: 'Osvežavanje pauzirano dok je tab u pozadini.',
        validationPin: 'Unesite PIN kod koji ste dobili od vlasnika.',
        validationCode: 'Unesite oznaku vozila ili vozača (npr. TX-12).',
        validationPhone: 'Unesite ispravan broj telefona.',
        invalidPinError: 'Pogrešan PIN za Taksi režim. Proverite kod i pokušajte ponovo.',
        schemaMissingError:
          'RPC funkcija upsert_taxi_location još nije podešena u bazi (003_taxi_radar.sql).',
        gpsUnavailableError: 'GPS lokacija nije dostupna na ovom uređaju.',
        gpsDeniedError: 'Dozvolite pristup GPS lokaciji da biste se prikazali na mapi.',
        updateFailedError: 'Slanje lokacije nije uspelo.',
        activatedToast: (code) => `Taksi ${code} je sada uživo na mapi.`,
        offlineToast: 'Prešli ste van mreže.',
        coordsLabel: 'Trenutne koordinate:',
        rpcErrorCodeLabel: 'Kod',
        rpcErrorMessageLabel: 'Poruka',
        rpcErrorDetailsLabel: 'Detalji',
        rpcErrorHintLabel: 'Savet',
        rpcErrorHostLabel: 'Supabase host',
      },
      loadFailed: 'Nije uspelo učitavanje aktivnih taksi vozila.',
    },
    buses: {
      triggerBtn: 'Gradske linije',
      triggerAria: 'Otvori Gradske linije i panel za vozača autobusa',
      drawerTitle: 'Gradske linije',
      drawerSubtitle: 'Duga i Mačva Express uživo na mapi Šapca',
      closeAria: 'Zatvori panel gradskih linija',
      showLayerLabel: 'Prikaži buseve',
      hideLayerLabel: 'Sakrij buseve',
      legendLabel: 'Gradski autobus',
      tabs: {
        lines: 'Linije',
        driver: 'Vozač autobusa',
      },
      realtimeUnavailable:
        'Supabase Realtime nije podešen — uživo praćenje autobusa je privremeno nedostupno.',
      activeBusesHeading: (count) => `Aktivni autobusi: ${count}`,
      channelConnected: 'Uživo povezano',
      channelConnecting: 'Povezivanje...',
      channelOffline: 'Van mreže',
      emptyTitle: 'Trenutno nema aktivnih autobusa',
      emptyBody: 'Kada vozači pokrenu smenu u tabu „Vozač autobusa“, pojaviće se uživo na mapi.',
      routesHeading: 'Linije Šabac (izaberite za prikaz trase)',
      clearRouteBtn: 'Sakrij trasu',
      filterAll: 'Sve',
      stopsCount: (count) => `${count} stanica`,
      selectiveHint:
        'Radi brže mape, trasa se prikazuje samo za izabranu liniju ili dodirnut autobus (bez markera stanica).',
      noStopsNotice:
        'Na mapi se prikazuju samo aktivna vozila i trase linija (bez markera stanica).',
      focusBtn: 'Mapa',
      directionOutbound: 'Odlazak',
      directionReturn: 'Povratak',
      nextStopLabel: 'Najbliža naredna stanica',
      nextStopShort: 'Sledeća',
      stopNumber: (current, total) => `Stanica ${current}/${total}`,
      freshNow: 'upravo sada',
      freshCompactLive: 'uživo',
      freshSecondsAgo: (sec) => `pre ${sec}s`,
      freshMinsAgo: (mins) => `pre ${mins} min`,
      statusLive: 'UŽIVO',
      statusSchedule: 'Red vožnje',
      statusJustNow: 'upravo sad',
      showOnMapBtn: 'Prikaži na mapi',
      searchPlaceholder: 'Pretraži liniju ili mesto (npr. Badovinci, Volujac...)',
      searchNoResults: 'Nema pronađenih linija za uneti pojam.',
      categoryCity: 'Gradska',
      categorySuburban: 'Prigradska',
      driver: {
        broadcastNote:
          'Tokom smene u bazi se čuva samo poslednja GPS lokacija vozila (bez istorije kretanja) i automatski nestaje posle 3 minuta neaktivnosti.',
        driverEntryNote:
          'PIN je namenjen isključivo vozačima za uključivanje GPS-a. Nakon prijave predlaže se pripadajuća lokalna linija, koju uvek možete ručno promeniti.',
        routeSearchPlaceholder: 'Filtriraj liniju ili mesto (npr. Letnjikovac)...',
        noRouteMatch: 'Nema pronađenih linija za uneti pojam.',
        pinLabelOptional: 'PIN vozača (opciono)',
        pinLabelRequired: 'PIN vozača (obavezno)',
        pinPlaceholder: 'Unesite PIN',
        pinOptionalHint: 'PIN se proverava preko baze (bus_drivers).',
        invalidPinError: 'Pogrešan PIN za vozača autobusa.',
        pinVerifyingBtn: 'Provera PIN-a...',
        pinCooldownBtn: (seconds) => `Sačekajte ${seconds}s...`,
        pinCooldownError: (seconds) => `Previše pokušaja. Sačekajte ${seconds}s pre sledećeg unosa.`,
        operatorLabel: 'Prevoznik',
        routeLabel: 'Linija',
        assignedCodeLabel: 'Dodeljena oznaka smene',
        copyCodeAria: 'Kopiraj oznaku linije',
        copiedToast: (code) => `Oznaka ${code} je kopirana.`,
        directionLabel: 'Smer vožnje',
        startShiftBtn: 'Kreni / Start Shift',
        stopShiftBtn: 'Završi smenu',
        liveBadge: 'UŽIVO',
        wakeLockOn: 'Ekran ostaje uključen',
        wakeLockOff: 'Wake Lock nedostupan',
        lastSentLabel: 'Poslednje slanje:',
        waitingGps: 'Čekam prvi GPS signal...',
        startedToast: (code) => `Smena ${code} je pokrenuta uživo.`,
        stoppedToast: 'Smena je završena.',
        geoDenied: 'Dozvolite pristup GPS lokaciji da biste emitovali poziciju autobusa.',
        geoUnavailable: 'GPS lokacija nije dostupna na ovom uređaju.',
        geoTimeout: 'Isteklo vreme za GPS signal — proverite signal na otvorenom.',
        geoUnknown: 'Greška pri očitavanju GPS lokacije.',
        geoOutOfBounds: 'GPS lokacija je van područja Šapca — emitovanje je blokirano.',
        trackingDisabledNotice: 'Uživo praćenje autobusa je trenutno privremeno isključeno od strane administratora.',
      },
    },
    adminPage: {
      brandTitle: 'Saobraćaj Šabac Uživo · Admin',
      backToMap: 'Nazad na mapu',
      logoutBtn: 'Odjavi se',
      supabaseMissing: 'Supabase nije podešen u ovom okruženju.',
      verifyingAccess: 'Provera admin pristupa...',
      loginTitle: 'Admin prijava',
      loginSubtitle: 'Prijavite se putem Supabase naloga sa admin pravima.',
      emailLabel: 'Email adresa',
      passwordLabel: 'Lozinka',
      signInBtn: 'Prijavi se',
      signingInBtn: 'Prijavljivanje...',
      invalidCredentials: 'Neispravan email ili lozinka.',
      unauthorizedTitle: 'Pristup odbijen',
      unauthorizedBody: 'Ovaj nalog nije na listi administratora (app_admins).',
      accessCheckFailed: 'Nije uspela provera admin statusa.',
      appAdminsMissing: 'Tabela app_admins još nije kreirana. Pokrenite SQL skriptu u Supabase SQL Editoru.',
      dashboardTitle: 'Verifikovani Admin Panel',
      refreshBtn: 'Osveži',
      loadingLabel: 'Učitavanje...',
      busToggleTitle: 'Uživo praćenje autobusa',
      busToggleSubtitle: 'Brzo sakrijte ili isključite sloj gradskih autobusa i pokretanje smena.',
      busStatusVisible: 'Uključeno (vidljivo)',
      busStatusHidden: 'Isključeno (sakriveno)',
      sosHeading: 'Aktivni / nedavni SOS pozivi',
      noSosAlerts: 'Nema SOS poziva.',
      sosLoadError: 'Nije uspelo učitavanje SOS poziva.',
      sosDeleteError: 'Nije uspelo brisanje SOS poziva. Proverite RLS politiku za app_admins.',
      deleteBtn: 'Obriši',
      deletingBtn: 'Brisanje...',
      confirmDeleteBtn: 'Potvrdi',
      cancelBtn: 'Otkaži',
      driversHeading: 'Vozači autobusa (PIN upravljanje)',
      driversTableMissing: 'Tabela bus_drivers još nije kreirana. Pokrenite migraciju 005_admin_and_bus_drivers.sql u Supabase SQL Editoru.',
      driversLoadError: 'Nije uspelo učitavanje liste vozača.',
      driverValidation: 'Unesite ime vozača i PIN kod.',
      driverAddError: 'Nije uspelo dodavanje vozača (proverite da li je PIN jedinstven).',
      driverToggleError: 'Nije uspela promena statusa vozača.',
      driverDeleteError: 'Nije uspelo brisanje vozača.',
      driverNamePlaceholder: 'Ime vozača',
      driverPinPlaceholder: 'Jedinstveni PIN',
      addDriverBtn: 'Dodaj',
      addingBtn: 'Dodavanje...',
      noDrivers: 'Nema dodatih vozača autobusa.',
      showPinsBtn: 'Prikaži PIN-ove',
      hidePinsBtn: 'Sakrij PIN-ove',
      activeStatus: 'Aktivan',
      disabledStatus: 'Isključen',
      disablePinBtn: 'Onemogući PIN',
      enablePinBtn: 'Aktiviraj PIN',
      editBtn: 'Izmeni',
      searchPlaceholder: 'Pretraga po nazivu, opisu...',
      freeLabel: 'Slobodno',
      occupiedLabel: 'Zauzeto',
      noSpots: 'Nema zapisa za izabrani filter.',
      spotsLoadError: 'Nije uspelo učitavanje parking mesta.',
      spotsUpdateError: 'Nije uspela izmena zapisa. Proverite app_admins RLS politiku.',
      spotsDeleteError: 'Nije uspelo brisanje zapisa. Proverite app_admins RLS politiku.',
      sosUpdateError: 'Nije uspela izmena SOS poziva.',
      locationHintPlaceholder: 'Lokacija (opciono)',
      taxisHeading: 'Taksi vozači (taxi_drivers)',
      taxisTableMissing: 'Tabela taxi_drivers nije dostupna u bazi.',
      taxisLoadError: 'Nije uspelo učitavanje taksi vozača.',
      taxisUpdateError: 'Nije uspela izmena taksi vozača.',
      taxisDeleteError: 'Nije uspelo brisanje taksi vozača.',
      noTaxis: 'Nema aktivnih taksi vozača.',
      taxiAssociationPlaceholder: 'Udruženje',
      taxiPhonePlaceholder: 'Telefon',
      tabs: {
        spots: 'Mapa / Parking',
        sos: 'SOS pozivi',
        busDrivers: 'Vozači autobusa',
        taxiDrivers: 'Taksi vozači',
      },
      spotFilters: {
        all: 'Svi',
        private: 'Privatni parking',
        venues: 'Lokali',
        alerts: 'Upozorenja',
      },
      confirmBusBtn: 'Potvrdi ažurnost autobusa',
      confirmTaxiBtn: 'Potvrdi ažurnost taksija',
      confirmingMetaBtn: 'Čuvanje...',
      metaHeading: 'Potvrda ažurnosti (app_meta)',
      metaLastVerified: (dateLabel) => `Poslednja provera: ${dateLabel}`,
      metaNotVerified: 'Još nije potvrđeno',
      metaUpdatedSuccess: 'Datum poslednje provere je ažuriran.',
      metaUpdateError: 'Nije uspelo ažuriranje app_meta tabele.',
    },
    freshness: {
      busBannerText: (formattedDate) =>
        `Poslednja provera: ${formattedDate} Uživo GPS lokacija je vidljiva kada je vozač aktivan na liniji; u suprotnom važi informativni red vožnje.`,
      taxiBannerText: (formattedDate) =>
        `Poslednja provera: ${formattedDate} Spisak taksi službi je informativnog karaktera.`,
    },
    antiAbuse: {
      outOfBoundsError: 'Koordinate su van područja Šapca.',
      cooldownError: (seconds) => `Sačekajte još ${seconds}s pre sledeće prijave.`,
    },
  },
  en: {
    meta: {
      title: 'Saobraćaj Šabac Uživo',
      description:
        'Independent map of parking, zones, accessible spaces, buses, taxis, and SOS alerts in Šabac.',
    },
    header: {
      brand: 'Saobraćaj Šabac Uživo',
      tapToDrop: 'Tap map to drop pin',
      expires45: 'Green spots expire in 45 min',
      liveUpdates: 'Live driver updates',
      signIn: 'Sign in',
      signOut: 'Sign out',
      signInCancelled: 'Sign-in cancelled.',
      langToggleAria: 'Switch language between Serbian and English',
    },
    offline: {
      banner: 'Offline Mode — Cached spots shown',
    },
    pwa: {
      installApp: 'Install App',
      iosTitle: 'Install Saobraćaj Šabac Uživo on iOS',
      closeAria: 'Close install instructions',
      iosStep1Pre: 'Tap the',
      iosShare: 'Share',
      iosStep1Post: 'button in Safari.',
      iosStep2Pre: 'Scroll down and select',
      iosAddHome: 'Add to Home Screen',
      gotIt: 'Got it',
      bannerTitle: 'Install Saobraćaj Šabac Uživo',
      bannerSubtitle: 'Instant access to the live map and SOS alerts from your home screen.',
      installAppFull: 'Install App',
      addToScreenBtn: 'Add to Home Screen',
      dismissAria: 'Dismiss install prompt',
      iosTooltipSteps:
        '1. Tap the Share icon at the bottom of the screen → 2. Choose "Add to Home Screen".',
    },
    statusLabels: {
      free_now: 'Spot available',
      always_free: 'Free parking',
      disabled_spot: 'Accessible Parking',
      venue_parking: 'Venue Parking',
      private_parking: 'Private Spot',
      taken: 'Recently Taken',
      do_not_park: 'Do Not Park / Driveway',
      no_parking: 'No Parking',
      roadworks: 'Roadworks',
      police: 'Police',
    },
    pinLabels: {
      free: 'Free parking',
      availableCompact: 'Available',
      freeParkingCompact: 'Free parking',
      taken: 'TAKEN',
      stop: 'STOP',
      noParkingShort: 'NO PARK',
      roadworksShort: 'WORKS',
      policeShort: 'POLICE',
      full: 'Full',
      freeCount: (available, capacity) => `${available}/${capacity} available`,
      privateFree: 'Private',
      privateTaken: 'Private · Taken',
      accessible: 'ACCESSIBLE',
    },
    time: {
      justNow: 'just now',
      minutesAgo: (mins) => `${mins}m ago`,
      hoursAgo: (hrs) => `${hrs}h ago`,
      daysAgo: (days) => `${days}d ago`,
      updatedLabel: (elapsed) => `Updated ${elapsed}`,
      remaining: (duration) => `${duration} left`,
      parkedAgo: (elapsed) => `Parked ${elapsed}`,
    },
    map: {
      sidebarTitle: 'Nearby Parking & Alerts',
      activeCount: (count) => `${count} active`,
      filtersAria: 'Filter parking spots and alerts',
      filtersMobileAria: 'Filter mobile spots and alerts',
      filters: {
        all: 'All',
        free: 'Available',
        freeParking: 'Free parking',
        venues: 'Venues',
        private: 'Private',
        alerts: 'Alerts',
      },
      legend: {
        free45: 'Spot available (45m)',
        alwaysFree: 'Free parking',
        venues: 'Venues',
        private: 'Private',
        doNotPark: 'Do Not Park',
        noParking: 'No Parking',
        roadworks24h: 'Roadworks (24h)',
        police60m: 'Police (60m)',
      },
      layerLegend: {
        ariaLabel: 'Quick map layer legend',
        openBtn: 'Layers',
        closeAria: 'Hide layer legend',
        parkingLabel: 'Parking',
        busesLabel: 'Bus',
        taxisLabel: 'Taxi',
        policeLabel: 'Police',
        toggleAria: (label, visible) =>
          visible ? `Hide layer: ${label}` : `Show layer: ${label}`,
      },
      routePreview: {
        ariaLabel: 'Map route preview',
        fromUser: 'From your location',
        fromCenter: 'From Šabac center',
        approxTime: (mins) => `~${mins} min approx.`,
        closeAria: 'Close route preview',
        outOfBoundsNotice: 'Destination is outside the Šabac area.',
      },
      loading: 'Loading live parking map...',
      emptyTitle: {
        alerts: 'No active alerts reported yet',
        freeParking: 'No free parking locations marked yet',
        venues: 'No venue parking added yet',
        private: 'No private parking spots posted yet',
        default: 'No active available spots reported yet',
      },
      emptySubtitle:
        'Tap anywhere on the map or click the button below to add a parking spot, venue, private spot, or alert.',
      markHereBtn: 'Mark Spot or Alert Here',
      desktopHint:
        'Tap anywhere on the map to report a parking spot, venue, private spot, or alert',
      recenterAria: 'Center map on my current location',
      sourceTapped: 'Tapped map pin',
      sourceGps: 'Current GPS location',
      sourceCenter: 'Map center',
      gpsUnavailable: 'GPS location unavailable in this browser. Tap the map to drop a pin.',
      gpsDenied:
        'Permission is blocked in browser settings. Open site settings and allow Location/Notifications.',
      gpsCarUnavailable: 'GPS is unavailable in this browser.',
      gpsCarDenied:
        'Permission is blocked in browser settings. Open site settings and allow Location/Notifications.',
      openStreetFallback: 'Available street spot',
      alwaysFreeFallback: 'Free parking',
      car: {
        saveBtn: 'Save My Car',
        myCarBtn: 'My Car',
        saving: 'Saving GPS...',
        title: 'Where I Parked',
        closeAria: 'Close saved car card',
        navigateBtn: 'Walk to My Car',
        removeBtn: 'Remove',
        savedToast: 'Your car location has been saved.',
        removedToast: 'Saved car location removed.',
        plateLabel: 'License plate (for SOS)',
        platePlaceholder: 'e.g., ŠA-123-AB',
        savePlateBtn: 'Save plate for SOS',
        plateHelper:
          'Receive SOS alerts if someone blocks you. Your plate stays strictly on your phone (SHA-256).',
        sosActiveBadge: 'SOS active',
        addAnotherPlateBtn: 'Add plate',
        cancelAddPlateBtn: 'Cancel',
        plateSavedToast: (plate) => `Plate ${plate} saved for SOS alerts.`,
        removePlateAria: (plate) => `Remove plate ${plate} from SOS watch`,
      },
      toasts: {
        created: {
          free_now: 'Available spot published for 45 minutes.',
          always_free: 'Free parking location published.',
          disabled_spot: 'Accessible parking spot published.',
          venue_parking: 'Venue parking published on the map.',
          private_parking: 'Private parking spot published on the map.',
          taken: 'Taken spot recorded.',
          do_not_park: 'Do Not Park / Driveway pin published.',
          no_parking: 'No Parking restriction pin published.',
          roadworks: 'Roadworks reported (expires in 24h).',
          police: 'Police alert reported (expires in 60 min).',
        },
        confirmedRoadworks: 'Confirmed! Roadworks timer refreshed for 24h.',
        confirmedPolice: 'Confirmed! Police timer refreshed for 60 min.',
        confirmedAlert: 'Alert confirmed still active.',
        confirmedVenue: 'Venue parking availability confirmed.',
        confirmedPrivate: 'Private spot confirmed.',
        confirmedAlwaysFree: 'Free parking confirmed.',
        confirmedFreeNow: 'Confirmed! Available spot timer refreshed for 45 min.',
        venueReportedTaken: (available, capacity) =>
          `Reported taken: ${available}/${capacity} available.`,
        alertResolved: 'Marked as resolved. Alert will clear shortly.',
        markedTaken: 'Marked as taken.',
        venueFullToast: 'Marked as full (0 spaces left).',
        venueUpdatedToast: (available, capacity) => `Updated: ${available}/${capacity} available.`,
        offerUpdated: 'Daily offer updated.',
        offerRemoved: 'Daily offer removed.',
        privateFreeToast: 'Private spot marked as available.',
        privateTakenToast: 'Private spot marked as taken.',
        spotDeletedToast: 'Private spot listing deleted.',
        adminUpdatedSpot: 'Pin updated (Admin).',
        adminDeletedSpot: 'Pin deleted (Admin).',
      },
      errors: {
        savePin: 'Unable to save pin.',
        confirmPin: 'Unable to confirm pin.',
        updatePin: 'Unable to update pin.',
        updateVenueCount: 'Unable to update available spaces.',
        updateOffer: 'Unable to update daily offer.',
        updatePrivateStatus: 'Unable to update private spot status.',
        deleteSpot: 'Unable to delete listing.',
        adminUpdateFailed: 'Admin update failed. Check app_admins RLS policy.',
        adminDeleteFailed: 'Admin delete failed. Check app_admins RLS policy.',
      },
    },
    createSheet: {
      titleAlert: 'Report Warning or Restriction',
      titleVenue: 'Add Venue Parking',
      titlePrivate: 'Offer Private Parking',
      titleTaken: 'Report Taken Spot',
      titleFree: 'Mark Parking Spot',
      closeAria: 'Cancel adding pin',
      voiceTakenNotice: 'Voice detected status: Taken',
      voiceBackToFree: 'Switch to available',
      verifyGpsLabel: 'Verify with my GPS location (≤ 20m)',
      verifyingGpsBtn: 'Checking GPS location...',
      geofence: {
        checking: 'Checking your GPS location...',
        allowed: (distanceMeters, maxMeters) =>
          `GPS location verified (${distanceMeters} m · max ${maxMeters} m).`,
        tooFar: () =>
          'You are more than 100 m away from this point. Reporting is only possible from nearby.',
        requiredDenied:
          'Active GPS location is required to confirm a free spot. Please allow location access in your browser.',
        requiredUnavailable:
          'Active GPS location is required to confirm a free spot, but it is currently unavailable.',
        requiredTimeout:
          'GPS location request timed out. An active location is required to confirm a free spot.',
        requiredUnsupported:
          'Your browser does not support GPS location, which is required to confirm a free spot.',
        retryBtn: 'Retry GPS',
      },
      groupParking: 'Parking',
      groupAlerts: 'Warnings & Restrictions',
      options: {
        freeNowTitle: 'Spot available',
        freeNowDesc: 'Empty right now · Expires in 45 min',
        alwaysFreeTitle: 'Free parking',
        alwaysFreeDesc: 'No fee (availability may vary)',
        venueTitle: 'Venue Parking (restaurant, cafe, business)',
        venueDesc: 'Set total capacity and how many spaces are currently free',
        privateTitle: 'Private Spot (yard / driveway)',
        privateDesc: 'On-site messaging with 4-digit PIN · no phone number required',
        privateBadge: 'Chat',
        doNotParkTitle: 'Do Not Park / Driveway',
        doNotParkDesc: 'Permanent · Gate / entrance',
        noParkingTitle: 'No Parking',
        noParkingDesc: 'Permanent',
        roadworksTitle: 'Roadworks',
        roadworksDesc: 'Expires in 24h',
        policeTitle: 'Police',
        policeDesc: 'Expires in 60 min',
      },
      privateInfoBanner:
        'Drivers message you directly on-site. No phone number, Viber, or WhatsApp required.',
      privateTitleLabel: 'Label or street (optional)',
      privateTitlePlaceholder: 'e.g., Courtyard · Karađorđeva 18',
      privateDescLabel: 'Short parking details',
      privateDescPlaceholder: 'e.g., Free weekdays 8–16h, yard behind gate',
      privatePinLabel: 'Owner PIN (4 digits)',
      privatePinPlaceholder: 'e.g., 1234',
      privatePinHint: 'Only you can read messages, reply, or delete using this PIN',
      venueNameLabel: 'Venue name',
      venueNamePlaceholder: 'e.g., Restoran Mali Hlad / Cafe Centar',
      venueCapacityLabel: 'Total spaces',
      venueAvailableLabel: 'Currently free',
      venueQuickLabel: 'Quick capacity presets:',
      venueQuickPresetUnit: 'spots',
      venueAvailableFull: 'Full (0)',
      venueAvailableSummary: (available, capacity) => `${available}/${capacity} free`,
      venueAccessLabel: 'Access note (optional)',
      venueAccessPlaceholder: 'e.g., Courtyard entrance, free for guests',
      venuePinLabel: 'Venue PIN (4 digits)',
      venuePinPlaceholder: 'e.g., 1234',
      venuePinHint: 'Protects space count & offer edits',
      venueOfferLabel: 'Daily offer / perk',
      venueOfferPlaceholder: 'e.g., Free coffee with lunch',
      venueOfferHint: 'Optional · Shown to drivers',
      standardTitleLabelAlert: 'Location / street (optional)',
      standardTitleLabelSpot: 'Street or spot label (optional)',
      standardTitlePlaceholderAlert: 'e.g., Driveway at No. 14, Karađorđeva',
      standardTitlePlaceholderSpot: 'e.g., Karađorđeva curb space',
      standardDescLabelAlert: 'Note / description (optional)',
      standardDescLabelSpot: 'Short note (optional)',
      standardDescPlaceholderAlert: 'e.g., Private driveway, blocks yard entrance',
      standardDescPlaceholderSpot: 'e.g., Free after 5 PM, 2 spots open',
      quickNotes: {
        parking: [
          '1 space open',
          '2+ spaces open',
          'Free after 5 PM',
          'No permit required',
        ],
        venue: [
          'Free for guests',
          'Courtyard entrance',
          'Parking behind venue',
          'Barrier open',
        ],
        private: [
          'Free weekdays 8–16h',
          'Yard behind gate',
          'Free afternoons & weekends',
          'Space in front of house',
        ],
        alert: [
          'Private gate / driveway',
          'Garage entrance',
          'Tow-away zone',
          'Lane closed',
        ],
      },
      validation: {
        venueNameRequired: 'Please enter the venue name (e.g., restaurant, cafe, or business).',
        venuePinInvalid: 'Venue PIN must be exactly 4 digits (e.g., 1234).',
        privateDescRequired: 'Please enter short details for your private space (hours/access).',
        privatePinRequired: 'Please enter a 4-digit owner PIN (e.g., 1234).',
      },
      submit: {
        submitting: 'Publishing...',
        venue: 'Publish Venue Parking',
        private: 'Publish Private Spot',
        alert: 'Publish Warning / Restriction',
        taken: 'Publish Taken Status',
        freeParking: 'Publish Free Parking',
        free: 'Publish Available Spot',
      },
    },
    voice: {
      startBtn: 'Voice Input',
      listeningBtn: 'Listening... speak status',
      heardLabel: 'Heard:',
      notRecognized: 'Speech not recognized, please try again.',
      micDenied: 'Microphone permission denied.',
      genericError: 'Voice recognition error.',
      micUnavailable: 'Microphone is unavailable.',
    },
    pin: {
      defaultHeading: {
        freeNow: 'Spot available',
        alwaysFree: 'Free parking',
        disabledSpot: 'Accessible Parking',
        venue: 'Venue Parking',
        private: 'Private Spot',
      },
      lockBtn: 'Lock',
      lockTitle: 'Lock PIN mode',
      privateBadge: 'Private',
      privateStatusFree: 'Available',
      privateStatusTaken: 'Taken',
      venueLabel: 'Venue Parking',
      venueFullBadge: (capacity) => `Full (0/${capacity})`,
      venueAvailBadge: (available, capacity) => `${available}/${capacity} available`,
      dailyOfferTitle: 'Daily Offer',
      confirmationSingular: 'confirmation',
      confirmationPlural: 'confirmations',
      noAccessNotes: 'No access notes provided.',
      noDriverNotes: 'No additional driver notes provided.',
      directions: 'Directions',
      ownerToggleTaken: 'Mark Taken',
      ownerToggleFree: 'Mark Available',
      ownerDeleteBtn: 'Delete Listing',
      ownerConfirmDelete: 'Confirm',
      ownerCancelDelete: 'Cancel',
      ownerInboxTitle: (count) => `Incoming messages (${count})`,
      loadingMessages: 'Loading messages...',
      noMessagesYet: 'No driver messages yet for this spot.',
      yourReplyPrefix: 'Your reply:',
      replyEditPlaceholder: 'Edit reply...',
      replyPlaceholder: 'Write a reply...',
      replyBtn: 'Reply',
      driverFormTitle: 'Message owner on-site',
      nicknamePlaceholder: 'Nickname / Vehicle (e.g. Marko - grey Golf)',
      nicknameAria: 'Nickname or vehicle',
      messagePlaceholder: 'Message (e.g. Is it free today 13–15h?)',
      messageAria: 'Message to owner',
      messageSentSuccess: 'Message sent to owner on-site.',
      sendingBtn: 'Sending...',
      sendBtn: 'Send Message',
      myMessagesTitle: 'Your messages & owner replies',
      ownerReplyPrefix: 'Owner reply:',
      waitingForReply: 'Waiting for owner reply...',
      privatePinPrompt: 'Spot owner · Enter 4-digit PIN',
      venuePinPrompt: 'Venue staff · Enter 4-digit PIN to edit',
      pinPlaceholder: 'PIN (4 digits)',
      privatePinAria: '4-digit owner PIN',
      venuePinAria: '4-digit venue PIN',
      unlockBtn: 'Unlock',
      wrongPinError: 'Incorrect PIN. Please try again.',
      minusOneFree: '-1 available',
      plusOneFree: '+1 available',
      fullZero: 'Full (0)',
      allFreeBtn: 'All Available',
      editOfferLabel: 'Edit daily offer',
      offerSaved: 'Saved',
      offerInputPlaceholder: 'e.g., Free coffee with lunch',
      saveOfferBtn: 'Save',
      cooldownNotice: (mins) => `Recently verified (cooldown ${mins} min).`,
      confirmAccurateBtn: 'Confirm Accurate',
      resolveAlertBtn: 'Remove / Resolved',
      reportTakenBtn: 'Report Taken',
      takenDisabledBtn: 'Taken',
      fullDisabledBtn: 'Full',
      userLocationTitle: 'Your current location',
      newPinBadge: 'NEW PIN',
      myCarMarkerTitle: 'My parked car',
      myCarMarkerBadge: 'MY CAR',
    },
    hooks: {
      networkError:
        'No connection to the server. Check your internet connection or try again.',
      rateLimitError: 'Slow down a bit — too many updates in the last 10 minutes.',
      cooldownError: (mins) =>
        `You already verified this location recently. Try again in ${mins} min.`,
      duplicateError:
        'A similar active pin already exists within 15m. Tap it to confirm instead.',
      supabaseMissing: 'Supabase is not configured.',
      loadFailed: 'Failed to load parking spots from Supabase.',
      saveFailed: 'Could not save pin.',
      pinNotFound: 'Pin not found.',
      confirmFailed: 'Could not confirm pin.',
      venueTakenFailed: 'Could not update venue availability.',
      updateFailed: 'Could not update pin status.',
      venueCountFailed: 'Could not update available spaces.',
      offerFailed: 'Could not update daily offer.',
      privateToggleFailed: 'Could not update private spot status.',
      deleteFailed: 'Could not delete listing.',
      msgValidation: 'Please enter your nickname/vehicle and message.',
      msgLoadFailed: 'Could not load messages.',
      msgSendFailed: 'Could not send message.',
      replyValidation: 'Please enter a reply.',
      replyNotFound: 'Message not found.',
      replyFailed: 'Could not send reply.',
    },
    sos: {
      triggerBtn: 'SOS / Blocked In',
      triggerAria: 'Open SOS alert for a blocked car or manage protected plates',
      modalTitle: 'SOS / Blocked In',
      closeAria: 'Close SOS modal',
      tabs: {
        send: 'Alert Driver',
        myPlates: 'My Plate (Protection)',
      },
      sendTab: {
        privacyNote:
          'The plate is hashed with SHA-256 on your device and the raw plate is never stored on the server.',
        plateLabel: 'Blocking car license plate',
        platePlaceholder: 'e.g., ŠA-123-AB',
        formatHint:
          "Dashes and spaces don't matter — ŠA-123-AB, ŠA 123 AB, and ŠA123AB work the same.",
        normalizedPreview: 'Match format:',
        locationLabel: 'Short location hint (optional)',
        locationPlaceholder: 'e.g., Near market / driveway entrance',
        presetsLabel: 'Quick messages:',
        presets: [
          'My exit is blocked, please move your car',
          'Driveway entrance is blocked',
          'Urgent — need to leave now, please move your vehicle',
        ],
        messageLabel: 'Message to driver',
        messagePlaceholder: 'Write a short message (up to 160 chars)...',
        charCount: (len, max) => `${len}/${max}`,
        submitBtn: 'Send SOS Alert',
        submittingBtn: 'Hashing & sending...',
        sentSuccessToast: 'SOS alert sent privately.',
        validationPlate: 'Please enter a valid license plate (at least 3 characters).',
        validationMessage: 'Please enter a message for the driver (up to 160 chars).',
        sendFailed: 'Could not send SOS alert.',
        activeTrackingTitle: 'Sent SOS Alerts (Live)',
        clearTrackingAria: 'Dismiss SOS tracking card',
        statusActive: 'Waiting for owner response...',
        statusAcknowledged: 'Owner saw your alert: Coming in 2 min!',
        statusResolved: 'Owner marked their car as moved.',
        gpsNoticeWithTarget: (label) =>
          `GPS check active: you must be within 20m of "${label}".`,
        gpsNoticeNoTarget:
          'Your precise GPS location is checked before sending an SOS alert (permission required).',
        gpsCheckingBtn: 'Checking GPS location...',
        gpsTooFarError: (distanceMeters) =>
          `You must be within 20m of the location to send an SOS alert (current distance: ${distanceMeters} m).`,
        gpsDeniedError:
          'Location permission was denied. You cannot send an SOS alert without GPS verification.',
        gpsTimeoutError: 'GPS location request timed out. Please try again.',
        gpsUnavailableError: 'Unable to determine your GPS location right now.',
        gpsUnsupportedError: 'Your browser does not support GPS geolocation.',
      },
      myPlatesTab: {
        privacyBadge:
          'Your license plate stays strictly in your device storage and is never sent to the server.',
        addLabel: 'Add your plate for SOS watch',
        addPlaceholder: 'e.g., ŠA-123-AB',
        formatHint: "Dashes and spaces don't matter — ŠA-123-AB and ŠA123AB work the same.",
        addBtn: 'Save',
        limitReached: (max) => `Maximum of ${max} saved plates reached.`,
        savedCount: (count, max) => `Saved plates: ${count}/${max}`,
        emptyState:
          'No plates saved yet. Add your plate to receive instant alerts if you accidentally block someone.',
        removeAria: (plate) => `Remove plate ${plate}`,
        localHashPrefix: 'Local SHA-256:',
        invalidPlate: 'Please enter a valid plate (at least 3 characters).',
        duplicatePlate: 'This plate is already saved.',
      },
      listener: {
        alertTitle: (plate) => `SOS Alert for ${plate}:`,
        comingIn2MinBtn: 'Coming in 2 min',
        acknowledgedBadge: 'Confirmed: Coming in 2 min',
        movedCarBtn: 'I moved my car',
        updatingBtn: 'Updating...',
        closeBannerAria: 'Dismiss notification',
        updateFailed: 'Failed to update SOS status.',
        proofRejected: 'Could not verify ownership of this license plate.',
        proofMismatchWithActive: (activePlates, shortHash) =>
          `Cannot verify ownership: saved plate (${activePlates}) does not match this SOS alert hash (#${shortHash}).`,
        proofMismatchNoSaved: (shortHash) =>
          `No saved plate matches this SOS alert hash (#${shortHash}). Save your plate in "My Car" or SOS settings.`,
        globalToastTitle: 'New nearby SOS alert:',
        thatsMyCarBtn: "That's the car I'm driving",
        enterPlateLabel: 'Enter the plate of the car you are driving to respond:',
        enterPlatePlaceholder: 'e.g., ŠA-123-AB',
        cancelClaimBtn: 'Cancel',
        invalidPlate: 'Please enter a valid plate (at least 3 characters).',
        wrongPlateError: 'That plate does not match this SOS alert.',
        wrongPlateMismatch: (enteredPlate, shortHash) =>
          `Plate ${enteredPlate} does not match this SOS alert hash (#${shortHash}).`,
      },
    },
    howItWorks: {
      triggerBtn: 'How it works',
      triggerAria: 'Open How Saobraćaj Šabac Uživo works guide',
      modalTitle: 'How Saobraćaj Šabac Uživo Works',
      modalSubtitle: 'Quick guide for drivers, venues, and private hosts',
      closeAria: 'Close guide',
      gotItBtn: 'Got it',
      tabs: {
        main: 'Main Guide',
        venues: 'Venues',
        private: 'Private Hosts',
        privacy: 'Privacy & Security',
      },
      tabContent: {
        main: {
          heading: 'Live Map, Car Locator & SOS',
          intro: 'Everything you need to park faster in Šabac in one place:',
          bullets: [
            {
              title: 'Real-time community map',
              body: 'See live free street spots, accessible spaces, parking restrictions, roadworks, and police alerts across Šabac.',
            },
            {
              title: 'Community verification ("Confirm Accurate")',
              body: 'Drivers verify active pins with one tap so everyone sees fresh, reliable availability and alerts.',
            },
            {
              title: 'Car Locator ("Save My Car")',
              body: 'Saves your parked GPS location strictly on your phone (localStorage) — never sent to any server.',
            },
            {
              title: '"SOS / Blocked In"',
              body: 'Enter a blocking car’s plate to send an anonymous 30-minute SOS alert. Saving your own plate locally in localStorage alerts you if someone needs you to move — zero raw plates or tracking on the server.',
            },
          ],
        },
        venues: {
          heading: 'For Cafes, Restaurants & Businesses',
          intro: 'Help guests find your lot quickly and share live availability:',
          bullets: [
            {
              title: 'Venue parking pin with capacity & notes',
              body: 'Publish your venue’s parking pin with total capacity, current free spots, entrance directions, and an optional daily offer.',
            },
            {
              title: 'Protected by a 4-digit PIN',
              body: 'Only staff with your 4-digit PIN can update free/full status, spot counts, or daily offers with a single tap.',
            },
          ],
        },
        private: {
          heading: 'For Private Yards & Driveways',
          intro: 'Share an available private space without exposing personal contact info:',
          bullets: [
            {
              title: 'Post availability hours with owner PIN',
              body: 'Pin an available yard or driveway spot with access hours/notes and lock management behind your 4-digit owner PIN.',
            },
            {
              title: 'On-site direct messaging',
              body: 'Drivers message you directly on the website — no phone numbers, Viber, or WhatsApp are ever shared.',
            },
          ],
          disclaimerTitle: 'Important Notice',
          disclaimerBody:
            'This platform is strictly informational, does not mediate payments or transactions, and users make any arrangements directly at their own discretion.',
        },
        privacy: {
          heading: 'Privacy & Security First',
          intro: 'Built so your personal data never leaves your device:',
          bullets: [
            {
              title: 'No accounts, no GPS tracking',
              body: 'No required sign-up, no user tracking profiles, and no stored GPS movement history.',
            },
            {
              title: '100% on-device local storage',
              body: 'Your saved license plates and parked car location stay strictly on your device in localStorage.',
            },
            {
              title: 'SHA-256 cryptographic SOS verification',
              body: 'License plates are converted into one-way SHA-256 hashes before transmission — raw plates are never stored in the database.',
            },
          ],
          trustNote:
            'All plate matching and car location storage happen exclusively in your browser.',
        },
      },
    },
    admin: {
      triggerBtn: 'Admin',
      triggerAria: 'Open Admin PIN unlock modal',
      activeBadge: 'Admin active',
      logoutBtn: 'Lock admin',
      modalTitle: 'Admin Mode',
      modalSubtitle: 'Moderate parking pins and active SOS alerts',
      closeAria: 'Close Admin modal',
      pinLabel: 'Enter Admin PIN',
      pinPlaceholder: 'Enter Admin PIN...',
      unlockBtn: 'Unlock',
      verifyingBtn: 'Verifying...',
      cancelBtn: 'Cancel',
      invalidPinError: 'Incorrect Admin PIN.',
      verifyFailedError: 'Admin PIN verification failed.',
      unlockedNotice: 'Admin mode is active on this device.',
      editBtn: 'Edit',
      editSpotHeading: 'Edit Marker (Admin)',
      fieldTitle: 'Title',
      fieldStatus: 'Status',
      fieldIsFree: 'Available',
      fieldVenueName: 'Venue / spot name',
      fieldCapacity: 'Capacity',
      fieldAvailable: 'Available spots',
      fieldDescription: 'Description',
      fieldAccessNote: 'Access note',
      fieldOffer: 'Daily offer',
      saveBtn: 'Save',
      savingBtn: 'Saving...',
      deleteBtn: 'Delete',
      deletingBtn: 'Deleting...',
      confirmPinDelete: 'Permanently delete this pin?',
      confirmSosDelete: 'Delete this SOS alert?',
      confirmBtn: 'Confirm',
      cancelDeleteBtn: 'Cancel',
      activeSosHeading: 'Active SOS Alerts (Admin)',
      loadingSos: 'Loading active SOS alerts...',
      noActiveSos: 'No active SOS alerts.',
      sosDeletedToast: 'SOS alert deleted (Admin).',
      sosDeleteFailed: 'Failed to delete SOS alert. Check your app_admins RLS policy.',
    },
    notifications: {
      triggerBtn: 'Notifications',
      triggerAria: 'Live notification settings',
      panelTitle: 'Live Notifications',
      panelSubtitle: 'Instant alerts for new SOS calls and newly posted spots',
      closeAria: 'Close notification settings',
      enableBtn: 'Enable notifications',
      disableBtn: 'Turn off notifications',
      enablingBtn: 'Requesting...',
      statusOn: 'Notifications are enabled on this device.',
      statusOff: 'Notifications are turned off.',
      statusBlocked:
        'Permission is blocked in browser settings. Open site settings and allow Location/Notifications.',
      statusUnsupported: 'This browser or window does not support notifications.',
      includeSpotsLabel: 'Also notify about new parking spots',
      iosHintTitle: 'Notifications on iPhone',
      iosHintBody:
        'For notifications on iPhone, first add the app to your Home Screen (Share -> Add to Home Screen).',
      sosTitleMatched: 'SOS: Your vehicle is blocking someone!',
      sosTitlePublic: 'New SOS alert in Šabac',
      sosPlateMatched: (plate) => `Plate ${plate}`,
      sosPlateHash: (shortHash) => `Plate hash #${shortHash}`,
      spotTitle: (statusLabel) => `New pin: ${statusLabel}`,
      spotBodyFallback: 'A new parking spot was added to the Šabac map.',
      testBtn: 'Send test notification',
      testTitle: 'Saobraćaj Šabac Uživo · Test SOS Notification',
      testBody: 'Notifications are working properly on this device!',
      testSentSw: 'Test notification sent (PWA / Service Worker).',
      testSentBrowser: 'Test notification sent (Browser Notification).',
      testFailedNotEnabled: 'Enable notifications above first.',
      testFailedBlocked: 'Notifications are blocked in your browser.',
      testFailedUnsupported: 'System notifications are unsupported in this browser.',
    },
    taxi: {
      triggerBtn: 'Taxi',
      triggerAria: 'Open live taxi radar and nearest taxi list',
      drawerTitle: 'Live Taxi Radar',
      drawerSubtitle: 'Active taxis in Šabac within the last 30 min',
      closeAria: 'Close taxi panel',
      showLayerLabel: 'Show taxis on map',
      hideLayerLabel: 'Hide taxi layer',
      tabs: {
        nearest: 'Nearest taxi',
        driver: 'Taxi mode',
      },
      nearest: {
        emptyTitle: 'No active taxis right now',
        emptyBody: 'Once drivers enable Taxi mode, they will appear here and on the map live.',
        enableGpsHint: 'Allow location access to sort taxis by straight-line distance.',
        locateMeBtn: 'Find my location',
        countLabel: (count) => `Active vehicles: ${count}`,
        distanceUnknown: 'Distance unavailable',
        freshNow: 'Just now',
        freshCompactLive: 'live',
        freshMinsAgo: (mins) => `${mins} min ago`,
        callBtn: 'Call',
        routeBtn: 'Route',
        focusOnMapBtn: 'Show on map',
        schemaMissingNotice:
          'Taxi radar table is not set up on the server yet (apply 003_taxi_radar.sql).',
        popupSubtitle: 'Active taxi vehicle',
        markerPrefix: 'TAXI',
        legendLabel: 'Live taxi (30m)',
      },
      driver: {
        privacyNote:
          'Zero movement history — only your latest coordinates and timestamp are stored, overwriting the previous spot.',
        pinLabel: 'Driver PIN (from owner)',
        pinPlaceholder: 'Enter assigned PIN',
        codeLabel: 'Vehicle / driver code',
        codePlaceholder: 'e.g., TX-12',
        associationLabel: 'Association (optional)',
        associationPlaceholder: 'e.g., Šabac Taxi',
        phoneLabel: 'Phone number',
        phonePlaceholder: 'e.g., +381 64 123 4567',
        activateBtn: 'Start Taxi mode',
        activatingBtn: 'Starting GPS...',
        refreshNowBtn: 'Update location now',
        offlineBtn: 'Go offline',
        goingOfflineBtn: 'Going offline...',
        liveBadge: 'LIVE ON MAP',
        refreshNote: 'Location automatically refreshes every 25s while the tab/PWA is active.',
        lastSentLabel: 'Last sent:',
        pausedTabNote: 'Refreshing paused while this tab is in the background.',
        validationPin: 'Enter the PIN provided by the owner.',
        validationCode: 'Enter a vehicle or driver code (e.g., TX-12).',
        validationPhone: 'Enter a valid phone number.',
        invalidPinError: 'Incorrect Taxi mode PIN. Please check and try again.',
        schemaMissingError:
          'The upsert_taxi_location RPC is not configured in Supabase yet (003_taxi_radar.sql).',
        gpsUnavailableError: 'GPS location is unavailable on this device.',
        gpsDeniedError: 'Allow GPS location access to share your taxi position.',
        updateFailedError: 'Failed to update taxi location.',
        activatedToast: (code) => `Taxi ${code} is now live on the map.`,
        offlineToast: 'You are now offline.',
        coordsLabel: 'Current coordinates:',
        rpcErrorCodeLabel: 'Code',
        rpcErrorMessageLabel: 'Message',
        rpcErrorDetailsLabel: 'Details',
        rpcErrorHintLabel: 'Hint',
        rpcErrorHostLabel: 'Supabase host',
      },
      loadFailed: 'Could not load active taxis.',
    },
    buses: {
      triggerBtn: 'City Buses',
      triggerAria: 'Open City Buses and bus driver broadcast panel',
      drawerTitle: 'City Buses',
      drawerSubtitle: 'Duga & Mačva Express live on the Šabac map',
      closeAria: 'Close city buses panel',
      showLayerLabel: 'Show buses',
      hideLayerLabel: 'Hide buses',
      legendLabel: 'City bus',
      tabs: {
        lines: 'Routes',
        driver: 'Bus Driver',
      },
      realtimeUnavailable:
        'Supabase Realtime is not configured — live bus tracking is temporarily unavailable.',
      activeBusesHeading: (count) => `Active buses: ${count}`,
      channelConnected: 'Live connected',
      channelConnecting: 'Connecting...',
      channelOffline: 'Offline',
      emptyTitle: 'No active buses right now',
      emptyBody: 'Once drivers start a shift in the Bus Driver tab, they will appear live here.',
      routesHeading: 'Šabac routes (tap to preview path)',
      clearRouteBtn: 'Hide route',
      filterAll: 'All',
      stopsCount: (count) => `${count} stops`,
      selectiveHint:
        'For fast map performance, the route line renders only for the selected route or tapped bus (no stop markers).',
      noStopsNotice:
        'Only active vehicles and route lines are shown on the map (no stop markers).',
      focusBtn: 'Map',
      directionOutbound: 'Outbound',
      directionReturn: 'Return',
      nextStopLabel: 'Nearest upcoming stop',
      nextStopShort: 'Next',
      stopNumber: (current, total) => `Stop ${current}/${total}`,
      freshNow: 'just now',
      freshCompactLive: 'live',
      freshSecondsAgo: (sec) => `${sec}s ago`,
      freshMinsAgo: (mins) => `${mins} min ago`,
      statusLive: 'LIVE',
      statusSchedule: 'Schedule',
      statusJustNow: 'just now',
      showOnMapBtn: 'Show on map',
      searchPlaceholder: 'Search route or village (e.g. Badovinci, Volujac...)',
      searchNoResults: 'No routes match your search.',
      categoryCity: 'City',
      categorySuburban: 'Suburban',
      driver: {
        broadcastNote:
          "During a shift, only the vehicle's latest GPS location is stored in the database (no movement history) and it automatically expires after 3 minutes of inactivity.",
        driverEntryNote:
          'This PIN is exclusively for drivers to enable GPS sharing. After signing in, your local route is suggested and can always be changed manually.',
        routeSearchPlaceholder: 'Filter route or village (e.g. Letnjikovac)...',
        noRouteMatch: 'No matching routes found.',
        pinLabelOptional: 'Driver PIN (optional)',
        pinLabelRequired: 'Driver PIN (required)',
        pinPlaceholder: 'Enter PIN',
        pinOptionalHint: 'PIN is verified via the database (bus_drivers).',
        invalidPinError: 'Incorrect bus driver PIN.',
        pinVerifyingBtn: 'Verifying PIN...',
        pinCooldownBtn: (seconds) => `Wait ${seconds}s...`,
        pinCooldownError: (seconds) => `Too many attempts. Please wait ${seconds}s before trying again.`,
        operatorLabel: 'Operator',
        routeLabel: 'Route',
        assignedCodeLabel: 'Assigned shift code',
        copyCodeAria: 'Copy line code',
        copiedToast: (code) => `Copied line code ${code}.`,
        directionLabel: 'Direction',
        startShiftBtn: 'Start Shift',
        stopShiftBtn: 'Stop Shift',
        liveBadge: 'LIVE',
        wakeLockOn: 'Screen wake lock on',
        wakeLockOff: 'Wake lock unavailable',
        lastSentLabel: 'Last sent:',
        waitingGps: 'Waiting for first GPS fix...',
        startedToast: (code) => `Shift ${code} is now live.`,
        stoppedToast: 'Shift stopped.',
        geoDenied: 'Allow GPS location access to broadcast the bus position.',
        geoUnavailable: 'GPS location is unavailable on this device.',
        geoTimeout: 'GPS signal timed out — check signal outdoors.',
        geoUnknown: 'Unable to read GPS location.',
        geoOutOfBounds: 'GPS location is outside the Šabac area — broadcast blocked.',
        trackingDisabledNotice: 'Live bus tracking is temporarily disabled by an administrator.',
      },
    },
    adminPage: {
      brandTitle: 'Saobraćaj Šabac Uživo · Admin',
      backToMap: 'Back to map',
      logoutBtn: 'Sign out',
      supabaseMissing: 'Supabase is not configured in this environment.',
      verifyingAccess: 'Verifying admin access...',
      loginTitle: 'Admin Sign In',
      loginSubtitle: 'Sign in with a Supabase account listed in app_admins.',
      emailLabel: 'Email address',
      passwordLabel: 'Password',
      signInBtn: 'Sign in',
      signingInBtn: 'Signing in...',
      invalidCredentials: 'Invalid email or password.',
      unauthorizedTitle: 'Access denied',
      unauthorizedBody: 'This account is not listed in app_admins.',
      accessCheckFailed: 'Failed to verify admin status.',
      appAdminsMissing: 'The app_admins table does not exist yet. Run the SQL snippet in Supabase SQL Editor.',
      dashboardTitle: 'Verified Admin Dashboard',
      refreshBtn: 'Refresh',
      loadingLabel: 'Loading...',
      busToggleTitle: 'Live Bus Tracking',
      busToggleSubtitle: 'Quickly hide or disable the live bus map layer and shift broadcasts.',
      busStatusVisible: 'Enabled (visible)',
      busStatusHidden: 'Disabled (hidden)',
      sosHeading: 'Active / Recent SOS Alerts',
      noSosAlerts: 'No SOS alerts found.',
      sosLoadError: 'Failed to load SOS alerts.',
      sosDeleteError: 'Failed to delete SOS alert. Check your app_admins RLS policy.',
      deleteBtn: 'Delete',
      deletingBtn: 'Deleting...',
      confirmDeleteBtn: 'Confirm',
      cancelBtn: 'Cancel',
      driversHeading: 'Bus Drivers (PIN Management)',
      driversTableMissing: 'The bus_drivers table does not exist yet. Run 005_admin_and_bus_drivers.sql in Supabase SQL Editor.',
      driversLoadError: 'Failed to load bus drivers.',
      driverValidation: 'Enter both a driver name and a PIN code.',
      driverAddError: 'Could not add driver (verify the PIN is unique).',
      driverToggleError: 'Could not update driver status.',
      driverDeleteError: 'Could not delete driver.',
      driverNamePlaceholder: 'Driver name',
      driverPinPlaceholder: 'Unique PIN',
      addDriverBtn: 'Add',
      addingBtn: 'Adding...',
      noDrivers: 'No bus drivers added yet.',
      showPinsBtn: 'Show PINs',
      hidePinsBtn: 'Hide PINs',
      activeStatus: 'Active',
      disabledStatus: 'Disabled',
      disablePinBtn: 'Disable PIN',
      enablePinBtn: 'Enable PIN',
      editBtn: 'Edit',
      searchPlaceholder: 'Search by title, note...',
      freeLabel: 'Available',
      occupiedLabel: 'Occupied',
      noSpots: 'No records match this filter.',
      spotsLoadError: 'Failed to load parking spots.',
      spotsUpdateError: 'Failed to update record. Check app_admins RLS policy.',
      spotsDeleteError: 'Failed to delete record. Check app_admins RLS policy.',
      sosUpdateError: 'Failed to update SOS alert.',
      locationHintPlaceholder: 'Location hint (optional)',
      taxisHeading: 'Taxi Drivers (taxi_drivers)',
      taxisTableMissing: 'The taxi_drivers table is not available.',
      taxisLoadError: 'Failed to load taxi drivers.',
      taxisUpdateError: 'Failed to update taxi driver.',
      taxisDeleteError: 'Failed to delete taxi driver.',
      noTaxis: 'No taxi drivers found.',
      taxiAssociationPlaceholder: 'Association',
      taxiPhonePlaceholder: 'Phone',
      tabs: {
        spots: 'Map / Parking',
        sos: 'SOS Alerts',
        busDrivers: 'Bus Drivers',
        taxiDrivers: 'Taxi Drivers',
      },
      spotFilters: {
        all: 'All',
        private: 'Private parking',
        venues: 'Venues',
        alerts: 'Alerts',
      },
      confirmBusBtn: 'Verify bus schedule freshness',
      confirmTaxiBtn: 'Verify taxi list freshness',
      confirmingMetaBtn: 'Saving...',
      metaHeading: 'Data freshness verification (app_meta)',
      metaLastVerified: (dateLabel) => `Last verified: ${dateLabel}`,
      metaNotVerified: 'Not verified yet',
      metaUpdatedSuccess: 'Last verified timestamp updated.',
      metaUpdateError: 'Failed to update app_meta table.',
    },
    freshness: {
      busBannerText: (formattedDate) =>
        `Last verified: ${formattedDate} Live GPS location is visible when a driver is active on the route; otherwise the informational timetable applies.`,
      taxiBannerText: (formattedDate) =>
        `Last verified: ${formattedDate} The taxi service list is for informational purposes.`,
    },
    antiAbuse: {
      outOfBoundsError: 'Coordinates are outside the Šabac area.',
      cooldownError: (seconds) => `Please wait ${seconds}s before submitting another report.`,
    },
  },
};
