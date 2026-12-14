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
  };
  statusLabels: Record<SpotStatus, string>;
  pinLabels: {
    free: string;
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
    loading: string;
    emptyTitle: {
      alerts: string;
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
    };
    errors: {
      savePin: string;
      confirmPin: string;
      updatePin: string;
      updateVenueCount: string;
      updateOffer: string;
      updatePrivateStatus: string;
      deleteSpot: string;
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
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  sr: {
    meta: {
      title: 'Parkingsabac — Besplatan parking uživo u Šapcu',
      description:
        'Mapa slobodnih parking mesta, parkinga lokala, privatnih parkinga i upozorenja u Šapcu u realnom vremenu.',
    },
    header: {
      brand: 'Parkingsabac',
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
      iosTitle: 'Instaliraj Parkingsabac na iOS',
      closeAria: 'Zatvori uputstvo za instalaciju',
      iosStep1Pre: 'Dodirnite',
      iosShare: 'Podeli (Share)',
      iosStep1Post: 'dugme u Safariju.',
      iosStep2Pre: 'Skrolujte nadole i izaberite',
      iosAddHome: 'Dodaj na početni ekran',
      gotIt: 'Razumem',
    },
    statusLabels: {
      free_now: 'Slobodno sada',
      always_free: 'Uvek slobodno',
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
      free: 'SLOBODNO',
      taken: 'ZAUZETO',
      stop: 'STOP',
      noParkingShort: 'ZABRANA',
      roadworksShort: 'RADOVI',
      policeShort: 'POL',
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
        venues: 'Lokali',
        private: 'Privatno',
        alerts: 'Upozorenja',
      },
      legend: {
        free45: 'Slobodno (45m)',
        alwaysFree: 'Uvek slobodno',
        venues: 'Lokali',
        private: 'Privatno',
        doNotPark: 'Ne parkiraj',
        noParking: 'Zabrana',
        roadworks24h: 'Radovi (24h)',
        police60m: 'Policija (60m)',
      },
      loading: 'Učitavanje mape parkinga uživo...',
      emptyTitle: {
        alerts: 'Još nema aktivnih upozorenja',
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
      gpsDenied: 'Pristup lokaciji je odbijen. Dodirnite bilo gde na mapi da označite mesto.',
      gpsCarUnavailable: 'GPS nije dostupan u ovom pregledaču.',
      gpsCarDenied: 'Dozvolite pristup GPS lokaciji da biste sačuvali mesto auta.',
      openStreetFallback: 'Slobodno ulično mesto',
      alwaysFreeFallback: 'Stalno slobodno mesto',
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
      },
      toasts: {
        created: {
          free_now: 'Slobodno mesto je objavljeno na 45 minuta.',
          always_free: 'Uvek slobodno mesto je objavljeno.',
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
        confirmedAlwaysFree: 'Stalno slobodno mesto je potvrđeno.',
        confirmedFreeNow: 'Tačnost potvrđena! Mesto produženo na 45 min.',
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
      },
      errors: {
        savePin: 'Nije uspelo čuvanje pina.',
        confirmPin: 'Nije uspela potvrda pina.',
        updatePin: 'Nije uspelo ažuriranje pina.',
        updateVenueCount: 'Nije uspelo ažuriranje slobodnih mesta.',
        updateOffer: 'Nije uspela izmena dnevne ponude.',
        updatePrivateStatus: 'Nije uspela izmena statusa privatnog mesta.',
        deleteSpot: 'Nije uspelo brisanje objave.',
      },
    },
    createSheet: {
      titleAlert: 'Prijavi zabranu ili upozorenje',
      titleVenue: 'Dodaj parking lokala',
      titlePrivate: 'Ponudi privatno mesto',
      titleTaken: 'Prijavi zauzeto mesto',
      titleFree: 'Označi slobodno parking mesto',
      closeAria: 'Otkaži dodavanje pina',
      voiceTakenNotice: 'Glasom izabran status: Zauzeto',
      voiceBackToFree: 'Vrati na slobodno',
      groupParking: 'Parking',
      groupAlerts: 'Zabrane i upozorenja',
      options: {
        freeNowTitle: 'Slobodno sada',
        freeNowDesc: 'Ističe za 45 min',
        alwaysFreeTitle: 'Uvek slobodno',
        alwaysFreeDesc: 'Stalno slobodno mesto',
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
        freeNow: 'Slobodno parking mesto',
        alwaysFree: 'Uvek slobodno mesto',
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
  },
  en: {
    meta: {
      title: 'Parkingsabac — Live Free Parking Map in Šabac',
      description:
        'Real-time crowdsourced map of free street parking, venue parking, private spaces, and driver alerts in Šabac.',
    },
    header: {
      brand: 'Parkingsabac',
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
      iosTitle: 'Install Parkingsabac on iOS',
      closeAria: 'Close install instructions',
      iosStep1Pre: 'Tap the',
      iosShare: 'Share',
      iosStep1Post: 'button in Safari.',
      iosStep2Pre: 'Scroll down and select',
      iosAddHome: 'Add to Home Screen',
      gotIt: 'Got it',
    },
    statusLabels: {
      free_now: 'Free Now',
      always_free: 'Always Free',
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
      free: 'FREE',
      taken: 'TAKEN',
      stop: 'STOP',
      noParkingShort: 'NO PARK',
      roadworksShort: 'WORKS',
      policeShort: 'POLICE',
      full: 'Full',
      freeCount: (available, capacity) => `${available}/${capacity} free`,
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
        free: 'Free',
        venues: 'Venues',
        private: 'Private',
        alerts: 'Alerts',
      },
      legend: {
        free45: 'Free (45m)',
        alwaysFree: 'Always Free',
        venues: 'Venues',
        private: 'Private',
        doNotPark: 'Do Not Park',
        noParking: 'No Parking',
        roadworks24h: 'Roadworks (24h)',
        police60m: 'Police (60m)',
      },
      loading: 'Loading live parking map...',
      emptyTitle: {
        alerts: 'No active alerts reported yet',
        venues: 'No venue parking added yet',
        private: 'No private parking spots posted yet',
        default: 'No active free spots reported yet',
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
      gpsDenied: 'Location access denied. Tap anywhere on the map to mark a spot.',
      gpsCarUnavailable: 'GPS is unavailable in this browser.',
      gpsCarDenied: 'Allow GPS location access to save your parked car spot.',
      openStreetFallback: 'Open street space',
      alwaysFreeFallback: 'Permanent free spot',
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
      },
      toasts: {
        created: {
          free_now: 'Free spot published for 45 minutes.',
          always_free: 'Always-free spot published.',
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
        confirmedAlwaysFree: 'Always-free spot confirmed.',
        confirmedFreeNow: 'Confirmed! Spot timer refreshed for 45 min.',
        venueReportedTaken: (available, capacity) =>
          `Reported taken: ${available}/${capacity} free.`,
        alertResolved: 'Marked as resolved. Alert will clear shortly.',
        markedTaken: 'Marked as taken.',
        venueFullToast: 'Marked as full (0 spaces left).',
        venueUpdatedToast: (available, capacity) => `Updated: ${available}/${capacity} free.`,
        offerUpdated: 'Daily offer updated.',
        offerRemoved: 'Daily offer removed.',
        privateFreeToast: 'Private spot marked as free.',
        privateTakenToast: 'Private spot marked as taken.',
        spotDeletedToast: 'Private spot listing deleted.',
      },
      errors: {
        savePin: 'Unable to save pin.',
        confirmPin: 'Unable to confirm pin.',
        updatePin: 'Unable to update pin.',
        updateVenueCount: 'Unable to update available spaces.',
        updateOffer: 'Unable to update daily offer.',
        updatePrivateStatus: 'Unable to update private spot status.',
        deleteSpot: 'Unable to delete listing.',
      },
    },
    createSheet: {
      titleAlert: 'Report Warning or Restriction',
      titleVenue: 'Add Venue Parking',
      titlePrivate: 'Offer Private Parking',
      titleTaken: 'Report Taken Spot',
      titleFree: 'Mark Free Parking Spot',
      closeAria: 'Cancel adding pin',
      voiceTakenNotice: 'Voice detected status: Taken',
      voiceBackToFree: 'Switch to free',
      groupParking: 'Parking',
      groupAlerts: 'Warnings & Restrictions',
      options: {
        freeNowTitle: 'Free Now',
        freeNowDesc: 'Auto-expires in 45 min',
        alwaysFreeTitle: 'Always Free',
        alwaysFreeDesc: 'Permanent free spot',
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
        free: 'Publish Free Spot',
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
        freeNow: 'Free Parking Spot',
        alwaysFree: 'Always Free Spot',
        disabledSpot: 'Accessible Parking',
        venue: 'Venue Parking',
        private: 'Private Spot',
      },
      lockBtn: 'Lock',
      lockTitle: 'Lock PIN mode',
      privateBadge: 'Private',
      privateStatusFree: 'Free',
      privateStatusTaken: 'Taken',
      venueLabel: 'Venue Parking',
      venueFullBadge: (capacity) => `Full (0/${capacity})`,
      venueAvailBadge: (available, capacity) => `${available}/${capacity} free`,
      dailyOfferTitle: 'Daily Offer',
      confirmationSingular: 'confirmation',
      confirmationPlural: 'confirmations',
      noAccessNotes: 'No access notes provided.',
      noDriverNotes: 'No additional driver notes provided.',
      directions: 'Directions',
      ownerToggleTaken: 'Mark Taken',
      ownerToggleFree: 'Mark Free',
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
      minusOneFree: '-1 free',
      plusOneFree: '+1 free',
      fullZero: 'Full (0)',
      allFreeBtn: 'All Free',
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
  },
};
