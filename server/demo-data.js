// Demo items, so the shop is not empty on the first day. You remove them with one button in /monitor > Settings.

const uuid = (kind, n, m = 0) => `0000000${kind}-0000-4000-8000-${String(n * 1000 + m).padStart(12, '0')}`;
const DEMO_EN = 'This is a demo item. Change it or remove it in the dashboard.';
const DEMO_BN = 'এটি একটি ডেমো পণ্য। ড্যাশবোর্ড থেকে বদলান বা মুছে ফেলুন।';
const C = {
  olive: ['Olive', 'জলপাই', '#5d6b3a'], sand: ['Sand', 'বালু রং', '#b08d57'], black: ['Black', 'কালো', '#202225'], navy: ['Navy', 'নেভি ব্লু', '#1f3157'], maroon: ['Maroon', 'মেরুন', '#6d2230'],
  red: ['Red check', 'লাল চেক', '#b8251f'], green: ['Green check', 'সবুজ চেক', '#1f6a3f'], blue: ['Blue check', 'নীল চেক', '#24508f'], mustard: ['Mustard', 'সরিষা', '#d19a1e'], teal: ['Teal', 'টিল', '#1d7a78'],
  forest: ['Forest green', 'গাঢ় সবুজ', '#123f28'], ash: ['Ash', 'ছাই রং', '#8d938f'], natural: ['Natural', 'ন্যাচারাল', '#d8cdb4'], white: ['White', 'সাদা', '#f3f3ef'],
};
const chart = (rows) => ({ cols_en: ['Size', 'Chest', 'Length'], cols_bn: ['সাইজ', 'বুক', 'লম্বা'], rows });

export const DEMO_SECTIONS = [
  { slug: 'bags', name_en: 'Bags', name_bn: 'ব্যাগ', about_en: 'Cross-body bags for class, work and short trips', about_bn: 'ক্লাস, অফিস বা ছোট ট্রিপের জন্য ক্রস-বডি ব্যাগ', size_chart: null },
  { slug: 'hoodies', name_en: 'Hoodies', name_bn: 'হুডি', about_en: 'Warm fleece with prints you will not see everywhere', about_bn: 'গরম ফ্লিস, আর এমন প্রিন্ট যা সবখানে মেলে না', size_chart: chart([['M', '40', '26'], ['L', '42', '27'], ['XL', '44', '28'], ['XXL', '46', '29']]) },
  { slug: 't-shirts', name_en: 'T-shirts', name_bn: 'টি-শার্ট', about_en: 'Soft cotton, bold prints', about_bn: 'নরম কটন, বোল্ড প্রিন্ট', size_chart: chart([['M', '38', '27'], ['L', '40', '28'], ['XL', '42', '29'], ['XXL', '44', '30']]) },
];

