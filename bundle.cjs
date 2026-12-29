// Export a portable offline demo without dependencies.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8');
const dataURL = (file,type) => 'data:image/'+type+';base64,'+
  fs.readFileSync(path.join(__dirname,file)).toString('base64');
const html=read('index.html')
  .replace('<link rel="stylesheet" href="ui.css">',()=>'<style>'+read('ui.css')+'</style>')
  .replace(/  <script defer src="[^"]+"><\/script>\n/g,'')
  .replace('</body>',()=>['assets/icons.js','model.js','app.js'].map(file=>'<script>\n'+read(file)+'\n</script>').join('\n')+
    '\n<!-- '+read('assets/LUCIDE-LICENSE').replaceAll('--','—')+' -->\n</body>')
  .replaceAll('assets/still.webp',dataURL('assets/still.webp','webp'))
  .replaceAll('assets/ukrcraft.svg',dataURL('assets/ukrcraft.svg','svg+xml'));
fs.writeFileSync(process.argv[2]||'ukrcraft-ops-demo.html',html);
