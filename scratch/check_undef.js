import { execSync } from 'child_process';

const browserGlobals = new Set([
  'window', 'document', 'localStorage', 'sessionStorage', 'console',
  'alert', 'confirm', 'prompt', 'setTimeout', 'clearTimeout',
  'setInterval', 'clearInterval', 'Date', 'Math', 'JSON', 'Promise',
  'Object', 'Array', 'String', 'Number', 'Boolean', 'RegExp', 'Map',
  'Set', 'Blob', 'URL', 'FileReader', 'FormData', 'fetch', 'Headers',
  'Request', 'Response', 'CustomEvent', 'Event', 'HTMLInputElement',
  'navigator', 'history', 'location', 'sessionStorage', 'Intl',
  'Error', 'TypeError', 'RangeError', 'parseInt', 'parseFloat', 'isNaN',
  'encodeURIComponent', 'decodeURIComponent'
]);

try {
  let jsonStr = '';
  try {
    jsonStr = execSync('npx oxlint -D no-undef --format json src/components/ src/services/', { encoding: 'utf8' });
  } catch (err) {
    jsonStr = err.stdout;
  }

  const report = JSON.parse(jsonStr);
  const diagnostics = report.diagnostics || [];
  const realErrors = [];

  for (const item of diagnostics) {
    if (item.code === 'eslint(no-undef)' || item.code === 'no-undef') {
      const match = item.message.match(/'([^']+)' is not defined/);
      if (match) {
        const varName = match[1];
        if (!browserGlobals.has(varName)) {
          realErrors.push({
            file: item.filename,
            message: item.message,
            variable: varName,
            labels: item.labels
          });
        }
      }
    }
  }

  console.log('REAL UNDEFINED ERRORS FOUND:', realErrors.length);
  realErrors.forEach(e => {
    console.log(`${e.file} -> '${e.variable}'`);
  });
} catch (e2) {
  console.error('Script failed:', e2);
}
