import fs from 'fs';
import path from 'path';

const servicesDir = './src/services';
const collections = new Set();

fs.readdirSync(servicesDir).forEach(file => {
  if (file.endsWith('.js')) {
    const content = fs.readFileSync(path.join(servicesDir, file), 'utf8');
    const regex = /dbHelper\.(list|get|create|update|delete)\(\s*['"]([^'"]+)['"]/g;
    let m;
    while ((m = regex.exec(content)) !== null) {
      collections.add(m[2]);
    }
  }
});

console.log('ALL COLLECTIONS IN SERVICES:');
console.log(Array.from(collections).sort());
