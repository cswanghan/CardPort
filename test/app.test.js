const {JSDOM}=require("jsdom");
const test=require("node:test"),assert=require("node:assert/strict");
const html=require("node:fs").readFileSync("CardPort.html","utf8");
function setup(t){
  const saved=[];
  const dom=new JSDOM(html,{runScripts:"dangerously",beforeParse(w){
    Object.assign(w,{TextEncoder,TextDecoder,Blob});
    w.URL.createObjectURL=b=>{saved.push(b);return "blob:example";};
    w.HTMLAnchorElement.prototype.click=()=>{};
  }});
  t.after(()=>dom.window.close());
  return {by:id=>dom.window.document.getElementById(id),saved,win:dom.window};
}
test("sample, filter, change target, language, downloads and reset",async t=>{
  const {by,saved,win}=setup(t);
  by("sample").click();
  assert.equal(by("rows").children.length,6);
  by("filter").value="shared";by("filter").dispatchEvent(new win.Event("change"));
  assert.equal(by("rows").children.length,2);
  by("android").click();
  assert.equal(by("android").getAttribute("aria-pressed"),"true");
  by("lang").click();
  assert.match(by("save").textContent,/5/);
  by("save").click();by("report").click();
  assert.equal((await saved[0].text()).match(/BEGIN:VCARD/g).length,5);
  assert.equal(JSON.parse(await saved[1].text()).length,6);
  by("reset").click();assert.equal(by("rows").children.length,0);
  assert.ok(!by("empty").hidden);
});
test("drag and drop input is rendered as text only",async t=>{
  const {by,win}=setup(t);
  const data="BEGIN:VCARD\nVERSION:3.0\nFN:<img src=x onerror=alert(1)>\nEND:VCARD\n";
  const f={name:"test.vcf",size:data.length,arrayBuffer:async()=>new TextEncoder().encode(data).buffer};
  by("drop").ondrop({preventDefault(){},dataTransfer:{files:[f]}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(by("rows").textContent,/<img/);
  assert.equal(by("rows").querySelector("img"),null);
});
