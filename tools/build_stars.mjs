import fs from 'fs';
const s=JSON.parse(fs.readFileSync('node_modules/d3-celestial/data/stars.6.json')).features.filter(f=>f.properties.mag<=4.6);
fs.writeFileSync('data/stars.json','[\n'+s.map(f=>JSON.stringify([+f.geometry.coordinates[0].toFixed(2),+f.geometry.coordinates[1].toFixed(2),f.properties.mag,+f.properties.bv||0])).join(',\n')+'\n]');
console.log(s.length);
