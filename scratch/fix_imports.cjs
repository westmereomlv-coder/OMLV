const fs = require('fs');
const path = require('path');

const servicesDir = path.join(__dirname, '../src/services');
const files = fs.readdirSync(servicesDir);

files.forEach(f => {
  if (f.endsWith('.js')) {
    const fullPath = path.join(servicesDir, f);
    let content = fs.readFileSync(fullPath, 'utf8');
    let updated = false;

    // Replace from './dbHelper' with from './dbHelper.js'
    if (content.includes("from './dbHelper'") || content.includes('from "./dbHelper"')) {
      content = content.replace(/from\s+['"]\.\/dbHelper['"]/g, "from './dbHelper.js'");
      updated = true;
    }

    if (updated) {
      fs.writeFileSync(fullPath, content, 'utf8');
      console.log('Updated dbHelper import in:', f);
    }
  }
});
