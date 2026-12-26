// The order message. Used by the server (first link) and by the phone (after choosing colour, size and quantity).
// The dashboard understands this format: "Paste message" turns it back into an order.

export function buildMessage(words, lines, { area = '', charge = 0, link = '', ask = false } = {}) {
  if (!lines.length) return `${words.plain}\n`;
  const many = lines.length > 1;
  const out = [ask ? words.ask : words.hi];
  lines.forEach((l, i) => {
    const what = [l.code, l.colour, l.size].filter(Boolean).join(', ');
    out.push(`${many ? `${i + 1}. ` : ''}${l.name} (${what})${ask ? '' : ` x${l.qty} = ৳${l.price * l.qty}`}`);
  });
  if (link) out.push(link);
  if (ask) return out.join('\n');
  if (area) out.push(`${words.delivery}: ${words[area]} ৳${charge}`);
  out.push('', `${words.name}: `, `${words.phone}: `, `${words.address}: `);
  return out.join('\n');
}

export const withText = (channel, message) => (channel.prefill ? channel.prefill + encodeURIComponent(message) : channel.chat || channel.url);