// photo names: public/demo/<pic>-<colour key>.webp and <pic>-close.webp
export const DEMO_PRODUCTS = [
  { section: 'bags', code: 'BJ-B01', slug: 'postman-messenger-bag', pic: 'postman', name_en: 'Postman messenger bag', name_bn: 'পোস্টম্যান মেসেঞ্জার ব্যাগ', price: 890, offer_price: 750, buy_cost: 420, featured: true, colours: ['olive', 'sand', 'black'], sizes: [], qty: [9, 6, 2],
    about_en: 'Thick canvas, a wide flap and two buckles. Room for a 13 inch laptop, a notebook and a water bottle.\n\n- 14 x 11 x 4 inches\n- Strap adjusts up to 48 inches\n- One zip pocket and two pen slots inside', about_bn: 'মোটা ক্যানভাস, চওড়া ফ্ল্যাপ আর দুটি বাকল। ১৩ ইঞ্চি ল্যাপটপ, খাতা আর পানির বোতল সহজেই ধরে।\n\n- ১৪ x ১১ x ৪ ইঞ্চি\n- স্ট্র্যাপ ৪৮ ইঞ্চি পর্যন্ত বাড়ানো যায়\n- ভেতরে একটি জিপ পকেট ও দুটি কলম রাখার জায়গা' },
  { section: 'bags', code: 'BJ-B02', slug: 'metro-zip-bag', pic: 'metro', name_en: 'Metro zip bag', name_bn: 'মেট্রো জিপ ব্যাগ', price: 690, offer_price: null, buy_cost: 330, featured: false, colours: ['black', 'navy', 'maroon'], sizes: [], qty: [14, 5, 0],
    about_en: 'A light everyday bag with two strong metal zips. The front pocket keeps your phone and card close.\n\n- 12 x 9 x 3 inches\n- Water-resistant fabric\n- Main pocket, front pocket and a hidden back pocket', about_bn: 'হালকা, প্রতিদিনের ব্যাগ। দুটি মজবুত মেটাল জিপ, সামনের পকেটে ফোন আর কার্ড হাতের কাছেই।\n\n- ১২ x ৯ x ৩ ইঞ্চি\n- পানি সহজে ঢোকে না\n- মূল পকেট, সামনের পকেট ও পেছনে লুকানো পকেট' },
  { section: 'bags', code: 'BJ-B03', slug: 'gamcha-jhola', pic: 'gamcha', name_en: 'Gamcha jhola', name_bn: 'গামছা ঝোলা', price: 550, offer_price: null, buy_cost: 240, featured: true, colours: ['red', 'green', 'blue'], sizes: [], qty: [7, 3, 8],
    about_en: 'The side bag every campus knows, made from gamcha check with a wide cotton strap that does not cut into your shoulder.\n\n- 13 x 14 inches\n- Cotton, lined inside\n- Magnet button', about_bn: 'ক্যাম্পাসের চেনা সাইড ব্যাগ, গামছা চেকে। চওড়া কটন স্ট্র্যাপ কাঁধে লাগে না।\n\n- ১৩ x ১৪ ইঞ্চি\n- কটন, ভেতরে লাইনিং\n- ম্যাগনেট বোতাম' },
  { section: 'bags', code: 'BJ-B04', slug: 'duo-sling-bag', pic: 'duo', name_en: 'Duo sling bag', name_bn: 'ডুয়ো স্লিং ব্যাগ', price: 790, offer_price: 690, buy_cost: 360, featured: true, colours: ['mustard', 'teal'], sizes: [], qty: [6, 4],
    about_en: 'Two colours, one bag. The striped strap can be worn over the shoulder or across the body.\n\n- 12 x 9 x 3 inches\n- Metal zips\n- Strap adjusts up to 50 inches', about_bn: 'এক ব্যাগে দুই রং। ডোরাকাটা স্ট্র্যাপ কাঁধে বা আড়াআড়ি, দুইভাবেই পরা যায়।\n\n- ১২ x ৯ x ৩ ইঞ্চি\n- মেটাল জিপ\n- স্ট্র্যাপ ৫০ ইঞ্চি পর্যন্ত বাড়ানো যায়' },
  { section: 'bags', code: 'BJ-B05', slug: 'field-canvas-jhola', pic: 'field', name_en: 'Field canvas jhola', name_bn: 'ফিল্ড ক্যানভাস ঝোলা', price: 620, offer_price: null, buy_cost: 290, featured: false, colours: ['natural', 'olive', 'black'], sizes: [], qty: [5, 9, 6],
    about_en: 'A plain canvas jhola with one big outside pocket. Books, tiffin, umbrella: it takes them all.\n\n- 14 x 15 inches\n- Heavy cotton canvas\n- Riveted outside pocket', about_bn: 'সাদামাটা ক্যানভাসের ঝোলা, বাইরে একটি বড় পকেট। বই, টিফিন, ছাতা সবই ধরে।\n\n- ১৪ x ১৫ ইঞ্চি\n- মোটা কটন ক্যানভাস\n- রিভেট দেওয়া বাইরের পকেট' },
  { section: 'hoodies', code: 'BJ-H01', slug: 'logo-hoodie', pic: 'logohood', name_en: 'Logo hoodie', name_bn: 'লোগো হুডি', price: 1250, offer_price: null, buy_cost: 680, featured: true, colours: ['forest', 'black', 'ash'], sizes: ['M', 'L', 'XL', 'XXL'], qty: [4, 6, 5, 2, 5, 8, 6, 3, 3, 4, 0, 1],
    about_en: 'Our monkey on a heavy fleece hoodie. Brushed inside, so it stays soft and warm.\n\n- 320 GSM cotton fleece\n- Front pocket and thick cords\n- Print does not crack in the wash', about_bn: 'ভারী ফ্লিস হুডিতে আমাদের বানর। ভেতরটা ব্রাশ করা, তাই নরম আর গরম থাকে।\n\n- ৩২০ GSM কটন ফ্লিস\n- সামনে পকেট ও মোটা ফিতা\n- ধোয়ার পরও প্রিন্ট ফাটে না' },
  { section: 'hoodies', code: 'BJ-H02', slug: 'sun-walker-hoodie', pic: 'sunhood', name_en: 'Sun walker hoodie', name_bn: 'সান ওয়াকার হুডি', price: 1350, offer_price: 1190, buy_cost: 720, featured: false, colours: ['black', 'maroon'], sizes: ['M', 'L', 'XL'], qty: [5, 7, 4, 2, 3, 1],
    about_en: 'A monkey crossing the evening sun. For cold bus rides and rooftop tea.\n\n- 320 GSM cotton fleece\n- Regular fit\n- Ribbed cuffs and hem', about_bn: 'বিকেলের সূর্য পেরিয়ে যাচ্ছে এক বানর। শীতের বাসযাত্রা আর ছাদের চায়ের জন্য।\n\n- ৩২০ GSM কটন ফ্লিস\n- রেগুলার ফিট\n- হাতায় ও নিচে রিব' },
  { section: 'hoodies', code: 'BJ-H03', slug: 'line-walker-hoodie', pic: 'linehood', name_en: 'Line walker hoodie', name_bn: 'লাইন ওয়াকার হুডি', price: 1290, offer_price: null, buy_cost: 690, featured: false, colours: ['navy', 'forest'], sizes: ['M', 'L', 'XL', 'XXL'], qty: [4, 5, 6, 2, 3, 6, 4, 1],
    about_en: 'The monkey carries your bag so you can keep your hands in the front pocket.\n\n- 320 GSM cotton fleece\n- Regular fit\n- Thick white cords', about_bn: 'ব্যাগ বইছে বানর, আপনার হাত থাকুক সামনের পকেটে।\n\n- ৩২০ GSM কটন ফ্লিস\n- রেগুলার ফিট\n- মোটা সাদা ফিতা' },
  { section: 't-shirts', code: 'BJ-T01', slug: 'sun-walker-tee', pic: 'suntee', name_en: 'Sun walker tee', name_bn: 'সান ওয়াকার টি-শার্ট', price: 450, offer_price: null, buy_cost: 210, featured: true, colours: ['white', 'black'], sizes: ['M', 'L', 'XL', 'XXL'], qty: [10, 12, 8, 3, 9, 11, 7, 2],
    about_en: 'The sun print on a clean cotton tee.\n\n- 180 GSM combed cotton\n- Regular fit\n- Wash inside out in cold water', about_bn: 'পরিষ্কার কটন টি-শার্টে সূর্যের প্রিন্ট।\n\n- ১৮০ GSM কম্বড কটন\n- রেগুলার ফিট\n- উল্টো করে ঠান্ডা পানিতে ধুতে হবে' },
  { section: 't-shirts', code: 'BJ-T02', slug: 'line-walker-tee', pic: 'linetee', name_en: 'Line walker tee', name_bn: 'লাইন ওয়াকার টি-শার্ট', price: 450, offer_price: null, buy_cost: 210, featured: false, colours: ['black', 'forest', 'maroon'], sizes: ['M', 'L', 'XL'], qty: [8, 9, 6, 5, 6, 0, 4, 4, 2],
    about_en: 'One thin line, one monkey, one yellow jhuli.\n\n- 180 GSM combed cotton\n- Regular fit\n- Soft rubber print', about_bn: 'একটি সরু লাইন, একটি বানর, একটি হলুদ ঝুলি।\n\n- ১৮০ GSM কম্বড কটন\n- রেগুলার ফিট\n- নরম রাবার প্রিন্ট' },
  { section: 't-shirts', code: 'BJ-T03', slug: 'troop-tee', pic: 'trooptee', name_en: 'Troop tee', name_bn: 'বানরের দল টি-শার্ট', price: 480, offer_price: 420, buy_cost: 220, featured: false, colours: ['white', 'mustard'], sizes: ['M', 'L', 'XL'], qty: [6, 7, 5, 3, 4, 2],
    about_en: 'Thirteen monkeys walk one way. Two do what they like.\n\n- 180 GSM combed cotton\n- Regular fit\n- Good for matching with friends', about_bn: 'তেরোটি বানর একভাবে হাঁটে। দুটি নিজের মতো।\n\n- ১৮০ GSM কম্বড কটন\n- রেগুলার ফিট\n- বন্ধুদের সাথে মিলিয়ে পরার মতো' },
].map((p) => ({ ...p, about_en: `${p.about_en}\n\n${DEMO_EN}`, about_bn: `${p.about_bn}\n\n${DEMO_BN}` }));

