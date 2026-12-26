// Every word on the customer website, in English and Bangla.
import { TIMEZONE } from './config.js';

const WORDS = {
  skip: ['Skip to products', 'সরাসরি পণ্যে যান'],
  other_lang: ['বাংলা', 'English'],
  search: ['Search', 'খুঁজুন'],
  search_hint: ['Search bags, hoodies, colours', 'ব্যাগ, হুডি বা রং লিখে খুঁজুন'],
  my_jhuli: ['My jhuli', 'আমার ঝুলি'],
  menu: ['Sections', 'সব বিভাগ'],
  order: ['Click here to order', 'অর্ডার করতে এখানে ক্লিক করুন'],
  ask_back: ['Ask when it is back', 'আবার কবে আসবে জানতে চান'],
  order_hint: ['Opens our Messenger inbox. Your message is already written.', 'মেসেঞ্জারে আমাদের ইনবক্স খুলবে। মেসেজ আগে থেকেই লেখা থাকবে।'],
  order_hint_wa: ['Opens our WhatsApp. Your message is already written.', 'আমাদের হোয়াটসঅ্যাপ খুলবে। মেসেজ আগে থেকেই লেখা থাকবে।'],
  order_hint_fb: ['Opens our Facebook page and copies your message. Tap "Message" there and paste it.', 'আমাদের ফেসবুক পেজ খুলবে আর আপনার মেসেজ কপি হয়ে যাবে। সেখানে "Message" চেপে পেস্ট করুন।'],
  other_ways: ['Or order here', 'অথবা এখানে অর্ডার করুন'],
  see_all: ['See all {n}', 'সবগুলো দেখুন ({n})'],
  picked: ['Fresh out of the jhuli', 'ঝুলি থেকে সদ্য বের হলো'],
  in_stock: ['In stock', 'স্টকে আছে'],
  only_left: ['Only {n} left', 'আর মাত্র {n}টি আছে'],
  sold_out: ['Sold out', 'স্টক শেষ'],
  colour: ['Colour', 'রং'],
  size: ['Size', 'সাইজ'],
  size_chart: ['Size chart', 'সাইজ চার্ট'],
  size_note: ['Measured flat, in inches', 'মাপ ইঞ্চিতে, কাপড় সমান করে নেওয়া'],
  close: ['Close', 'বন্ধ করুন'],
  pick_size: ['Choose a size first', 'আগে সাইজ বেছে নিন'],
  quantity: ['Quantity', 'পরিমাণ'],
  less: ['One less', 'একটি কমান'],
  more: ['One more', 'একটি বাড়ান'],
  put_in: ['Put in my jhuli', 'ঝুলিতে রাখুন'],
  is_in: ['It is in your jhuli', 'ঝুলিতে রাখা হয়েছে'],
  open_jhuli: ['Open my jhuli', 'ঝুলি খুলুন'],
  delivery: ['Delivery charge', 'ডেলিভারি চার্জ'],
  inside: ['Inside Dhaka', 'ঢাকার ভেতরে'],
  outside: ['Outside Dhaka', 'ঢাকার বাইরে'],
  takes: ['{n} days', '{n} দিন'],
  code: ['Code', 'কোড'],
  about_item: ['About this item', 'পণ্যের বিবরণ'],
  more_from: ['More from {name}', 'আরও {name}'],
  share: ['Share', 'শেয়ার করুন'],
  copied: ['Link copied', 'লিংক কপি হয়েছে'],
  message_copied: ['Message copied. Paste it in the chat.', 'মেসেজ কপি হয়েছে। চ্যাটে পেস্ট করুন।'],
  photo_of: ['Photo {n}', 'ছবি {n}'],
  zoom: ['Open the photo in full size', 'ছবি বড় করে দেখুন'],
  how_title: ['How to order', 'যেভাবে অর্ডার করবেন'],
  how_1: ['Choose your item', 'পণ্য বেছে নিন'],
  how_1d: ['Pick the colour and size you like.', 'পছন্দের রং আর সাইজ ঠিক করুন।'],
  how_2: ['Tap the yellow bag', 'হলুদ ব্যাগে চাপ দিন'],
  how_2d: ['Our inbox opens with your message already written.', 'আমাদের ইনবক্স খুলবে, আপনার মেসেজ লেখাই থাকবে।'],
  how_3: ['Add your address and send', 'ঠিকানা লিখে পাঠিয়ে দিন'],
  how_3d: ['Write your name, phone number and address. We confirm in the chat.', 'নাম, ফোন নম্বর আর ঠিকানা লিখুন। আমরা চ্যাটেই কনফার্ম করব।'],
  how_more: ['Delivery, returns and questions', 'ডেলিভারি, রিটার্ন ও প্রশ্নোত্তর'],
  contact: ['Talk to us', 'আমাদের সাথে কথা বলুন'],
  contact_d: ['Tap a logo and you are there.', 'লোগোতে চাপ দিলেই পৌঁছে যাবেন।'],
  returns: ['Returns and exchange', 'রিটার্ন ও এক্সচেঞ্জ'],
  faq: ['Questions people ask', 'সাধারণ কিছু প্রশ্ন'],
  about_us: ['About us', 'আমাদের কথা'],
  privacy: ['Privacy', 'প্রাইভেসি'],
  reviews: ['What customers say', 'ক্রেতারা যা বলেন'],
  bought: ['Bought {name}', 'কিনেছেন {name}'],
  stars: ['{n} out of 5', '৫-এর মধ্যে {n}'],
  sort: ['Sort', 'সাজান'],
  sort_new: ['Our order', 'আমাদের সাজানো'],
  sort_low: ['Lowest price', 'কম দাম আগে'],
  sort_high: ['Highest price', 'বেশি দাম আগে'],
  all: ['All', 'সব'],
  only_stock: ['In stock only', 'শুধু স্টকে থাকা'],
  none_match: ['No item matches these choices.', 'এই ফিল্টারে কোনো পণ্য নেই।'],
  clear: ['Clear', 'মুছে ফেলুন'],
  empty_section: ['Nothing here yet. New items are on the way.', 'এখানে এখনো কিছু নেই। নতুন পণ্য আসছে।'],
  empty_shop: ['Our shelves are being filled. Message us to ask what we have today.', 'আমরা পণ্য সাজাচ্ছি। আজ কী আছে জানতে মেসেজ দিন।'],
  results: ['{n} items for “{q}”', '“{q}” খুঁজে {n}টি পণ্য পাওয়া গেছে'],
  no_results: ['Nothing matches “{q}”. Try a shorter word, or ask us in the inbox.', '“{q}” দিয়ে কিছু পাওয়া যায়নি। ছোট শব্দ লিখে দেখুন, অথবা ইনবক্সে জিজ্ঞেস করুন।'],
  lost: ['This page is not in our jhuli', 'এই পেজটি আমাদের ঝুলিতে নেই'],
  lost_d: ['The item may have sold out or moved. Here is what we have now.', 'পণ্যটি হয়তো শেষ বা সরানো হয়েছে। এখন যা আছে দেখে নিন।'],
  broken: ['The shop could not open just now', 'এই মুহূর্তে দোকান খোলা যাচ্ছে না'],
  broken_d: ['Please try again in a minute, or message us on Facebook.', 'এক মিনিট পর আবার চেষ্টা করুন, অথবা ফেসবুকে মেসেজ দিন।'],
  jhuli_empty: ['Your jhuli is empty', 'আপনার ঝুলি খালি'],
  jhuli_empty_d: ['Put items in it while you look around. Then order them all with one message.', 'ঘুরে দেখার সময় পছন্দের পণ্য ঝুলিতে রাখুন। তারপর এক মেসেজেই সব অর্ডার করুন।'],
  look_around: ['Look around', 'ঘুরে দেখুন'],
  jhuli_d: ['Everything here goes into one message.', 'এখানকার সব পণ্য এক মেসেজেই চলে যাবে।'],
  items_price: ['Items', 'পণ্যের দাম'],
  total: ['Total', 'মোট'],
  where: ['Where do we deliver?', 'কোথায় ডেলিভারি হবে?'],
  remove: ['Remove', 'সরিয়ে দিন'],
  changed: ['Price or stock changed since you added it.', 'রাখার পর দাম বা স্টক বদলেছে।'],
  offer_until: ['Offer until {date}', 'অফার চলবে {date} পর্যন্ত'],
  you_save: ['You save {x}', '{x} সাশ্রয়'],
  preview: ['Preview. Only you can see this page.', 'প্রিভিউ। এই পেজ শুধু আপনি দেখছেন।'],
  home: ['Home', 'হোম'],
  rights: ['All prices in Bangladeshi taka.', 'সব দাম বাংলাদেশি টাকায়।'],
  // the message that is already typed in the chat
  m_hi: ['Hi {shop}! I want to order:', 'হ্যালো {shop}! আমি অর্ডার করতে চাই:'],
  m_ask: ['Hi {shop}! When will this be back?', 'হ্যালো {shop}! এটা আবার কবে আসবে?'],
  m_plain: ['Hi {shop}! I want to order.', 'হ্যালো {shop}! আমি অর্ডার করতে চাই।'],
  m_name: ['Name', 'নাম'],
  m_phone: ['Phone', 'ফোন'],
  m_address: ['Address', 'ঠিকানা'],
};

const BN = '০১২৩৪৫৬৭৮৯';
export const digits = (lang, value) => (lang === 'bn' ? String(value).replace(/\d/g, (d) => BN[d]) : String(value));

export function translator(lang) {
  const at = lang === 'bn' ? 1 : 0;
  const t = (key, values = {}) => {
    const words = WORDS[key];
    if (!words) throw new Error(`Missing words: ${key}`);
    return words[at].replace(/\{(\w+)\}/g, (_, name) => (typeof values[name] === 'number' ? digits(lang, values[name]) : values[name] ?? ''));
  };
  t.lang = lang;
  t.other = lang === 'bn' ? 'en' : 'bn';
  t.both = (key) => [WORDS[key][at], WORDS[key][1 - at]];
  t.num = (value) => digits(lang, value);
  t.money = (value) => `৳${digits(lang, Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 }))}`;
  t.date = (day) => new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
  // products and sections have two names; the English one is used when the Bangla one is empty
  t.of = (thing, field) => (lang === 'bn' ? thing[`${field}_bn`] || thing[`${field}_en`] : thing[`${field}_en`] || thing[`${field}_bn`]) || '';
  return t;
}

export const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(now);
