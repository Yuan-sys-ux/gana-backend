const fs = require('fs');
const content = fs.readFileSync('c:\\Users\\MyBook Hype\\OneDrive\\Documents\\TA Project\\gana-backend\\server.js', 'utf8');
const lines = content.split('\n');

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('app.get') || line.includes('app.post') || line.includes('app.put') || line.includes('app.delete')) {
    console.log(`${i+1}: ${line.trim()}`);
  }
}