export const demoColours = (p) => p.colours.map((key) => ({ name_en: C[key][0], name_bn: C[key][1], hex: C[key][2] }));
export const demoVariants = (p) => p.colours.flatMap((key, i) => (p.sizes.length ? p.sizes : ['']).map((size, j, all) => ({ colour: C[key][0], size, qty: p.qty[i * all.length + j] ?? 0 })));
export const demoPhotos = (p) => {
  const main = p.colours.map((key) => ({ url: `/demo/${p.pic}-${key}.webp`, colour: C[key][0], w: 800, h: 1000, tone: '#e6ece7', ext: 'webp' }));
  return [main[0], { url: `/demo/${p.pic}-close.webp`, colour: C[p.colours[0]][0], w: 800, h: 1000, tone: '#e6ece7', ext: 'webp' }, ...main.slice(1)];
};

/** The same shape the database gives. Used when no database is connected yet (npm run dev on a fresh copy). */
export function demoSnapshot() {
  const ids = new Map(DEMO_SECTIONS.map((s, i) => [s.slug, uuid(1, i + 1)]));
  return {
    version: 1, settings: {}, reviews: [],
    sections: DEMO_SECTIONS.map((s, i) => ({ id: ids.get(s.slug), sort: i, hidden: false, ...s })),
    products: DEMO_PRODUCTS.map((p, i) => ({
      id: uuid(2, i + 1), section_id: ids.get(p.section), code: p.code, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn, about_en: p.about_en, about_bn: p.about_bn,
      price: p.price, offer_price: p.offer_price, offer_until: null, colours: demoColours(p), sizes: p.sizes, status: 'live', featured: p.featured, low_stock: null, sort: i, is_demo: true, created_at: '2026-12-26T00:00:00Z',
      variants: demoVariants(p).map((v, k) => ({ id: uuid(3, i + 1, k), ...v })), photos: demoPhotos(p).map((f, k) => ({ id: uuid(4, i + 1, k), sort: k, ...f })),
    })),
  };
}

