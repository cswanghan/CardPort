/* CardPort • offline vCard 2.1 / 3.0 migration. No network or contacts API. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CardPort = factory();
})(globalThis, function () {
  "use strict";
  const encoder = new TextEncoder();
  const size = s => encoder.encode(s).length;
  const LIMIT = 24 * 1024 * 1024;
  const plain = new Set(["FN","TITLE","ROLE","NOTE","EMAIL","TEL","NICKNAME","X-ABLABEL",
    "X-PHONETIC-FIRST-NAME","X-PHONETIC-MIDDLE-NAME","X-PHONETIC-LAST-NAME","X-ABRELATEDNAMES",
    "UID","CATEGORIES","ORG","N","ADR","LABEL","BDAY","URL"]);
  const labeled = new Set(["TEL","ADR","EMAIL","URL","LABEL","X-ABRELATEDNAMES"]);
  const fail = code => { throw new Error(code); };
  const text = (s, charset, qp) => {
    if (qp) {
      if (/=(?![a-f0-9]{2})/i.test(s)) fail("encoding");
      s = s.replace(/=([a-f0-9]{2})/gi, (_, h) => String.fromCharCode(parseInt(h,16)));
    }
    const bytes = Uint8Array.from(s, c => c.charCodeAt(0));
    let output;
    try {
      output = new TextDecoder(charset || "utf-8", { fatal: true }).decode(bytes);
    } catch { fail("encoding"); }
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(output)) fail("encoding");
    return output.replace(/\r\n?/g, "\n");
  };

  // Accept arbitrary physical folds (even inside a UTF-8 character) before decoding.
  function records(bytes) {
    if (bytes.length > LIMIT) fail("tooLarge");
    let raw = "";
    for (let i = 0; i < bytes.length; i += 8192)
      raw += String.fromCharCode(...bytes.subarray(i, i+8192));
    const blocks = [];
    let card = null, line = "", stray = false;
    function flush() {
      if (card && line) card.push(line);
      line = "";
    }
    function end(code) {
      flush();
      blocks.push({ lines: card || [], code });
      card = null;
      if (blocks.length > 25000) fail("tooMany");
    }
    for (let part of raw.replace(/^\xef\xbb\xbf/, "").split(/\r\n|\r|\n/)) {
      if (/^BEGIN:VCARD\s*$/i.test(part)) {
        if (card) end("incomplete");
        if (stray) { end("outside"); stray=false; }
        card = [];
      } else if (/^END:VCARD\s*$/i.test(part)) {
        end(card ? null : "outside");
      } else if (card) {
        if (line.endsWith("=") && /;ENCODING=QUOTED-PRINTABLE[;:]/i.test(line.slice(0,1024))) {
          line = line.slice(0,-1) + part.replace(/^[ \t]/,"");
        } else if (line && /^[ \t]/.test(part)) {
          line += part.slice(1);
        } else if (line && /^[A-Za-z0-9+/]+=*$/.test(part) &&
                   /;ENCODING=(?:B|BASE64)[;:]/i.test(line.slice(0,1024))) {
          line += part;
        } else { flush(); line = part; }
      } else if (part.trim()) stray=true;
    }
    if (card) end("incomplete");
    if (stray) end("outside");
    if (!blocks.length) fail("empty");
    return blocks;
  }

  function parts(value, sep) {
    const parts = [""];
    for (let i=0; i<value.length; i++) {
      if (value[i] === sep) parts.push("");
      else {
        const escaped = value[i] === "\\" && i+1 < value.length;
        parts[parts.length-1] += value[i];
        if (escaped) parts[parts.length-1] += value[++i];
      }
    }
    return parts;
  }
  function unescape(s) {
    return s.replace(/\\([nN,;\\:])/g, (_, x) => /[nN]/.test(x) ? "\n" : x);
  }
  function escape(s) {
    return s.replace(/[\\;,]/g, "\\$&").replace(/\n/g,"\\n");
  }
  function fold(line) {
    let out = "", w=0;
    for (const cp of line) {
      const n = cp.codePointAt(0);
      const len = n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4;
      if (w + len > 75) { out += "\r\n "; w=1; }
      out += cp; w += len;
    }
    return out;
  }
  function field(line) {
    const pieces=[];
    let colon=-1, quoted=false, last=0;
    for (let i=0; i<line.length && i<=1024; i++) {
      if (line[i]==='"') quoted=!quoted;
      if (quoted) continue;
      if (line[i]===";" || line[i]===":") {
        pieces.push(line.slice(last,i));
        last=i+1;
        if(line[i]===":") {colon=i;break;}
      }
    }
    if (colon < 1) fail("syntax");
    const [prop,...params]=pieces;
    const m=/^(?:([\w-]+)\.)?([a-z0-9-]+)$/i.exec(prop);
    if (!m) fail("syntax");
    const name=m[2].toUpperCase();
    let encoding="", charset="", types=[];
    for (let param of params) {
      const equal=param.indexOf("=");
      const k=equal<0?"TYPE":param.slice(0,equal).toUpperCase();
      const v=param.slice(equal+1).replace(/^"|"$/g,"").toUpperCase();
      if (k==="ENCODING") encoding=v;
      if (k==="CHARSET") charset=v;
      if (k==="TYPE") types.push(...v.split(","));
    }
    return {name, group:m[1] ? m[1]+"." : "", encoding, charset, types, value:line.slice(colon+1)};
  }

  function convertCard(block, number, options) {
    let name="", family, version="", photoSize=0;
    const items=[], phones=[], emails=[], flags=new Set(), skipped=new Set();
    const row={number, name, phones, emails, flags:[], skipped:[], vcf:"", version:"", bytes:0, matches:[]};
    try {
      if (block.code) fail(block.code);
      const fields=block.lines.map(field);
      const versions=fields.filter(f=>f.name==="VERSION");
      if (versions.length!==1) fail("version");
      version=versions[0].value.trim();
      if (!["2.1","3.0"].includes(version)) fail("version");
      row.version=version;
      for (const f of fields) {
        const {group,types,encoding,charset,value}=f;
        const key=f.name;
        if (key==="VERSION") continue;
        if (key==="PHOTO") {
          if (!options.photos) { flags.add("omittedPhoto"); continue; }
          if (!["B","BASE64"].includes(encoding)) { flags.add("externalPhoto"); continue; }
          const b64=value.replace(/[ \t]/g,"");
          if (!/^[a-z0-9+/]+={0,2}$/i.test(b64) || b64.length%4) fail("photo");
          const fmt = b64.startsWith("/9j/")?"JPEG":b64.startsWith("iVBORw0KGgo")?"PNG":
            b64.startsWith("R0lGOD")?"GIF":b64.startsWith("Qk")?"BMP":"";
          if (!fmt || b64.length<16) fail("photo");
          photoSize += b64.length/4*3-(b64.endsWith("==")?2:b64.endsWith("=")?1:0);
          if (options.target==="icloud" && photoSize>224*1024) fail("photoLimit");
          items.push(group+"PHOTO;ENCODING=b;TYPE="+fmt+":"+b64);
          continue;
        }
        if (!plain.has(key)) {
          if (!["REV","PRODID"].includes(key)) { skipped.add(key); flags.add("skipped"); }
          continue;
        }
        const qp = encoding==="QUOTED-PRINTABLE";
        if (encoding && !qp && !["8BIT","7BIT"].includes(encoding)) fail("encoding");
        const delimiter = ["N","ADR","ORG"].includes(key) ? ";" :
          ["NICKNAME","CATEGORIES"].includes(key) ? "," : "";
        const values = (delimiter ? parts(value,delimiter) : [value]).map(raw=>{
          const decoded=text(raw,charset,qp);
          return qp && version==="2.1" ? decoded : unescape(decoded);
        });
        if (!values.some(u=>u.trim())) continue;
        const v=values[0];
        if (key==="FN") {
          if (name && name!==v) fail("ambiguous");
          name=v; continue;
        }
        if (key==="N") {
          if (family || values.length>5) fail("ambiguous");
          family=values; continue;
        }
        if (key==="ADR") {
          if (values.length>7) fail("syntax");
          while (values.length<7) values.push("");
        }
        let val=values.map(escape).join(delimiter);
        if (key==="TEL") { phones.push(v); }
        if (key==="EMAIL") { emails.push(v); }
        if (key==="URL") {
          if (!/^https?:\/\/[^\s]+$/i.test(v)) { flags.add("skipped"); skipped.add(key); continue; }
          val=v;
        }
        if (key==="BDAY") {
          const birth=/^(\d{4})-?(\d\d)-?(\d\d)$/.exec(v);
          if (!birth) { flags.add("skipped"); skipped.add(key); continue; }
          val=birth.slice(1).join("-");
          const instant = new Date(val+"T00:00:00Z");
          if (Number.isNaN(instant.valueOf()) || instant.toISOString().slice(0,10)!==val) {
            flags.add("skipped"); skipped.add(key); continue;
          }
        }
        const valid=types.filter(t=>/^[a-z0-9-]+$/i.test(t)).map(t=>t==="MOBILE"?"CELL":t);
        if (valid.length!==types.length) flags.add("label");
        if (group && key==="X-ABLABEL" && options.target==="android") flags.add("label");
        const params=valid.length && labeled.has(key)?";TYPE="+[...new Set(valid)].join(","):"";
        items.push(group+key+params+":"+val);
      }
      if (!name) {
        if (family) {
          const [last,first,middle,prefix,suffix]=family;
          name=(/[\u3400-\u9fff]/u.test(last||"") ?
            [last,first,middle].filter(Boolean).join("") :
            [prefix,first,middle,last,suffix].filter(Boolean).join(" ")).trim();
        }
        name=name||phones[0]||emails[0]||"";
        flags.add("generated");
      }
      if (!name) fail("noName");
      row.name=name;
      if (!family) { family=[name]; flags.add("generated"); }
      while (family.length<5) family.push("");
      const lines=["BEGIN:VCARD","VERSION:3.0","FN:"+escape(name),"N:"+family.map(escape).join(";"),...items,"END:VCARD"];
      const output=lines.map(fold).join("\r\n")+"\r\n";
      row.bytes=size(output);
      if (options.target==="icloud" && row.bytes>256*1024) fail("cardLimit");
      row.vcf=output;
    } catch (err) {
      row.failure=err.message;
    }
    row.flags=[...flags];row.skipped=[...skipped];
    return row;
  }

  function analyze(input, {target="icloud",photos=true}={}) {
    if (!["icloud","android"].includes(target)) fail("target");
    const bytes=typeof input==="string"?encoder.encode(input):new Uint8Array(input);
    const rows=records(bytes).map((r,i)=>convertCard(r,i+1,{target,photos}));
    const seen=new Map();
    for (const row of rows) {
      if (row.failure) continue;
      const keys=new Set([
        ...row.phones.map(s=>s.replace(/[()\s.-]/g,"")).filter(s=>/^\+?\d{6,}$/.test(s)).map(s=>"p:"+s),
        ...row.emails.map(s=>s.toLowerCase().trim()).filter(s=>s.includes("@")).map(s=>"e:"+s)
      ]);
      for (const k of keys) {
        const other=seen.get(k);
        if (!other) { seen.set(k,row); continue; }
        if (!row.matches.includes(other.number)) row.matches.push(other.number);
        // Avoid a quadratic report when thousands of cards share a switchboard.
        if (other.matches.length<6 && !other.matches.includes(row.number)) other.matches.push(row.number);
      }
    }
    return rows;
  }
  function report(rows) {
    return rows.map(r=>({number:r.number,version:r.version,bytes:r.bytes,flags:r.flags,
      matches:r.matches,skipped:r.skipped,failure:r.failure||null}));
  }
  return {analyze,report,LIMIT};
});
