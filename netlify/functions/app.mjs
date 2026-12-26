// Only used if you move from Vercel to Netlify. The shop itself stays the same.
import { handle } from '../../server/app.js';

export default (request, context) => handle(request, {
  ip: context.ip,
  geo: { country: context.geo?.country?.code, region: context.geo?.subdivision?.code, city: context.geo?.city },
});

export const config = { path: '/*', preferStatic: true };