// ---------------------------------------------------------------------------
// Demo orders, money and visitors: only made when you ask for them, only to show how the dashboard looks.
// Phone numbers start with 010 and IP addresses are from the "documentation" ranges, so they belong to nobody.

function dice(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, list) => { const sum = list.reduce((s, [, w]) => s + w, 0); let at = r() * sum; for (const [v, w] of list) { at -= w; if (at <= 0) return v; } return list[0][0]; };
const PEOPLE = [['Rafi', 'inside', 'Mirpur 10, Dhaka', 'Dhaka'], ['Nusrat', 'inside', 'Dhanmondi 27, Dhaka', 'Dhaka'], ['Tanvir', 'outside', 'Agrabad, Chattogram', 'Chattogram'], ['Mim', 'outside', 'Zindabazar, Sylhet', 'Sylhet'], ['Sakib', 'inside', 'Uttara Sector 7, Dhaka', 'Dhaka'], ['Jannat', 'outside', 'Shaheb Bazar, Rajshahi', 'Rajshahi'], ['Arif', 'outside', 'Kandirpar, Cumilla', 'Cumilla'], ['Farhana', 'inside', 'Mohakhali DOHS, Dhaka', 'Dhaka'], ['Shuvo', 'outside', 'Khalishpur, Khulna', 'Khulna'], ['Tasnim', 'inside', 'Bashundhara R/A, Dhaka', 'Dhaka'], ['Imran', 'outside', 'Joydebpur, Gazipur', 'Gazipur'], ['Rima', 'outside', 'Ganginarpar, Mymensingh', 'Mymensingh']];
export const DEMO_ADS = [['Bag offer', 'Facebook'], ['Winter hoodie', 'Instagram']];

