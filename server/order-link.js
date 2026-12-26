// Builds the links behind the yellow order box and the contact logos.

/** Accepts a username, a page ID or a pasted link. Returns '' when it can not open an inbox. */
export function messengerName(value) {
  let text = String(value || '').trim();
  if (!text) return '';
  if (/^(https?:\/\/|www\.|m\.me|facebook\.com|fb\.com|fb\.me|messenger\.com)/i.test(text)) {
    let url;
    try { url = new URL(/^https?:/i.test(text) ? text : `https://${text}`); } catch { return ''; }
    if (!/(^|\.)(m\.me|facebook\.com|fb\.com|fb\.me|messenger\.com)$/i.test(url.hostname)) return '';
    const id = url.searchParams.get('id');
    if (/profile\.php/i.test(url.pathname) && /^\d+$/.test(id || '')) return id;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 't') parts.shift();
    // new style page links: facebook.com/people/Name/6155...
    if ((parts[0] === 'people' || parts[0] === 'p') && parts.length >= 2) { const n = (parts[2] || parts[1]).match(/(\d{8,})$/); return n ? n[1] : ''; }
    if (!parts.length || ['share', 'sharer', 'pages', 'groups', 'reel', 'watch', 'photo', 'photo.php', 'story.php', 'permalink.php'].includes(parts[0].toLowerCase())) return '';
    text = parts[0];
  }
  text = text.replace(/^@/, '');
  return /^[A-Za-z0-9.\-_]{3,80}$/.test(text) ? text : '';
}

export function bdPhone(value) {
  const d = String(value || '').replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/\D/g, '');
  const m = d.match(/^(?:00)?(?:880?|0)?(1[3-9]\d{8})$/);
  return m ? `0${m[1]}` : '';
}

const web = (url) => (/^https:\/\//i.test(String(url || '').trim()) ? String(url).trim() : '');
const handle = (value) => String(value || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');

export function channels(contact) {
  const list = [];
  const page = messengerName(contact.messenger);
  if (page) list.push({ key: 'messenger', name: 'Messenger', url: `https://m.me/${encodeURIComponent(page)}`, prefill: `https://m.me/${encodeURIComponent(page)}?text=` });
  const wa = bdPhone(contact.whatsapp);
  if (wa) list.push({ key: 'whatsapp', name: 'WhatsApp', url: `https://wa.me/88${wa}`, prefill: `https://wa.me/88${wa}?text=` });
  const ig = handle(contact.instagram);
  // Instagram can not receive a written message, so the website copies it for the customer to paste
  if (ig) list.push({ key: 'instagram', name: 'Instagram', url: `https://www.instagram.com/${encodeURIComponent(ig)}`, chat: `https://ig.me/m/${encodeURIComponent(ig)}`, paste: true });
  const phone = bdPhone(contact.phone);
  if (phone) list.push({ key: 'phone', name: phone, url: `tel:+88${phone}` });
  return list;
}

/** The yellow box: Messenger first, then WhatsApp, then your Facebook page. */
export function orderTarget(contact) {
  const all = channels(contact);
  const main = all.find((c) => c.key === 'messenger') || all.find((c) => c.key === 'whatsapp');
  if (main) return main;
  if (web(contact.facebook)) return { key: 'facebook', name: 'Facebook', url: web(contact.facebook), paste: true };
  return all[0] || { key: 'contact', name: '', url: '#contact' };
}

export function contactLogos(contact) {
  const find = (key) => channels(contact).find((c) => c.key === key);
  const email = String(contact.email || '').trim();
  return [
    find('messenger') && { key: 'messenger', name: 'Messenger', url: find('messenger').url },
    web(contact.facebook) && { key: 'facebook', name: 'Facebook', url: web(contact.facebook) },
    find('instagram') && { key: 'instagram', name: 'Instagram', url: find('instagram').url },
    find('whatsapp') && { key: 'whatsapp', name: 'WhatsApp', url: find('whatsapp').url },
    find('phone') && { key: 'phone', name: find('phone').name, url: find('phone').url },
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && { key: 'email', name: email, url: `mailto:${email}` },
    web(contact.tiktok) && { key: 'tiktok', name: 'TikTok', url: web(contact.tiktok) },
    web(contact.youtube) && { key: 'youtube', name: 'YouTube', url: web(contact.youtube) },
  ].filter(Boolean);
}

/** Words the message builder needs, in the language of the page. */
export const messageWords = (t, shopName) => ({
  hi: t('m_hi', { shop: shopName }), ask: t('m_ask', { shop: shopName }), plain: t('m_plain', { shop: shopName }), delivery: t('delivery'), inside: t('inside'), outside: t('outside'),
  name: t('m_name'), phone: t('m_phone'), address: t('m_address'),
});
