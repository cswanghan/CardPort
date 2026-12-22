const fs = require("node:fs");
const get = name => fs.readFileSync(name,"utf8").replace(/\r\n/g,"\n");
const html = get("src/template.html")
  .replace("/* CORE */",()=>get("src/cardport.js"))
  .replace("/* UI */",()=>get("src/ui.js"))
  .replace("/* EXAMPLE */",()=>JSON.stringify(get("examples/contacts.vcf")).replaceAll("<","\\u003c"))
  .replace("/* STYLES */",()=>get("src/style.css"));
if (process.argv.includes("--check")) {
  if (html!==get("CardPort.html")) throw Error("Run node scripts/build.js");
} else fs.writeFileSync("CardPort.html",html);
