import fs from 'node:fs'
const read = file => fs.readFileSync(file, 'utf8')
const license = '/*\n'+read('LICENSE')+'\n*/\n'
const wasm = fs.readFileSync('engine/vots.wasm').toString('base64')
const source = license+'const binary = '+JSON.stringify(wasm)+'\nconst processor = '+JSON.stringify(read('engine/worklet.js'))+'\n'+read('engine/api.js')
const engine = source+'\nmodule.exports = { VOTS }\n'
const main =
  "const {VOTS}=(()=>{const module={exports:{}};\n" +
  engine +
  "\nreturn module.exports})()\nconst mixSource=" +
  JSON.stringify(read("focus.js")) +
  "\n" +
  read("plugin.cjs");
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync("dist/main.js", main);
for (const name of ["styles.css", "manifest.json"])
  fs.copyFileSync(name, "dist/" + name);


