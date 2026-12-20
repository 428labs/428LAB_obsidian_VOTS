import fs from 'node:fs'
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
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
if (JSON.parse(read("package.json")).version !== JSON.parse(read("manifest.json")).version)
  throw new Error("Package and manifest versions must match");
fs.writeFileSync("main.js", main);
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync("dist/main.js", main);
for (const name of ["styles.css", "manifest.json"])
  fs.writeFileSync("dist/" + name, read(name));
