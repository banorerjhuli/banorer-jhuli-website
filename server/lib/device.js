// Turns the text a browser sends about itself into something you can read.

const BRANDS = [
  [/^SM-|^GT-|^SC-|galaxy/i, 'Samsung'], [/redmi|poco|^mi |^mi-|^M\d{4}|^2\d{3,}[A-Z0-9]*$|xiaomi/i, 'Xiaomi'], [/^RMX|realme/i, 'Realme'],
  [/^CPH|^OPPO|^P[A-Z]{2}[A-Z0-9]\d{2}$/i, 'Oppo'], [/^V\d{4}|^vivo|^I\d{4}/i, 'vivo'], [/infinix|^X6\d{2}/i, 'Infinix'], [/tecno/i, 'Tecno'], [/itel/i, 'itel'],
  [/symphony/i, 'Symphony'], [/walton|primo/i, 'Walton'], [/oneplus|^CPH2[4-9]|^KB\d{4}|^LE\d{4}/i, 'OnePlus'], [/^moto|motorola|^XT\d/i, 'Motorola'],
  [/nokia/i, 'Nokia'], [/huawei|^[A-Z]{3}-L\d{2}/i, 'Huawei'], [/honor/i, 'Honor'], [/pixel/i, 'Google'], [/nothing|^A0\d{2}$/i, 'Nothing'],
];
const IPHONES = {
  '10,1': '8', '10,4': '8', '10,2': '8 Plus', '10,5': '8 Plus', '10,3': 'X', '10,6': 'X', '11,2': 'XS', '11,4': 'XS Max', '11,6': 'XS Max', '11,8': 'XR',
  '12,1': '11', '12,3': '11 Pro', '12,5': '11 Pro Max', '12,8': 'SE', '13,1': '12 mini', '13,2': '12', '13,3': '12 Pro', '13,4': '12 Pro Max',
  '14,4': '13 mini', '14,5': '13', '14,2': '13 Pro', '14,3': '13 Pro Max', '14,6': 'SE', '14,7': '14', '14,8': '14 Plus', '15,2': '14 Pro', '15,3': '14 Pro Max',
  '15,4': '15', '15,5': '15 Plus', '16,1': '15 Pro', '16,2': '15 Pro Max', '17,3': '16', '17,4': '16 Plus', '17,1': '16 Pro', '17,2': '16 Pro Max', '17,5': '16e',
};

function phoneName(model) {
  const name = model.replace(/\s*Build\/.*$/i, '').replace(/[_]+/g, ' ').trim();
  if (!name || /^k$/i.test(name) || /^(android|mobile|wv|linux)$/i.test(name)) return '';
  for (const [test, brand] of BRANDS) {
    if (test.test(name)) return name.toLowerCase().startsWith(brand.toLowerCase()) || (brand === 'Xiaomi' && /^(redmi|poco)/i.test(name)) ? name : `${brand} ${name}`;
  }
  return name;
}

export function readDevice(ua = '', hints = {}) {
  let os = '', type = 'computer', device = '';
  const android = ua.match(/Android\s?([\d.]*);?\s*([^;)]*)/i);
  if (/iPhone|iPod/.test(ua)) {
    const v = ua.match(/OS (\d+)[_.](\d+)/); const exact = ua.match(/FBDV\/iPhone(\d+,\d+)/);
    os = v ? `iOS ${v[1]}.${v[2]}` : 'iOS'; type = 'phone'; device = exact && IPHONES[exact[1]] ? `iPhone ${IPHONES[exact[1]]}` : 'iPhone';
  } else if (/iPad/.test(ua)) { os = 'iPadOS'; type = 'tablet'; device = 'iPad'; }
  else if (android) {
    const version = (hints.platformVersion || android[1] || '').split('.')[0];
    os = `Android ${version}`.trim(); type = /Mobile|FBAN|FB_IAB|Instagram/i.test(ua) ? 'phone' : 'tablet';
    device = phoneName(String(hints.model || '')) || phoneName(android[2] || '') || (type === 'phone' ? 'Android phone' : 'Android tablet');
  } else if (/Windows/.test(ua)) { os = 'Windows'; device = 'Windows computer'; }
  else if (/CrOS/.test(ua)) { os = 'ChromeOS'; device = 'Chromebook'; }
  else if (/Mac OS X/.test(ua)) { os = 'macOS'; device = 'Mac'; }
  else if (/Linux/.test(ua)) { os = 'Linux'; device = 'Linux computer'; }

  let browser = 'Other';
  if (/Instagram/i.test(ua)) browser = 'Instagram app';
  else if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) browser = /Messenger/i.test(ua) ? 'Messenger app' : 'Facebook app';
  else if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) browser = 'TikTok app';
  else if (/WhatsApp/i.test(ua)) browser = 'WhatsApp';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/MiuiBrowser/i.test(ua)) browser = 'Mi Browser';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/UCBrowser/i.test(ua)) browser = 'UC Browser';
  else if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/CriOS|Chrome/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';
  return { device: device || 'Unknown device', type, os: os || 'Unknown', browser };
}

export const isRobot = (ua = '') => !ua || /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-external|WhatsApp\/|preview|lighthouse|headless|curl|wget|python|axios|node-fetch|monitor|uptime|pingdom|scan/i.test(ua);

const DIVISIONS = { A: 'Barishal', B: 'Chattogram', C: 'Dhaka', D: 'Khulna', E: 'Rajshahi', F: 'Rangpur', G: 'Sylhet', H: 'Mymensingh' };
const names = new Intl.DisplayNames(['en'], { type: 'region' });

export function readPlace({ country = '', region = '', city = '' } = {}) {
  let land = '';
  try { land = /^[A-Za-z]{2}$/.test(country) ? names.of(country.toUpperCase()) : country; } catch { land = country; }
  let town = city;
  try { town = decodeURIComponent(city); } catch { /* already plain */ }
  return { country: land || '', region: (country.toUpperCase() === 'BD' && DIVISIONS[region.toUpperCase()]) || region || '', city: town || '' };
}

export const placeText = (place) => [place.city, place.city !== place.region ? place.region : '', place.country].filter(Boolean).join(', ');
