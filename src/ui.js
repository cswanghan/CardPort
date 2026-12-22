(() => {
  "use strict";
  const copy = {
    title:["把通讯录带到新手机","Take your contacts with you"],
    explain:["修复旧版 vCard 的中文编码，找出可能重复的号码。在导入 iPhone 或安卓前，先检查每位联系人。","Repair legacy text encoding and flag shared numbers before importing contacts on iPhone or Android."],
    dest:["导入到","Import into"], photos:["保留内嵌头像","Keep embedded photos"],
    drop:["将通讯录文件拖到这里","Drop your contact file here"], choose:["选择 VCF 文件","Choose a VCF file"],
    limit:["vCard 2.1 或 3.0 · 最大 24 MiB","vCard 2.1 or 3.0 · Up to 24 MiB"],
    noFile:["没有文件？","No file handy?"], sample:["用 6 条示例试试","Try six sample cards"],
    reset:["清空并重选","Clear & restart"], search:["姓名、号码、邮箱","Search contacts"],
    all:["全部联系人","All contacts"], good:["可导出","Ready"], shared:["共用信息","Shared details"], bad:["已隔离","On hold"],
    warning:["有提醒","Warnings"], review:["共用号码或邮箱的联系人会分别保留。隔离项不会写入新文件，请保留原件。","Cards with shared numbers or email stay separate. Cards on hold are excluded from the VCF. Keep the original."],
    save:["导出 {n} 位联系人","Export {n} contacts"], report:["下载检查报告","Download report"],
    local:["文件仅在本机处理，不上传、不保存到网站。","Your contacts stay on this device. No upload or web storage."],
    empty:["未找到联系人","No contacts found"], tooLarge:["文件超过 24 MiB","File exceeds 24 MiB"], tooMany:["条目超过 25,000 个","More than 25,000 blocks"],
    encoding:["文字编码无法可靠解码","Unsupported or invalid encoding"], syntax:["字段格式有误","Invalid field syntax"],
    incomplete:["缺少结束标记","Missing end marker"], outside:["名片外有未识别内容","Content outside a card"], version:["仅支持 vCard 2.1 和 3.0","Expected vCard 2.1 or 3.0"],
    noName:["缺少可用姓名和联系方式","No usable name, phone or email"], ambiguous:["姓名字段冲突","Conflicting names"],
    generated:["已补全姓名字段","Filled in a name field"], skipped:["已跳过字段","Skipped fields"],
    label:["自定义标签可能不兼容","Custom label may be lost"],
    photo:["不支持的头像，请尝试取消保留","Unsupported photo. Try excluding photos."],
    omittedPhoto:["已按设置移除头像","Photo omitted by request"], externalPhoto:["未加载外部头像","External photo omitted"],
    photoLimit:["头像大于 224 KiB，请尝试取消保留","Photo over 224 KiB. Try excluding photos."],
    cardLimit:["名片大于 256 KiB，请尝试取消保留头像","Card over 256 KiB. Try excluding photos."],
    problem:["无法读取文件，请检查原件","Cannot read the file. Check the original."],
    one:["请一次选择一个文件","Choose one file at a time"], unnamed:["待核查条目","Review this entry"],
    prev:["上一页","Previous page"],next:["下一页","Next page"], related:["共用号码或邮箱，另见","Shared details with"]
  };
  const el=id=>document.getElementById(id);
  const node=(tag,str)=>Object.assign(document.createElement(tag),{textContent:str});
  let lang=navigator.language.startsWith("zh")?0:1;
  const t=k=>(copy[k]||copy.problem)[lang];
  let input=null,rows=[],target="icloud",page=0,seq=0;
  function localize(){
    document.documentElement.lang=lang?"en":"zh-Hans";
    el("lang").textContent=lang?"简体中文":"English";
    document.querySelectorAll("[data-k]").forEach(n=>n.textContent=t(n.dataset.k));
    el("query").placeholder=t("search");
    el("query").setAttribute("aria-label",t("search"));
    for (const k of ["prev","next"]) el(k).setAttribute("aria-label",t(k));
    const choice=el("filter").value;
    el("filter").replaceChildren(...["all","good","shared","warning","bad"].map(k=>new Option(t(k),k)));
    el("filter").value=choice||"all";
    el("filter").setAttribute("aria-label",t("all"));
    refresh();
  }
  function refresh(){
    for (const dest of ["android","icloud"]) el(dest).setAttribute("aria-pressed",String(dest===target));
    el("error").hidden=true;
    rows=[];
    if(input) {
      try { rows=CardPort.analyze(input,{target,photos:el("photos").checked}); }
      catch(error) { problem(error.message); }
    }
    el("empty").hidden=!!rows.length;el("review").hidden=!rows.length;
    if (rows.length) render();
  }
  function problem(code){
    el("error").textContent=t(code);el("error").hidden=false;
  }
  function render(){
    const good=rows.filter(r=>!r.failure).length;
    const shared=rows.filter(r=>r.matches.length).length;
    const totals={good, shared, bad:rows.length-good};
    el("stats").replaceChildren(...Object.entries(totals).map(([k,v])=>{
      const a=node("div",t(k));a.prepend(node("b",v));return a;
    }));
    const q=el("query").value.trim().toLowerCase(),filter=el("filter").value;
    const list=rows.filter(r=>({all:true,good:!r.failure,bad:r.failure,shared:r.matches.length,warning:r.flags.length}[filter]) &&
      [r.name,...r.phones,...r.emails].some(x=>x.toLowerCase().includes(q)));
    const pages=Math.max(1,Math.ceil(list.length/15));
    page=Math.max(0,Math.min(page,pages-1));
    const items=list.slice(page*15,page*15+15).map(r=>{
      const a=document.createElement("li");
      a.append(node("strong","#"+r.number+"  "+(r.name||t("unnamed"))));
      a.append(node("p",[...r.phones,...r.emails].join(" · ")));
      const notes=r.flags.map(t);
      if (r.skipped.length) notes.push(r.skipped.join(", "));
      if (r.matches.length) notes.push(t("related")+" #"+r.matches.join(", #"));
      if (r.failure){a.className="bad";notes.unshift(t("bad")+" · "+t(r.failure));}
      if(notes.length)a.append(node("small",notes.join(" · ")));
      return a;
    });
    el("rows").replaceChildren(...(items.length?items:[node("li",t("empty"))]));
    el("page").textContent=(page+1)+" / "+pages;
    el("prev").disabled=page===0; el("next").disabled=page>=pages-1;
    el("save").disabled=!good;
    el("save").textContent=t("save").replace("{n}",good);
  }
  function start(data,name){
    seq++; input=data; page=0;
    el("query").value="";el("filter").value="all";el("file").value="";
    el("filename").textContent=name;
    refresh();
  }
  async function load(files){
    const id=++seq;
    if (files.length!==1) return problem("one");
    const f=files[0];
    if(f.size>CardPort.LIMIT) return problem("tooLarge");
    try{const data=await f.arrayBuffer();if(id===seq) start(data,f.name);}
    catch{if(id===seq)problem("problem");}
  }
  function download(content,name,mime){
    const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement("a");
    a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  for(const dest of ["android","icloud"]) el(dest).onclick=()=>{target=dest;refresh();};
  el("photos").onchange=refresh;
  el("lang").onclick=()=>{lang=1-lang;localize();};
  el("pick").onclick=()=>el("file").click();
  el("file").onchange=e=>load(e.target.files);
  el("drop").ondragover=e=>{e.preventDefault();el("drop").classList.add("over");};
  el("drop").ondragleave=()=>el("drop").classList.remove("over");
  el("drop").ondrop=e=>{e.preventDefault();el("drop").classList.remove("over");load(e.dataTransfer.files);};
  el("sample").onclick=()=>start(demoInput,"contacts.vcf");
  el("reset").onclick=()=>{start(null,"");el("rows").replaceChildren();el("pick").focus();};
  el("query").oninput=el("filter").onchange=()=>{page=0;render();};
  el("prev").onclick=()=>{page--;render();};el("next").onclick=()=>{page++;render();};
  el("save").onclick=()=>download(rows.map(r=>r.vcf).join(""),"CardPort-"+target+".vcf","text/vcard;charset=utf-8");
  el("report").onclick=()=>download(JSON.stringify(CardPort.report(rows),null,2),"CardPort-report.json","application/json");
  localize();
})();
