export const HOMEPAGE_BACKGROUNDS = [
  { key: 'diwali_diyas', label: 'Diwali - Diyas Glow', emoji: '🪔' },
  { key: 'diwali_fireworks', label: 'Diwali - Fireworks', emoji: '🎆' },
  { key: 'holi_colors', label: 'Holi - Color Splash', emoji: '🎨' },
  { key: 'independence_tricolor', label: 'Independence Day - Tricolor', emoji: '🇮🇳' },
  { key: 'republic_day', label: 'Republic Day - Ashoka Chakra', emoji: '🎖️' },
  { key: 'rakhi', label: 'Raksha Bandhan - Rakhi Threads', emoji: '🧵' },
  { key: 'navratri_garba', label: 'Navratri - Garba Nights', emoji: '💃' },
  { key: 'durga_puja', label: 'Durga Puja - Festive Glow', emoji: '🔱' },
  { key: 'ganesh_chaturthi', label: 'Ganesh Chaturthi - Modak & Blessings', emoji: '🐘' },
  { key: 'janmashtami', label: 'Janmashtami - Peacock & Flute', emoji: '🪈' },
  { key: 'eid_crescent', label: 'Eid - Crescent & Stars', emoji: '🌙' },
  { key: 'christmas_sparkle', label: 'Christmas - Sparkle Lights', emoji: '🎄' },
  { key: 'pongal_harvest', label: 'Pongal - Harvest Sunshine', emoji: '🌾' },
  { key: 'onam_pookalam', label: 'Onam - Pookalam Flowers', emoji: '🌸' },
  { key: 'makar_sankranti', label: 'Makar Sankranti - Kites', emoji: '🪁' },
];

export function getHomepageBackground(key) {
  return HOMEPAGE_BACKGROUNDS.find((b) => b.key === key) || null;
}
