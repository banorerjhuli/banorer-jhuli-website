// Settings that come from Vercel (Environment Variables) and the defaults of your shop.

const env = (name) => (process.env[name] || '').trim();

export function database() {
  const url = env('SUPABASE_URL').replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');
  return { url, key, ready: /^https?:\/\/.+/.test(url) && key.length > 20 };
}

export const setupCode = () => env('SETUP_CODE');
export const mailLogin = () => ({ user: env('GMAIL_USER'), pass: env('GMAIL_APP_PASSWORD').replace(/\s+/g, '') });
export const onCloud = () => Boolean(process.env.VERCEL || process.env.NETLIFY);

// Changes with every deploy, so phones never keep an old version of the design files.
export const VERSION = (env('VERCEL_GIT_COMMIT_SHA') || env('COMMIT_REF') || env('VERCEL_DEPLOYMENT_ID') || `dev${Date.now().toString(36)}`).replace(/[^\w]/g, '').slice(-10);

export const SCHEMA_VERSION = 1;
export const TIMEZONE = 'Asia/Dhaka';

// Used until you save your own values in /monitor > Settings.
export const DEFAULTS = {
  shop: { name: 'Banorer Jhuli', lang: 'en', low_stock: 3, pixel: '' },
  contact: {
    messenger: '', facebook: 'https://www.facebook.com/share/1Mdo8YbM55/', instagram: '', whatsapp: '',
    phone: '', email: 'banorerjhuli@gmail.com', tiktok: '', youtube: '',
  },
  delivery: { inside: 80, outside: 150, days_inside: '', days_outside: '' },
  costs: { packaging: 0, courier_inside: 80, courier_outside: 150 },
  front: {
    line_en: 'Cross-body bags, printed hoodies and t-shirts',
    line_bn: 'ক্রস-বডি ব্যাগ, প্রিন্টেড হুডি আর টি-শার্ট',
  },
  banner: { on: false, text_en: '', text_bn: '', link: '', until: '' },
  pages: { returns_en: '', returns_bn: '', about_en: '', about_bn: '', faq: [] },
  visitors: { keep_days: 90 },
  backup: {},
};

export function withDefaults(saved = {}) {
  const out = {};
  for (const [group, values] of Object.entries(DEFAULTS)) out[group] = { ...values, ...(saved[group] || {}) };
  return out;
}
