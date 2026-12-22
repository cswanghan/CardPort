const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {spawnSync}=require("node:child_process");
const {analyze,report,LIMIT}=require("../src/cardport.js");
const demo=fs.readFileSync("examples/contacts.vcf");
const card=(body,version="2.1")=>"BEGIN:VCARD\nVERSION:"+version+"\n"+body+"\nEND:VCARD\n";
const one=(s,o)=>analyze(card(s),o)[0];

test("handles Android QP, groups, apparent duplicate and bad record independently",()=>{
  const rows=analyze(demo);
  assert.equal(rows.length,6);
  assert.equal(rows[0].name,"林晓雨");
  assert.match(rows[1].vcf,/item1\.X-ABLABEL:Studio/);
  assert.deepEqual(rows[2].matches,[2]);
  assert.deepEqual(rows[3].skipped,["X-ANDROID-CUSTOM"]);
  assert.equal(rows[5].failure,"version");
  assert.equal(rows[5].vcf,"");
  assert.ok(!JSON.stringify(report(rows)).includes("jin@"));
});
test("soft line break and encoded field separators",()=>{
  const r=one("N;ENCODING=QUOTED-PRINTABLE:=E6=9E=97;=E6=99=\n=93;;;\nNOTE;ENCODING=QUOTED-PRINTABLE:a=3Bb=0AEND=3AVCARD");
  assert.equal(r.name,"林晓");
  assert.match(r.vcf,/NOTE:a\\;b\\nEND:VCARD\r\nEND:VCARD/);
});
test("GB18030 and raw folded bytes",()=>{
  assert.equal(one("FN;CHARSET=GB18030;ENCODING=QUOTED-PRINTABLE:=D6=D0=CE=C4").name,"中文");
  const a=Buffer.from(card("FN:中"));
  const cut=a.indexOf(0xe4)+1;
  assert.equal(analyze(Buffer.concat([a.subarray(0,cut),Buffer.from("\n "),a.subarray(cut)]))[0].name,"中");
});
test("UTF-8 lines fit 75 octets and survive round trip",()=>{
  const r=one("FN:"+"林🌲".repeat(48)+"\nORG:Team\\; East;One\nTEL;CELL;PREF:+12345678");
  assert.ok(r.vcf.split("\r\n").every(line=>Buffer.byteLength(line)<=75));
  assert.equal(analyze(r.vcf)[0].vcf,r.vcf);
  assert.match(r.vcf,/TYPE=CELL,PREF/);
});
test("account for truncated, nested, unknown and unparseable data",()=>{
  const r=analyze("preamble\nBEGIN:VCARD\n"+card("FN:X")+card("FN:bad","4.0")+"BEGIN:VCARD");
  assert.deepEqual(r.map(x=>x.failure),["outside","incomplete",undefined,"version","incomplete"]);
  assert.equal(one("FN;CHARSET=no-such-thing:A").failure,"encoding");
  assert.equal(one("FN;ENCODING=QUOTED-PRINTABLE:A=GG").failure,"encoding");
  assert.equal(one("FN:X\nFN:Y").failure,"ambiguous");
  assert.equal(one("ORG:no name").failure,"noName");
});
test("iCloud limits apply to individual cards",()=>{
  const c="FN:X\nNOTE:"+"n".repeat(256*1024);
  assert.equal(one(c).failure,"cardLimit");
  assert.ok(one(c,{target:"android"}).vcf);
  const photo="FN:X\nPHOTO;JPEG;ENCODING=BASE64:/9j/"+("AAAA".repeat(77000));
  assert.equal(one(photo).failure,"photoLimit");
  assert.deepEqual(one(photo,{photos:false}).flags,["omittedPhoto","generated"]);
});
test("never dereference URIs or turn data into field names",()=>{
  const r=one("FN:A\nPHOTO;VALUE=URL:https://example.org/test.png\nURL:javascript:unsafe\nX-UNKNOWN:text");
  assert.doesNotMatch(r.vcf,/https|javascript|UNKNOWN/);
  assert.ok(r.flags.includes("externalPhoto"));
  assert.equal(one("FN:A\nPHOTO;ENCODING=b:bad").failure,"photo");
});
test("matches shared details without merging different people",()=>{
  const r=analyze(card("FN:A\nEMAIL:someone@example.org")+card("FN:B\nEMAIL:Someone@example.org"));
  assert.deepEqual(r.map(a=>a.matches),[[2],[1]]);
  assert.ok(r.every(a=>a.vcf));
});
test("limit and empty file errors",()=>{
  assert.throws(()=>analyze(""),/empty/);
  assert.throws(()=>analyze(new Uint8Array(LIMIT+1)),/tooLarge/);
});
test("CLI returns partial success and refuses to overwrite",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"cardport-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const out=path.join(dir,"out");
  const run=(infile,dest)=>spawnSync(process.execPath,["cli.js",infile,dest]);
  assert.equal(run("examples/contacts.vcf",out).status,1);
  const f=path.join(out,"contacts.vcf"),bytes=fs.readFileSync(f);
  assert.equal(analyze(bytes).length,5);
  assert.equal(run("examples/contacts.vcf",out).status,2);
  assert.deepEqual(fs.readFileSync(f),bytes);
  assert.equal(run(f,path.join(dir,"again")).status,0);
});
test("delimiters inside quoted parameters do not corrupt phone values",()=>{
  assert.deepEqual(one('FN:A\nTEL;TYPE=HOME;X-NOTE="x:y;z":123456789').phones,["123456789"]);
  assert.equal(one('FN:A\nTEL;TYPE="HOME:12345').failure,"syntax");
});
test("invalid calendar dates are disclosed and never exported",()=>{
  assert.match(one("FN:A\nBDAY:20240229").vcf,/BDAY:2024-02-29/);
  for (const d of ["2023-02-29","20219999","--0603"]) {
    const result=one("FN:A\nBDAY:"+d);
    assert.deepEqual(result.skipped,["BDAY"]); assert.doesNotMatch(result.vcf,/BDAY/);
  }
});
