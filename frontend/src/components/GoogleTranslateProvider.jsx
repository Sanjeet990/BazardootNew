import { useState, useEffect, useRef } from 'react';
import { Globe, Check, ChevronDown, Languages, Search, X } from 'lucide-react';

export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', flag: '🇺🇸' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', flag: '🇮🇳' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', native: 'मराठी', flag: '🇮🇳' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', flag: '🇮🇳' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', flag: '🇮🇳' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', flag: '🇮🇳' },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', flag: '🇮🇳' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', flag: '🇮🇳' },
  { code: 'ur', name: 'Urdu', native: 'اردو', flag: '🇵🇰' },
  { code: 'es', name: 'Spanish', native: 'Español', flag: '🇪🇸' },
  { code: 'fr', name: 'French', native: 'Français', flag: '🇫🇷' },
  { code: 'de', name: 'German', native: 'Deutsch', flag: '🇩🇪' },
  { code: 'ar', name: 'Arabic', native: 'العربية', flag: '🇸🇦' },
];

/**
 * Google Translate Provider & Portal Wrapper
 * Wraps the whole portal and translates the entire website to selected language.
 */
export default function GoogleTranslateProvider({ children }) {
  const [selectedLang, setSelectedLang] = useState(() => {
    try {
      const match = document.cookie.match(/googtrans=\/en\/([a-zA-Z-]+)/);
      if (match && match[1]) return match[1];
      return localStorage.getItem('bd_selected_lang') || 'en';
    } catch {
      return 'en';
    }
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const initializedRef = useRef(false);

  // Initialize Google Translate Element once
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    // Define the global callback
    window.googleTranslateElementInit = function () {
      if (window.google?.translate?.TranslateElement) {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: 'en',
            includedLanguages: LANGUAGES.map((l) => l.code).join(','),
            layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE,
            autoDisplay: false,
          },
          'google_translate_element'
        );
      }
    };

    // Inject Google Translate script if not already present
    const existingScript = document.getElementById('google-translate-script');
    if (!existingScript) {
      const script = document.createElement('script');
      script.id = 'google-translate-script';
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  // Apply language translation by setting Google Translate cookies and triggering change
  const applyLanguage = (langCode) => {
    setSelectedLang(langCode);
    localStorage.setItem('bd_selected_lang', langCode);

    // Set cookie for both current domain and root path
    const cookieValue = `/en/${langCode}`;
    document.cookie = `googtrans=${cookieValue}; path=/;`;
    if (window.location.hostname) {
      document.cookie = `googtrans=${cookieValue}; path=/; domain=${window.location.hostname};`;
      document.cookie = `googtrans=${cookieValue}; path=/; domain=.${window.location.hostname};`;
    }

    // Try changing Google Translate select directly
    const select = document.querySelector('#google_translate_element select');
    if (select) {
      select.value = langCode;
      select.dispatchEvent(new Event('change'));
    } else {
      // Reload page to let Google Translate read new cookie
      window.location.reload();
    }

    setModalOpen(false);
  };

  const filteredLanguages = LANGUAGES.filter(
    (lang) =>
      lang.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.native.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentLangObj = LANGUAGES.find((l) => l.code === selectedLang) || LANGUAGES[0];

  return (
    <>
      {/* Hidden Google Translate container and cleanup styles */}
      <div id="google_translate_element" className="hidden" aria-hidden="true" />

      <style>{`
        /* Hide intrusive Google Translate Banner & Popups */
        .goog-te-banner-frame.skiptranslate,
        .goog-te-banner-frame {
          display: none !important;
          visibility: hidden !important;
        }
        body {
          top: 0px !important;
          position: static !important;
        }
        #goog-gt-tt, .goog-te-balloon-frame {
          display: none !important;
        }
        .goog-text-highlight {
          background: none !important;
          box-shadow: none !important;
        }
      `}</style>

      {/* Floating Language Switcher Trigger (Accessible on all screens) */}
      <div className="fixed bottom-20 md:bottom-6 left-4 md:left-6 z-50">
        <button
          onClick={() => setModalOpen(true)}
          type="button"
          aria-label="Translate Website"
          className="flex items-center space-x-2 px-3 py-2.5 rounded-full shadow-xl 
                     bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 
                     border border-slate-200 dark:border-slate-800 
                     hover:border-sky-500 dark:hover:border-sky-500 
                     hover:shadow-2xl transition-all duration-200 backdrop-blur-md group"
        >
          <span className="text-base shrink-0 leading-none">{currentLangObj.flag}</span>
          <span className="text-xs font-bold tracking-tight">{currentLangObj.native}</span>
          <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 group-hover:rotate-45 transition-transform" />
        </button>
      </div>

      {/* Language Selection Modal */}
      {modalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-500/20">
                  <Languages className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Select Language
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Translates the entire Bazardoot portal
                  </p>
                </div>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                type="button"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search language name or native script..."
                  className="w-full bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  autoFocus
                />
              </div>
            </div>

            {/* Language List */}
            <div className="p-3 space-y-1 overflow-y-auto flex-1">
              {filteredLanguages.length > 0 ? (
                filteredLanguages.map((lang) => {
                  const isSelected = lang.code === selectedLang;
                  return (
                    <button
                      key={lang.code}
                      onClick={() => applyLanguage(lang.code)}
                      type="button"
                      className={`w-full flex items-center justify-between p-3 rounded-2xl text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold border border-sky-200 dark:border-sky-900'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <span className="text-xl leading-none">{lang.flag}</span>
                        <div className="text-left">
                          <p className="font-bold text-slate-900 dark:text-white text-xs">
                            {lang.native}
                          </p>
                          <p className="text-[11px] text-slate-400 font-normal">
                            {lang.name}
                          </p>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  No languages matching &quot;{searchQuery}&quot;
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-100 dark:border-slate-800 text-center">
              <span className="text-[11px] text-slate-400">
                Powered by Google Translate Engine
              </span>
            </div>

          </div>
        </div>
      )}

      {/* Render the whole portal */}
      {children}
    </>
  );
}