export function demoOrders(products, now = Date.now()) {
  const r = dice(11), orders = [];
  for (let n = 0; n < 34; n++) {
    const ago = 29 - n * 0.86 + r() * 0.5, at = new Date(now - Math.max(0.05, ago) * 86400000);
    const [name, area, address, city] = PEOPLE[Math.floor(r() * PEOPLE.length)], who = PEOPLE.findIndex((p) => p[0] === name);
    const items = Array.from({ length: r() < 0.22 ? 2 : 1 }, () => { const p = products[Math.floor(r() ** 1.5 * products.length)]; const v = p.variants.filter((x) => x.qty > 0); return { variant_id: v[Math.floor(r() * v.length)].id, qty: 1 }; });
    const status = ago > 7 ? pick(r, [['delivered', 86], ['returned', 9], ['cancelled', 5]]) : ago > 2.5 ? pick(r, [['delivered', 45], ['shipped', 55]]) : pick(r, [['confirmed', 55], ['packed', 45]]);
    const ad = pick(r, [[DEMO_ADS[0], 55], [DEMO_ADS[1], 25], [null, 20]]);
    orders.push({ at, status, days: 1.5 + r() * 2.5, order: { name: `Demo ${name}`, phone: `010000000${String(who + 10)}`, area, address, city, items, delivery_charge: area === 'inside' ? 80 : 150, courier_cost: area === 'inside' ? 70 : 130, packaging_cost: 15, discount: r() < 0.1 ? 50 : 0, advance: r() < 0.15 ? 150 : 0, source: ad ? ad[1] : 'Repeat customer', campaign: ad ? ad[0] : '', placed_at: at.toISOString(), is_demo: true, allow_short: true } });
  }
  return orders;
}

export function demoMoney(now = Date.now()) {
  const r = dice(5), rows = [{ ago: 30, dir: 'in', category: 'opening', amount: 45000, note: 'Demo: money you started with' }, { ago: 29, dir: 'out', category: 'stock', amount: 24000, note: 'Demo: bags and tees from the supplier' }, { ago: 26, dir: 'out', category: 'packaging', amount: 900, note: 'Demo: poly bags and tape' }, { ago: 12, dir: 'out', category: 'other', amount: 600, note: 'Demo: photo shoot snacks' }];
  for (let d = 29; d >= 0; d--) for (const [campaign, platform] of DEMO_ADS) if (r() > 0.12) rows.push({ ago: d, dir: 'out', category: 'ads', amount: Math.round((campaign === 'Bag offer' ? 90 : 45) + r() * 60), campaign, platform, note: '' });
  return rows.map(({ ago, ...row }) => ({ ...row, day: new Date(now - ago * 86400000).toISOString().slice(0, 10), is_demo: true }));
}

