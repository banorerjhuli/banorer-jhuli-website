// Turns the source files into small files for the browser.
//   web/        -> customer website      dashboard/ -> /monitor
import { context, build } from 'esbuild';

const options = {
  entryPoints: { site: 'web/site.js', 'site-style': 'web/site.css', slips: 'web/slips.js', 'slips-style': 'web/slips.css', monitor: 'dashboard/main.jsx', 'monitor-style': 'dashboard/monitor.css' },
  outdir: 'public/assets', chunkNames: 'part-[hash]', bundle: true, splitting: true, format: 'esm', target: ['es2020', 'safari14.1'], minify: true, jsx: 'transform',
  define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', logLevel: 'info', loader: { '.gs': 'text' },
};

if (process.argv.includes('--watch')) await (await context({ ...options, minify: false })).watch();
else await build(options);
