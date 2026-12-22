#!/usr/bin/env node
const fs=require("node:fs"),path=require("node:path");
const {analyze,report,LIMIT}=require("./src/cardport.js");
const [input,out,...args]=process.argv.slice(2);
const usage="node cli.js INPUT.vcf NEW_DIRECTORY [--android] [--no-photos]";
if (input==="--help") {console.log(usage);process.exit(0);}
if (!input||!out||args.some(x=>!["--android","--no-photos"].includes(x))) {
  console.error(usage);process.exit(2);
}
try {
  const stat=fs.statSync(input);
  if (!stat.isFile()||stat.size>LIMIT) throw Error("Expected a VCF file up to 24 MiB.");
  const target=args.includes("--android")?"android":"icloud";
  const rows=analyze(fs.readFileSync(input),{target,photos:!args.includes("--no-photos")});
  fs.mkdirSync(out,{mode:0o700});
  const save=(file,data)=>fs.writeFileSync(path.join(out,file),data,{flag:"wx",mode:0o600});
  save("report.json",JSON.stringify(report(rows),null,2)+"\n");
  const ready=rows.filter(r=>r.vcf);
  if (ready.length) save("contacts.vcf",ready.map(r=>r.vcf).join(""));
  console.log(ready.length+" ready, "+(rows.length-ready.length)+" held back. Review report.json before import.");
  if (rows.length!==ready.length) process.exitCode=1;
} catch(e){console.error("CardPort:",e.message);process.exitCode=2;}
