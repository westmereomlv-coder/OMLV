import fs from 'fs';
import path from 'path';

function walk(dir) {
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) {
      walk(full);
    } else if (full.endsWith('.module.css')) {
      const content = fs.readFileSync(full, 'utf8');
      if (content.includes('#0284c7') || content.includes('#0369a1')) {
        const updated = content.replaceAll('#0284c7', '#2563eb').replaceAll('#0369a1', '#1d4ed8');
        fs.writeFileSync(full, updated, 'utf8');
        console.log('Updated:', full);
      }
    }
  }
}

walk('src/components');
console.log('All CSS components updated to Sapphire Blue.');
