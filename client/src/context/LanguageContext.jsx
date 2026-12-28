import React, { createContext, useContext, useState } from 'react';

const LANG_KEY = 'aurelia_hms_lang';

const TRANSLATIONS = {
  en: {
    dashboard: 'Dashboard',
    rooms: 'Rooms',
    reservations: 'Reservations',
    guests: 'Guests',
    payments: 'Payments',
    reports: 'Reports',
    settings: 'Settings',
    housekeeping: 'Housekeeping',
    maintenance: 'Maintenance',
    calendar: 'Booking Calendar',
    invoices: 'Invoices',
    employees: 'Employees',
    restaurant: 'Restaurant & Room Service',
    inventory: 'Inventory',
    notifications: 'Notifications',
    feedback: 'Customer Feedback',
    main_menu: 'Main Menu',
    operations: 'Operations & Billing',
    management: 'Services & Insights',
    sign_out: 'Sign Out',
    new_booking: 'New Booking',
    night: 'Night',
    light: 'Light',
    welcome: 'Welcome to Hotel Management System',
  },
  am: {
    dashboard: 'ዳሽቦርድ',
    rooms: 'ክፍሎች',
    reservations: 'ቦታ ማስያዣዎች',
    guests: 'እንግዶች',
    payments: 'ክፍያዎች',
    reports: 'ሪፖርቶች',
    settings: 'ቅንብሮች',
    housekeeping: 'ጽዳት አስተዳደር',
    maintenance: 'ጥገና አስተዳደር',
    calendar: 'የቦታ ማስያዣ ቀን መቁጠሪያ',
    invoices: 'ደረሰኞች እና ፋክቱር',
    employees: 'ሰራተኞች',
    restaurant: 'ምግብ ቤት እና ክፍል አገልግሎት',
    inventory: 'ክምችት አስተዳደር',
    notifications: 'ማሳወቂያዎች',
    feedback: 'የደንበኛ አስተያየት',
    main_menu: 'ዋና ማውጫ',
    operations: 'ስራዎች እና ክፍያ',
    management: 'አገልግሎቶች እና ትንተና',
    sign_out: 'ውጣ',
    new_booking: 'አዲስ ቦታ ማስያዝ',
    night: 'ጨለማ',
    light: 'ብርሃን',
    welcome: 'እንኳን ወደ ሆቴል አስተዳደር ስርዓት በደህና መጡ',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'am' ? 'am' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = (next) => {
    const safe = next === 'am' ? 'am' : 'en';
    setLangState(safe);
    try {
      localStorage.setItem(LANG_KEY, safe);
    } catch {
      // ignore
    }
  };

  const t = (key, fallback) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || fallback || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang: () => setLang(lang === 'en' ? 'am' : 'en'), t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