export function demoVisits(products, now = Date.now(), makeId = () => crypto.randomUUID()) {
  const r = dice(23), visits = [], events = [], known = [];
  const cities = [[['Dhaka', 'Dhaka'], 44], [['Chattogram', 'Chattogram'], 13], [['Gazipur', 'Dhaka'], 8], [['Sylhet', 'Sylhet'], 7], [['Rajshahi', 'Rajshahi'], 5], [['Khulna', 'Khulna'], 5], [['Cumilla', 'Chattogram'], 6], [['Mymensingh', 'Mymensingh'], 4], [['Rangpur', 'Rangpur'], 3]];
  const devices = [[['Samsung SM-A155F', 'phone', 'Android 14', 'Facebook app', '412x915'], 17], [['Redmi Note 12', 'phone', 'Android 13', 'Facebook app', '393x873'], 19], [['Realme RMX3710', 'phone', 'Android 13', 'Facebook app', '360x800'], 13], [['vivo V2247', 'phone', 'Android 13', 'Chrome', '360x800'], 11], [['iPhone 13', 'phone', 'iOS 18.1', 'Instagram app', '390x844'], 12], [['Tecno KJ5', 'phone', 'Android 13', 'Facebook app', '360x800'], 9], [['Infinix X6833B', 'phone', 'Android 14', 'Instagram app', '360x806'], 8], [['Windows computer', 'computer', 'Windows', 'Chrome', '1366x768'], 9]];
  const sources = [[['Facebook ad', 'ad', 'Bag offer'], 46], [['Instagram ad', 'ad', 'Winter hoodie'], 22], [['Facebook', '', ''], 14], [['Direct', '', ''], 11], [['Google', '', ''], 7]];
  for (let n = 0; n < 520; n++) {
    const day = Math.floor(29 * (1 - Math.sqrt(r()))), hour = pick(r, [[1, 2], [8, 3], [10, 5], [12, 7], [14, 7], [16, 8], [18, 10], [20, 14], [21, 16], [22, 14], [23, 8]]) + r();
    const start = new Date(Date.UTC(...new Date(now + 21600000).toISOString().slice(0, 10).split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0))) - 21600000 - day * 86400000 + hour * 3600000);
    if (start.getTime() > now - 60000) continue;
    const old = known.length > 40 && r() < 0.2 ? known[Math.floor(r() * known.length)] : null;
    const base = old || { visitor: `demo-${makeId()}`, ip: `${r() < 0.5 ? '203.0.113' : '198.51.100'}.${1 + Math.floor(r() * 250)}`, city: pick(r, cities), device: pick(r, devices), lang: r() < 0.3 ? 'bn' : 'en' };
    if (!old) known.push(base);
    const [source, medium, campaign] = pick(r, sources), id = makeId(), look = 1 + Math.floor(r() ** 2 * 5); let at = start.getTime(), clicks = 0;
    events.push({ visit_id: id, at: start.toISOString(), kind: 'page', path: '/', product_id: null });
    for (let k = 0; k < look; k++) {
      const p = products[Math.floor(r() ** 1.7 * products.length)]; at += 9000 + r() * 50000;
      events.push({ visit_id: id, at: new Date(at).toISOString(), kind: 'page', path: `/p/${p.slug}`, product_id: p.id });
      if (r() < 0.13) { at += 6000 + r() * 20000; clicks += 1; events.push({ visit_id: id, at: new Date(at).toISOString(), kind: 'order', path: `/p/${p.slug}`, product_id: p.id, detail: 'messenger' }); }
    }
    visits.push({ id, visitor: base.visitor, started_at: start.toISOString(), last_at: new Date(at + 8000).toISOString(), ip: base.ip, country: 'Bangladesh', region: base.city[1], city: base.city[0], device: base.device[0], device_type: base.device[1], os: base.device[2], browser: base.device[3], screen: base.device[4], lang: base.lang, net: '4g', source, medium, campaign, referrer: '', landing: '/', pages: look + 1, order_clicks: clicks, is_new: !old });
  }
  return { visits, events };
}
