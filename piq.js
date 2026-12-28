/* ════════ PIQ（2026-12-18，主系統）════════
   接在 hvpq.html 裡（用它的 S、GROUPS、api、getKey、setKey、Auth、busy、toast、modal、esc、PhotoCloud、HVPQ.parsePIQ、anonTxt）
   規則共用 piq-core.js（PiqCore，船上平台 piq-ship.js 也用同一份）
   ・📂 各輪 PIQ 檔案：海技上傳 OCIMF 網站下載的 PIQ PDF → 解析 → app_db piq_doc_<船>（保留上一版）＋ piq_index（PDF 檔，船上可下載存檔）
   ・🧾 PIQ 檢查：期限（以預計受檢日算）、申報了要有報告、公司規定類跟姊妹船不同、這一版改了、以前被開過、PIQ×HVPQ 對照（初稿）
   ・📊 船隊 PIQ 總覽：各船一列
   ・📥 船上 PIQ 修改（12/18 第二階段）：船上 PIQ 工具送出的修改（app_db piq_sub_<船> {list:[...]}）
       new 船上送出 → ok 海技確認（照 OCIMF 修改清單到網站改）→ done OCIMF 網站已改 → vf 上傳新 PDF 自動核對完成；ret 退回船上
   ・piq_cited：被開過的 PIQ 題號＋缺失內容（船名遮掉、不存日期），船上「📚 船隊被開過」用；管理員打開時有變才寫
   申報佐證確認存在 app_db piq_ev_<船> {題號:{ok,by,at,sig}}，答案變了（sig 不同）要重新確認 */
(function(){
const C=window.PiqCore;
const $=s=>document.querySelector(s);
const e=C.esc,{pd,fd,today,NZ,ZH,CHN}=C;
const ST={new:["船上送出，等海技確認","o"],ok:["海技已確認，請到 OCIMF 網站改","b"],done:["OCIMF 網站已改，等上傳新 PDF 核對","b"],vf:["新 PDF 核對完成","g"],ret:["已退回船上","x"]};
const STEPS=[["new","船上送出"],["ok","海技確認"],["done","OCIMF 網站已改"],["vf","新 PDF 核對完成"]];

const P={docs:{},index:{ships:{}},ev:{},cited:{},citedHits:{},subs:{},loaded:false,s:"",f:"all",q:"",opk:null,lf:"todo",
  async load(force){if(this.loaded&&!force)return;busy(true,"讀取 PIQ 資料中…");const ok=x=>x.catch(err=>{console.warn("piq",err);return null;});
    const [docs,ix,evs,defs,subs]=await Promise.all([ok(api("app_db?select=k,payload&k=like.piq_doc_*&limit=100")),ok(getKey("piq_index")),ok(api("app_db?select=k,payload&k=like.piq_ev_*&limit=100")),
      ok(api("sync_defs?select=payload->>ship,payload->>date,payload->>itype,payload->>detail,payload->>actual&or=(payload->>detail.ilike.*PIQ*,payload->>actual.ilike.*PIQ*)&limit=1000")),ok(api("app_db?select=k,payload&k=like.piq_sub_*&limit=100")),ok(getKey("piq_pol_off")).then(v=>{this.polOff=(v&&typeof v==="object")?v:{};})]);
    this.docs={};(docs||[]).forEach(r=>{const c=r.k.replace("piq_doc_","");if(r.payload&&Array.isArray(r.payload.blocks))this.docs[c]=r.payload;});
    this.index=ix&&ix.ships?ix:{ships:{}};this.ev={};(evs||[]).forEach(r=>{this.ev[r.k.replace("piq_ev_","")]=r.payload||{};});
    this.subsOk=Array.isArray(subs);this.subs={};(subs||[]).forEach(r=>{this.subs[r.k.replace("piq_sub_","")]=(r.payload&&r.payload.list)||[];});
    this.cited={};this.citedHits={};(defs||[]).forEach(d=>{const t=(d.detail||"")+" "+(d.actual||"");if(!/PIQ/i.test(t))return;
      /* 只抓 PIQ 字樣附近的題號（同一筆也可能提到 HVPQ 題號） */
      const segs=t.split(/(?=HVPQ|PIQ)/i).filter(x=>/^PIQ/i.test(x));const nums=new Set();segs.forEach(sg=>(sg.slice(0,400).match(/\b\d{1,2}\.\d{1,2}\.\d{1,4}\b/g)||[]).forEach(n=>nums.add(n)));
      nums.forEach(n=>{(this.citedHits[n]=this.citedHits[n]||[]).push({ship:d.ship,date:d.date,itype:d.itype,txt:(d.detail||"").slice(0,300)});this.cited[n]=(this.cited[n]||0)+1;});});
    this.loaded=true;busy(false);this.badge();this.publish();},
  /* 船上「📚 船隊被開過」用：題號→缺失（船名遮掉、不存日期） */
  async publish(){if(!Auth.isAdmin())return;
    const an=t=>typeof anonTxt==="function"?anonTxt(t):t;const D=[],ix={},q={};
    Object.entries(this.citedHits).forEach(([k,L])=>{q[k]=[];L.forEach(h=>{const key=h.ship+"|"+h.date+"|"+String(h.txt||"").slice(0,160);let i=ix[key];if(i==null){i=ix[key]=D.length;const g=groupOf(h.ship);D.push({s:h.ship,g:g?g.id:"",ty:h.itype||"",x:an(h.txt||"")});}if(!q[k].includes(i))q[k].push(i);});});
    /* piq_tpl：每題欄位最多的那份的「欄位名稱」（不含他船答案：Yes／No 保留判斷題型、日期換成 01 January 2000、其他空白）→ 船上線上編輯「選 Yes 才出現的子欄位」用 */
    const T={};Object.values(this.docs).forEach(d=>(d.blocks||[]).forEach(b=>{const L=b[3]||[];if(!T[b[0]]||L.length>T[b[0]].length)T[b[0]]=L;}));
    const tv=v=>/^(yes|no)$/i.test(v.trim())?v.trim():C.DRE.test(v)?C.TPLD:"";
    Object.keys(T).forEach(k=>{T[k]=T[k].map(l=>{if(/^（列）/.test(l))return l;const p=l.split(" | ");if(p.length<2)return l;const v=p.slice(1).map(tv);return v.some(Boolean)?[p[0]].concat(v).join(" | "):p[0];});});
    try{const [c0,t0]=await Promise.all([getKey("piq_cited"),getKey("piq_tpl")]);
      if(Object.keys(this.citedHits).length&&(!c0||JSON.stringify(c0.defs)!==JSON.stringify(D)||JSON.stringify(c0.q)!==JSON.stringify(q)))await setKey("piq_cited",{defs:D,q,at:Date.now()});
      if(Object.keys(T).length&&(!t0||JSON.stringify(t0.q)!==JSON.stringify(T)))await setKey("piq_tpl",{q:T,at:Date.now()});}catch(err){console.warn("piq publish",err);}},
  tankers(){return S.ships.filter(p=>p.vtype==="tanker").map(p=>p.code);},
  codeByName(n){n=NZ(n);const p=S.ships.find(x=>NZ(x.name)===n);return p?p.code:"";},
  sig(b){return C.sig(b[3]);},
  vals(b){return C.vals(b[3]);},
  map(c){return C.mapOf(this.docs[c]);},
  sisOf(c){const g=groupOf(c);return g?g.ships.filter(x=>x!==c&&this.docs[x]):[];},
  insp(c){try{const v=localStorage.getItem("piq_insp_"+c);if(v){const d=new Date(v);if(!isNaN(d))return d;}}catch(err){}return today();},
  rows(c){const d=this.docs[c];if(!d)return [];
    return C.rows({doc:d,sis:this.sisOf(c).map(x=>({s:x,doc:this.docs[x]})),insp:this.insp(c),ev:this.ev[c]||{},hits:this.citedHits,polOff:this.polOff,
      hvA:hk=>{const hd=S.docs[c],hv=hd&&hd.map?hd.map[hk]:null;return hd&&hd.map?(hv?(hv.n?hv.n+" 列":hv.a||""):""):null;}});},
  F:{all:{t:"全部要看",d:"期限、報告、姊妹船、改了、被開過",c:"#1a4c75",f:r=>r.need},
     due:{t:"期限到／快到",d:"以預計受檢日算",c:"#c0392b",f:r=>r.tags.some(t=>t[0]==="due"||t[0]==="soon")},
     ev:{t:"申報了要有報告",d:"報告正本在船上、內容對得起來",c:"#d97a2b",f:r=>r.ev&&r.ev.st!=="ok"},
     sis:{t:"跟同型船不同",d:"公司規定類題目應一致",c:"#c9a000",f:r=>!!r.sisDiff},
     chg:{t:"這一版改了",d:"跟上一版 PDF 比",c:"#2f6690",f:r=>!!r.chg},
     ck:{t:"以前被開過",d:"船隊 SIRE／內稽被開過",c:"#5b3a8c",f:r=>!!r.ck},
     hv:{t:"PIQ×HVPQ 對照",d:"同類題要對得起來（初稿）",c:"#0f7a8a",f:r=>!!r.hv},
     every:{t:"全部題目",d:"",c:"#7a8794",f:()=>true}},
  ansHtml(L){return C.ansHtml(L);},
  short(b){return b?C.short(b[3]):'<span class="pq-bl">（沒有 PIQ）</span>';},
  shipBtns(){const c=this.s;return '<div class="o1-lg"><span class="dotr"></span> 有期限已過的題目　📤 船上送出，等海技處理</div>'+GROUPS.filter(g=>g.ships.some(x=>this.tankers().includes(x))).map(g=>`<div class="o1-g"><span>${e(g.label)}</span>${g.ships.filter(x=>this.tankers().includes(x)).map(x=>{const due=this.docs[x]?this.rows(x).some(r=>r.tags.some(t=>t[0]==="due")):false,snd=(this.subs[x]||[]).some(y=>y.st==="new"||y.st==="ok"||y.st==="done");return `<button type="button" class="${x===c?"on":""}" ${this.docs[x]?"":"style='opacity:.45' title='還沒有上傳 PIQ'"} onclick="Piq.pick('${x}')">${x}${due?'<span class="dotr" title="有期限已過的題目"></span>':""}${snd?'<span class="dsnd" title="船上送出，等海技處理">📤</span>':""}</button>`;}).join("")}</div>`).join("");},
  pick(c){this.s=c;this.opk=null;try{localStorage.setItem("piq_ship",c);}catch(err){}this.paint();},
  /* ── 🧾 PIQ 檢查 ── */
  paint(){const B=$("#piqBody");if(!B)return;
    if(!this.s){let pv="";try{pv=localStorage.getItem("piq_ship")||"";}catch(err){}this.s=(this.docs[pv]&&pv)||(myShips().find(x=>this.docs[x]))||Object.keys(this.docs)[0]||this.tankers()[0]||"";}
    const c=this.s,d=this.docs[c],adm=Auth.isAdmin();
    if(!d){B.innerHTML=`<div class="o1-ships">${this.shipBtns()}</div><div class="empty">${e(c)} 還沒有上傳 PIQ。${adm?`請到「📂 各輪 PIQ 檔案」上傳 OCIMF 網站下載的 PIQ PDF。`:""}</div>`;return;}
    const L=this.rows(c),F=this.F[this.f]||this.F.all,q=this.q.toLowerCase();
    const show=L.filter(r=>F.f(r)&&(!q||(r.k+" "+r.q+" "+r.zh+" "+(r.b[3]||[]).join(" ")).toLowerCase().includes(q)));
    const sis=this.sisOf(c),ins=this.insp(c),ix=(this.index.ships||{})[c]||{};
    const pend=(this.subs[c]||[]).filter(x=>x.st==="new"||x.st==="ok"||x.st==="done");
    /* 2026-12-21 使用者：主系統 PIQ 檢查比照船上平台，上一版｜本船這一版｜同型船各一欄（不再擠在一格） */
    const hp=!!d.prev;if(!this.col||(!hp&&this.col!=="sis"))this.col=hp?"all":"sis";const sp=hp&&this.col!=="sis",ss=sis.length&&this.col!=="ver",nc=3+(sp?1:0)+(ss?sis.length:0);
    const chs=[...new Set(L.map(r=>r.ch))].map(n=>({n,cnt:show.filter(r=>r.ch===n).length,bad:show.filter(r=>r.ch===n&&r.tags.some(t=>t[0]==="due")).length}));
    const dvs=L0=>NZ(C.vals(L0).filter(v=>!C.DRE.test(v)).join("|"));
    let h="",last="";show.forEach(r=>{if(r.ch!==last){last=r.ch;h+=`<tr class="o1-chap" id="pqch_${e(r.ch)}"><td colspan="${nc}">${e(CHN[r.ch]||r.ch)}${C.CHE&&C.CHE[r.ch]?` <small>${e(C.CHE[r.ch])}</small>`:""}</td></tr>`;}
      const op=this.opk===r.k;
      h+=`<tr class="o1-row ${op?"open":""}" data-k="${e(r.k)}"><td class="qn">${e(r.k)}</td><td class="o1-q"><div><b>${e(r.zh||"")}</b></div><div class="pq-en">${e(r.q)}</div><div class="o1-tgs">${r.tags.map(t=>`<span class="pq-tg ${t[0]}">${e(t[1])}</span>`).join("")}${r.hv?`<span class="pq-tg hv">HVPQ ${e(r.hv.k)} ${e(r.hv.t)}：${e(String(r.hv.a).slice(0,60))}</span>`:""}</div></td>
        ${sp?`<td class="o1-v pv ${r.chg?"chg":""}" data-l="上一版">${r.chg?(r.chg==="（上一版沒有這題）"?'<span class="hint">（上一版沒有這題）</span>':`<s>${C.ansC(String(r.chg).split(" ## "))}</s>`):'<span class="hint">（沒變）</span>'}</td>`:""}
        <td class="o1-v me ${r.chg?"chg":""} ${r.sisDiff?"df":""}" data-l="本船這一版">${C.ansC(r.b[3])}</td>
        ${ss?r.sv.map(y=>{const df=y.b&&dvs(y.b[3])!==dvs(r.b[3]);return `<td class="o1-v ss ${df?"df":""}" data-l="同型船 ${e(y.s)}">${y.b?C.ansC(y.b[3]):'<span class="hint">（沒有這題）</span>'}</td>`;}).join(""):""}</tr>`;
      if(op)h+=`<tr class="o1-det pq-det"><td colspan="${nc}">${this.det(r)}</td></tr>`;});
    const vb=(k,ic,t,dd,dis)=>`<button type="button" class="${this.col===k?"on":""}" ${dis?"disabled":""} onclick="Piq.col='${k}';Piq.paint()"><span class="mini">${ic}</span><b>${t}</b><small>${dd}</small></button>`;
    B.innerHTML=`<div class="o1-ships">${this.shipBtns()}</div>
      ${pend.length?`<div class="pq-pend">📥 ${e(c)} 有 <b>${pend.length}</b> 筆船上送出的 PIQ 修改還沒完成（${pend.map(x=>e(ST[x.st][0])).join("、")}）<button class="btn sm" onclick="Piq.lf='todo';go('piqlive')">去處理</button></div>`:""}
      <div class="pq-head"><div><b>${e(c)}</b> ${e((S.byCode[c]||{}).zh||"")}　PIQ 日期 <b>${e(fd(pd(d.date))||d.date)}</b>${d.prev?`　<span class="hint">上一版 ${e(fd(pd(d.prev.date))||d.prev.date)}</span>`:""}${ix.file&&ix.file.url?`　<a href="${e(ix.file.url)}" target="_blank" rel="noopener">📄 PDF</a>`:""}</div>
        <label class="pq-ins">預計受檢日 <input type="date" value="${fd(ins).replace(/\//g,"-")}" onchange="Piq.setInsp(this.value)"></label></div>
      <div class="o1-sum pq-sum">${Object.entries(this.F).map(([k,x])=>`<button type="button" style="--c:${x.c}" class="${this.f===k?"on":""}" onclick="Piq.f='${k}';Piq.opk=null;Piq.paint()"><b>${L.filter(x.f).length}</b><span class="ft">${x.t}</span><span class="fd">${x.d}</span></button>`).join("")}</div>
      <div class="pq-ctl"><input type="search" id="pq-src" placeholder="搜尋題號／題目／答案" value="${e(this.q)}" oninput="Piq.q=this.value;clearTimeout(Piq._qt);Piq._qt=setTimeout(()=>{Piq._focus=true;Piq.paint();},250)"><span class="hint">點一題看明細${sis.length?`；同型船：${sis.join("、")}`:"；同型船還沒有上傳 PIQ"}</span></div>
      <div class="o1-ctl"><span class="o1-lab">本船這一版要跟誰比？</span><span class="o1-vw">${vb("all",'<i class="g"></i><i class="o"></i><i class="b"></i><i class="b"></i>',"都比","上一版＋同型船",!hp)}${vb("ver",'<i class="g"></i><i class="o"></i>',"跟上一版比","這一版改了什麼",!hp)}${vb("sis",'<i class="o"></i><i class="b"></i><i class="b"></i>',"跟同型船比","跟姊妹船哪裡不一樣")}</span><button type="button" id="piqFullBtn" class="btn${typeof EdFull!=="undefined"&&EdFull.on&&EdFull.pg==="piq"?" o":""}" onclick="EdFull.toggle('piq')" title="PIQ 檢查放大蓋滿整個系統畫面（Esc 或再按一次回來）">${typeof EdFull!=="undefined"&&EdFull.on&&EdFull.pg==="piq"?"↩ 返回系統":"⛶ 全螢幕"}</button></div>
      <div class="o1-lay"><aside class="o1-toc pq-toc"><div class="th">章節<span>題數</span></div>${chs.map(x=>`<button type="button" onclick="Piq.goCh('${e(x.n)}')"><span>${e(CHN[x.n]||x.n)}${C.CHE&&C.CHE[x.n]?`<small style="display:block;opacity:.75">${e(C.CHE[x.n])}</small>`:""}</span>${x.bad?`<i class="b r">${x.bad}</i>`:""}${x.cnt?`<i class="b">${x.cnt}</i>`:'<i class="b g">✓</i>'}</button>`).join("")}</aside>
        <div style="min-width:0"><select class="in o1-tocsel" onchange="Piq.goCh(this.value)">${chs.map(x=>`<option value="${e(x.n)}">${e(CHN[x.n]||x.n)}（${x.cnt}）</option>`).join("")}</select>
          <div class="card" style="padding:0;overflow:hidden"><div class="o1-scr"><table class="o1-t pq-t"><thead><tr><th>題號</th><th>題目</th>${sp?`<th class="pv">本船 上一版<br><small>${e(fd(pd(d.prev.date))||d.prev.date)}</small></th>`:""}<th class="me">本船 ${e(c)} 這一版<br><small>${e(fd(pd(d.date))||d.date)} 正式版</small></th>${ss?sis.map(s=>`<th class="ss">同型船 ${e(s)}<br><small>${e(fd(pd(this.docs[s].date))||this.docs[s].date)}</small></th>`).join(""):""}</tr></thead>
          <tbody>${h||`<tr><td colspan="${nc}" class="empty">沒有符合的題目 ✓</td></tr>`}</tbody></table></div></div></div></div>`;
    B.querySelectorAll("tr.o1-row").forEach(tr=>tr.onclick=ev=>{if(ev.target.closest("a,button,input,select,textarea,label"))return;this.opk=this.opk===tr.dataset.k?null:tr.dataset.k;const sc=B.querySelector(".o1-scr"),t=sc?sc.scrollTop:0;this.paint();const s2=B.querySelector(".o1-scr");if(s2)s2.scrollTop=t;});
    if(this._focus){this._focus=false;const s=$("#pq-src");if(s){s.focus();s.setSelectionRange(s.value.length,s.value.length);}}},
  toggle(k){this.opk=this.opk===k?null:k;this.paint();},
  goCh(n){const el=document.getElementById("pqch_"+n),sc=el&&el.closest(".o1-scr");if(el&&sc){sc.scrollTop=el.offsetTop-(sc.querySelector("thead")||{offsetHeight:0}).offsetHeight;if(window.innerWidth<=700)el.scrollIntoView({block:"start"});}},
  det(r){const c=this.s;let h=`<div class="pq-dg">`;
    /* 2026-12-21 公司規定類：依各船狀況調整的題目可關掉同型船比對（全船隊適用，app_db piq_pol_off） */
    if(C.POL.has(r.k)){const off=(this.polOff||{})[r.k],can=Auth.canReview();h+=`<div class="pq-box"><h4>⚖ 公司規定類：要不要跟同型船一樣？</h4><div class="hint" style="margin-bottom:6px">${off?`已設定「依各船狀況，不比同型船」（${e(off.by||"")} ${e(fmtT(off.at))}）；船上、主系統都不再標「跟同型船都不一樣」。`:"目前會比對：本船跟同型船都不一樣時，標「公司規定類，跟同型船都不一樣」。如果這題本來就依各船狀況填，可以關掉比對。"}</div>${can?`<button class="btn sm" type="button" onclick="event.stopPropagation();Piq.polSet('${e(r.k)}',${off?"false":"true"})">${off?"↺ 恢復跟同型船比對":"這題依各船狀況，不比同型船"}</button>`:""}</div>`;}
    if(r.ev){const x=r.ev.x||{},can=Auth.canReview();h+=`<div class="pq-box ev"><h4>📎 申報了要有報告：${e(r.ev.need.doc)}</h4><ul>${r.ev.need.need.map(n=>`<li>${e(n)}</li>`).join("")}</ul>
      <div>${r.ev.st==="ok"?`<span class="pq-ok">✓ 已確認報告在船上</span> <span class="hint">${e(x.by||"")} ${e(fmtT(x.at))}</span>`:r.ev.st==="re"?`<span class="pq-no">⚠ 之前確認過，但 PIQ 答案變了，請重新確認</span>`:`<span class="pq-no">還沒確認</span>`}
      ${can?` <button class="btn sm" onclick="event.stopPropagation();Piq.evSet('${e(r.k)}',${r.ev.st==="ok"?"false":"true"})">${r.ev.st==="ok"?"取消確認":"✓ 已確認報告在船上、內容對得起來"}</button>`:""}</div></div>`;}
    if(r.due)h+=`<div class="pq-box"><h4>📅 期限</h4><div>最近一次 ${e(fd(r.due.d0))}，${r.due.m} 個月 → <b>${e(fd(r.due.due))}</b> 到期（${e(r.due.why)}）</div><div class="hint">預計受檢日 ${e(fd(this.insp(c)))}</div></div>`;
    if(r.ck)h+=`<div class="pq-box ck"><h4>⚠ 船隊以前被開過（${r.ck.length}）</h4>${r.ck.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>`<div class="pq-ck"><b>${e(x.ship)}</b> ${e(x.date)} ${e(x.itype||"")}<div>${e(x.txt)}</div></div>`).join("")}</div>`;
    if(r.hv)h+=`<div class="pq-box"><h4>🔗 PIQ × HVPQ 對照（初稿）</h4><div>HVPQ ${e(r.hv.k)} ${e(r.hv.t)}：<b>${e(r.hv.a)}</b></div><div class="hint">兩份要對得起來；對應表是初稿，待海技確認。</div></div>`;
    if(r.sv.length)h+=`<div class="pq-box"><h4>同型船完整答案</h4>${r.sv.map(y=>`<div class="pq-sv"><b>${e(y.s)}</b>${y.b?this.ansHtml(y.b[3]):'<span class="pq-bl">（沒有 PIQ）</span>'}</div>`).join("")}</div>`;
    return h+`</div>`;},
  setInsp(v){try{if(v)localStorage.setItem("piq_insp_"+this.s,v);else localStorage.removeItem("piq_insp_"+this.s);}catch(err){}this.paint();},
  async evSet(k,on){const c=this.s,b=this.map(c)[k];if(!b||!Auth.canReview())return;busy(true,"儲存中…");
    try{const cur=await getKey("piq_ev_"+c)||{};if(on)cur[k]={ok:true,by:Auth.name(),at:Date.now(),sig:this.sig(b),date:this.docs[c].date};else delete cur[k];await setKey("piq_ev_"+c,cur);this.ev[c]=cur;toast(on?"✓ 已確認":"已取消確認");}
    catch(err){toast("⚠ 沒有存成功："+err.message,true);}busy(false);this.paint();},
  /* ── 📊 船隊 PIQ 總覽 ── */
  paintSum(){const B=$("#piqSumBody");if(!B)return;const T=this.tankers();
    const order=T.slice().sort((a,b)=>GROUPS.findIndex(g=>g.ships.includes(a))-GROUPS.findIndex(g=>g.ships.includes(b))||a.localeCompare(b));
    B.innerHTML=`<div class="hint" style="margin-bottom:8px">期限以各船「預計受檢日」算（沒設定＝今天）。點一列開該船 PIQ 檢查。</div><div class="pq-tw"><table class="pq-tbl pq-sumt"><thead><tr><th>船</th><th>同型船組</th><th>PIQ 日期</th><th>已過期</th><th>快到期</th><th>要有報告</th><th>跟同型船不同</th><th>這一版改了</th><th>以前被開過</th><th>船上修改</th></tr></thead><tbody>${order.map(c=>{const d=this.docs[c],g=groupOf(c);
      if(!d)return `<tr><td data-l="船"><b>${c}</b></td><td data-l="同型船組">${g?e(g.label):"—"}</td><td data-l="PIQ 日期" colspan="8"><span class="hint">還沒有上傳</span></td></tr>`;
      const L=this.rows(c),n=t=>L.filter(r=>r.tags.some(x=>x[0]===t)).length,cell=(v,cls,l)=>`<td data-l="${l}">${v?`<b class="pq-n ${cls}">${v}</b>`:'<span class="hint">0</span>'}</td>`;
      const sb=(this.subs[c]||[]).filter(x=>x.st==="new"||x.st==="ok"||x.st==="done").length;
      return `<tr class="pq-link" onclick="Piq.pick('${c}');go('piq')"><td data-l="船"><b>${c}</b> ${e((S.byCode[c]||{}).zh||"")}</td><td data-l="同型船組">${g?e(g.label):"—"}</td><td data-l="PIQ 日期">${e(fd(pd(d.date))||d.date)}</td>${cell(n("due"),"r","已過期")}${cell(n("soon"),"o","快到期")}${cell(L.filter(r=>r.ev&&r.ev.st!=="ok").length,"o","要有報告")}${cell(L.filter(r=>r.sisDiff).length,"y","跟同型船不同")}${cell(L.filter(r=>r.chg).length,"b","這一版改了")}${cell(L.filter(r=>r.ck).length,"p","以前被開過")}${cell(sb,"o","船上修改")}</tr>`;}).join("")}</tbody></table></div>`;},
  /* ── 📂 各輪 PIQ 檔案（上傳） ── */
  paintFiles(){const B=$("#piqFilesBody");if(!B)return;const adm=Auth.isAdmin(),T=this.tankers().slice().sort((a,b)=>GROUPS.findIndex(g=>g.ships.includes(a))-GROUPS.findIndex(g=>g.ships.includes(b))||a.localeCompare(b));
    B.innerHTML=`${adm?`<div class="pq-up"><label class="btn o">📤 上傳 PIQ PDF<input type="file" accept=".pdf" multiple hidden onchange="Piq.pickFiles(this.files);this.value=''"></label><span class="hint">OCIMF 網站下載的 PIQ PDF，可一次選多份；系統依船名自動對船，同一艘新的一版會保留上一版比對。船上送出的修改會自動核對；上傳的 PDF 船上可以下載存檔。</span></div>`:`<div class="hint" style="margin-bottom:8px">上傳 PIQ 限海技管理員。</div>`}
      <div class="pq-tw"><table class="pq-tbl"><thead><tr><th>船</th><th>同型船組</th><th>PIQ 日期</th><th>上傳</th><th>上一版</th><th>檔案</th></tr></thead><tbody>${T.map(c=>{const d=this.docs[c],ix=(this.index.ships||{})[c]||{},g=groupOf(c);
      return `<tr><td data-l="船"><b>${c}</b> ${e((S.byCode[c]||{}).zh||"")}</td><td data-l="同型船組">${g?e(g.label):"—"}</td><td data-l="PIQ 日期">${d?e(fd(pd(d.date))||d.date):'<span class="hint">尚未上傳</span>'}</td><td data-l="上傳" class="hint">${ix.by?e(ix.by)+" "+e(fmtT(ix.at)):""}</td><td data-l="上一版" class="hint">${d&&d.prev?e(fd(pd(d.prev.date))||d.prev.date):""}</td><td data-l="檔案">${ix.file&&ix.file.url?`<a href="${e(ix.file.url)}" target="_blank" rel="noopener">📄 PDF</a>`:""}${(ix.hist||[]).length?` <span class="hint">（歷史 ${ix.hist.length} 份）</span>`:""}</td></tr>`;}).join("")}</tbody></table></div>`;},
  async pickFiles(files){if(!Auth.isAdmin()){toast("⚠ 上傳限海技管理員",true);return;}files=[...files].filter(f=>/\.pdf$/i.test(f.name));if(!files.length)return;
    const out=[];busy(true,"讀取 PDF 中…");
    for(let i=0;i<files.length;i++){const f=files[i];busy(true,`讀取 PDF 中…（${i+1}/${files.length}）${f.name}`);
      try{const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;const pages=[];for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p);const tc=await pg.getTextContent();pages.push(tc.items.map(t=>({str:t.str,x:t.transform[4],y:t.transform[5],h:t.height})));}
        if(HVPQ.detectType(pages[0]||[])!=="PIQ")throw new Error("這不是 PIQ（HVPQ 請到 HVPQ 的上傳）");
        const R=HVPQ.parsePIQ(pages);if(!R.blocks.length)throw new Error("讀不到題目，可能不是 PIQ 文字版 PDF");
        const code=this.codeByName(R.meta.name);
        out.push({f,code,name:R.meta.name,date:R.meta.date,blocks:R.blocks.map(b=>[b.key,b.section,b.question,b.rowText])});
      }catch(err){out.push({f,err:err.message||String(err)});}}
    busy(false);
    const okL=out.filter(o=>!o.err&&o.code);
    /* 同一艘選了好幾份：只留日期最新的 */
    const best={};okL.forEach(o=>{const b=best[o.code];if(!b||(pd(o.date)||0)>(pd(b.date)||0))best[o.code]=o;});
    modal("確認上傳的 PIQ",`<table><thead><tr><th>檔案</th><th>船</th><th>PIQ 日期</th><th>目前雲端版本</th><th>題數</th></tr></thead><tbody>${out.map(o=>o.err?`<tr><td>${e(o.f.name)}</td><td colspan="4" style="color:var(--bad)">⚠ ${e(o.err)}</td></tr>`:`<tr><td>${e(o.f.name)}</td><td>${o.code?`<b>${o.code}</b>`:`<span style="color:var(--bad)">找不到船名 ${e(o.name)}</span>`}</td><td>${e(fd(pd(o.date))||o.date)}${o.code&&best[o.code]!==o?' <span class="hint">（同船有較新的一份，這份不傳）</span>':""}</td><td>${this.docs[o.code]?e(fd(pd(this.docs[o.code].date))||this.docs[o.code].date):'<span class="hint">—</span>'}</td><td>${o.blocks.length}</td></tr>`).join("")}</tbody></table>`,
      async()=>{await this.save(Object.values(best));},"上傳");},
  async save(list){if(!list.length){toast("沒有可以上傳的檔案");return;}let ok=0;const msg=[];
    for(let i=0;i<list.length;i++){const o=list[i];busy(true,`上傳中…（${i+1}/${list.length}）${o.code}`);
      try{const file=await PhotoCloud.uploadPdf(o.f,20*1048576);
        const old=await getKey("piq_doc_"+o.code);let prev=null;
        if(old&&Array.isArray(old.blocks)&&old.date!==o.date){const vals={};old.blocks.forEach(b=>vals[b[0]]=(b[3]||[]).join(" ## "));prev={date:old.date,vals};}
        if(old&&old.date===o.date&&old.prev)prev=old.prev; /* 同一版重傳：保留原本的上一版 */
        const doc={code:o.code,name:o.name,date:o.date,blocks:o.blocks,prev,at:Date.now(),by:Auth.name()};
        await setKey("piq_doc_"+o.code,doc);
        const ix=await getKey("piq_index")||{ships:{}};ix.ships=ix.ships||{};const cur=ix.ships[o.code]||{};const hist=(cur.hist||[]).slice();if(cur.date&&cur.date!==o.date)hist.unshift({date:cur.date,file:cur.file,by:cur.by,at:cur.at});
        ix.ships[o.code]=Object.assign({},cur,{date:o.date,file:{name:o.f.name,url:file.url,path:file.path},by:Auth.name(),at:Date.now(),hist:hist.slice(0,20)});await setKey("piq_index",ix);ok++;
        /* 船上送出的修改：海技確認過的，用這份新 PDF 自動核對 */
        try{const r=await this.verify(o.code,doc);if(r)msg.push(r);}catch(err){console.warn("piq verify",err);}
      }catch(err){toast(`⚠ ${o.code} 沒有上傳成功：${err.message}`,true);}}
    busy(false);await this.load(true);toast(`✓ 已上傳 ${ok} 份 PIQ${msg.length?"；"+msg.join("；"):""}`);this.paintFiles();},
  /* 用新 PDF 核對：海技確認過（ok／done）的送出，每一格都對得上 → vf；有沒改到的記在 chk.miss */
  async verify(c,doc){let res="";if(!(this.subs[c]||[]).some(x=>x.st==="ok"||x.st==="done"))return "";await this.subRMW(c,null,L=>{L.forEach(x=>{if(x.st!=="ok"&&x.st!=="done")return;const miss=C.check(doc,x.ch);
      x.chk={date:doc.date,at:Date.now(),miss:miss.map(m=>m.k+"|"+m.key)};if(!miss.length){x.st="vf";x.vf={by:Auth.name(),at:Date.now(),date:doc.date};res+=`${c} 船上修改核對完成`;}else res+=`${c} 還有 ${miss.length} 格沒改到`;});return true;});return res;},
  /* 讀最新 → 改 → 寫回（船上同時送出也不會蓋掉） */
  async subRMW(c,id,fn){const cur=await getKey("piq_sub_"+c)||{list:[]};const L=cur.list||[];const ch=id?L.filter(x=>x.id===id):L;if(id&&!ch.length)throw new Error("找不到這筆送出");if(fn(ch,L)===false)return;cur.list=L;cur.at=Date.now();await setKey("piq_sub_"+c,cur);this.subs[c]=L;},
  /* ── 📥 船上 PIQ 修改 ── */
  all(){const A=[];Object.entries(this.subs).forEach(([c,L])=>L.forEach(x=>A.push(Object.assign({c},x))));return A.sort((a,b)=>(b.at||0)-(a.at||0));},
  LF:{todo:["待處理",x=>x.st==="new"||x.st==="ok"||x.st==="done"],new:["等海技確認",x=>x.st==="new"],ok:["要到 OCIMF 改",x=>x.st==="ok"],done:["等新 PDF 核對",x=>x.st==="done"],vf:["核對完成",x=>x.st==="vf"],ret:["已退回",x=>x.st==="ret"],all:["全部",()=>true]},
  /* 2026-12-28 數字＝工作清單卡片 ①＋②＋③（船數），並回報給主系統上方選單的紅字 */
  badge(){const G=this.wlData(),n=G.new.length+G.ok.length+G.done.length;const b=$("#nPiqLive");if(b)b.innerHTML=n?` <span class="tag o" title="① 等海技確認＋② 要到 OCIMF 改＋③ 差新 PDF，共 ${n} 艘">${n} 艘待處理</span>`:"";
    if(this.subsOk)try{const w=window.parent;if(w&&w!==window&&w.HvpqTodo)w.HvpqTodo.set({p:n});}catch(err){}
    const sw=document.querySelector('#hpSw button[data-m="p"] span');if(sw){let i=sw.querySelector("i.pqbd");if(!i){i=document.createElement("i");i.className="pqbd";sw.appendChild(i);}i.textContent=n;i.style.display=n?"":"none";i.title=n?`船上 PIQ 修改 ${n} 艘待處理`:"";}},
  paintLive(){const B=$("#piqLiveBody");if(!B)return;const A=this.all(),F=this.LF[this.lf]||this.LF.todo,L=A.filter(F[1]),can=Auth.canReview();
    B.innerHTML=`<div class="hint" style="margin-bottom:8px">船上在「🧰 HVPQ／PIQ 工具 → ✏️ PIQ 線上編輯」改好送出公司。海技確認後，照下面的 <b>OCIMF 修改清單</b>到 OCIMF 網站逐格改；改好按「✓ OCIMF 網站已改好」，再到「📂 各輪 PIQ 檔案」上傳 OCIMF 下載的新 PDF，系統自動核對，船上就能下載新的 PDF 存檔。</div>
      ${this.wlHtml(can)}<h3 style="margin:14px 0 6px;color:var(--navy)">🗂 全部送出紀錄</h3>
      <div class="pq-lf">${Object.entries(this.LF).map(([k,x])=>`<button type="button" class="${this.lf===k?"on":""}" onclick="Piq.lf='${k}';Piq.paintLive()">${x[0]} <b>${A.filter(x[1]).length}</b></button>`).join("")}</div>
      ${L.map(x=>this.subCard(x,can)).join("")||'<div class="empty">沒有符合的送出 ✓</div>'}`;},
  subCard(x,can){const c=x.c,d=this.docs[c],m=C.mapOf(d),mi=new Set((x.chk&&x.chk.miss)||[]),si=STEPS.findIndex(s=>s[0]===x.st);
    const flow=x.st==="ret"?`<span class="pq-stp x">↩ 已退回船上：${e((x.ret&&x.ret.why)||"")}</span>`:STEPS.map((s,i)=>`<span class="pq-stp ${i<si||x.st==="vf"?"d":i===si?"c":""}">${i<=si?"✓ ":""}${s[1]}</span>`).join("");
    const rows=(x.ch||[]).map(ch=>{const b=m[ch.k],cur=b?C.cellOf(b[3],ch.key):null,hit=x.chk?!mi.has(ch.k+"|"+ch.key):null;
      return `<tr><td class="qn" data-l="題號">${e(ch.k)}</td><td data-l="題目"><b>${e(ZH[ch.k]||"")}</b><div class="en">${e(ch.lb)}</div></td><td data-l="原本">${ch.o?e(ch.o):'<span class="pq-bl">（空白）</span>'}</td>
        <td data-l="改成" class="pq-new">${ch.n?e(ch.n):'<span class="pq-bl">（清空：選 No，OCIMF 會收起）</span>'}${ch.isNew?' <span class="pq-tg chg">新增欄位</span>':""} ${ch.n?`<button class="btn sm" type="button" onclick="Piq.copy(this)" data-v="${e(ch.n)}">📋 複製</button>`:""}</td>
        <td data-l="新 PDF 核對">${hit==null?'<span class="hint">還沒上傳新 PDF</span>':hit?'<span class="pq-ok">✓ 已改到</span>':`<span class="pq-no">⚠ 還沒改到</span><div class="hint">新 PDF：${e(cur==null?"（沒有這格）":cur||"（空白）")}</div>`}</td></tr>`;}).join("");
    const ev=Object.keys(x.ev||{}).filter(k=>x.ev[k]);
    const act=!can?"":x.st==="new"?`<button class="btn o" type="button" onclick="Piq.setSt('${c}','${e(x.id)}','ok')">✓ 確認，接著到 OCIMF 網站改</button><button class="btn" type="button" onclick="Piq.ret('${c}','${e(x.id)}')">↩ 退回船上</button>`
      :x.st==="ok"?`<button class="btn o" type="button" onclick="Piq.setSt('${c}','${e(x.id)}','done')">✓ OCIMF 網站已改好</button><button class="btn" type="button" onclick="Piq.ret('${c}','${e(x.id)}')">↩ 退回船上</button>`
      :x.st==="done"?`<button class="btn" type="button" onclick="go('piqfiles')">📂 去上傳新 PDF</button>${d?`<button class="btn" type="button" onclick="Piq.recheck('${c}')">🔄 用目前雲端 PDF（${e(fd(pd(d.date))||d.date)}）重新核對</button>`:""}`:"";
    return `<div class="card pq-sub"><div class="pq-sh"><b>${e(c)}</b> ${e((S.byCode[c]||{}).zh||"")}<span class="hint">${e(x.by||"")}・${e(fmtT(x.at))}・依據 PIQ ${e(fd(pd(x.base))||x.base||"")}・改了 ${new Set((x.ch||[]).map(y=>y.k)).size} 題 ${(x.ch||[]).length} 格</span><span class="sp"></span><span class="pq-st ${ST[x.st]?ST[x.st][1]:""}">${e(ST[x.st]?ST[x.st][0]:x.st)}</span></div>
      <div class="pq-flow">${flow}</div>
      ${x.note?`<div class="pq-note">💬 船上說明：${e(x.note)}</div>`:""}
      ${ev.length?`<div class="pq-note">📎 船上勾了「報告在船上」：${ev.map(k=>`${e(k)} ${e((C.EV[k]||{}).doc||"")}`).join("、")}</div>`:""}
      ${x.chk&&x.chk.miss&&x.chk.miss.length&&x.st!=="vf"?`<div class="pq-note bad">⚠ ${e(fd(pd(x.chk.date))||x.chk.date)} 上傳的 PDF 還有 ${x.chk.miss.length} 格沒改到，請再到 OCIMF 網站確認</div>`:""}
      <div class="pq-tw"><table class="pq-tbl"><thead><tr><th>題號</th><th>題目／欄位</th><th>原本</th><th>改成（OCIMF 修改清單）</th><th>新 PDF 核對</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${act?`<div class="pq-act">${act}</div>`:""}</div>`;},
  /* ════ 2026-12-21 使用者：工作清單 — 一艘船一列、等最久的先做；同船送好幾次合併成一張 OCIMF 修改清單（同一格以最新為準），按一次一起處理 ════ */
  wlF:"all",wlOpen:"",
  wlN(c,x){const L=(this.subs[c]||[]).slice().sort((a,b)=>(a.at||0)-(b.at||0));const i=L.findIndex(y=>y.id===x.id);return "①②③④⑤⑥⑦⑧⑨⑩"[i]||("#"+(i+1));},
  wlVL(c,x){const d=new Date(x.at||0);return `${d.getMonth()+1}/${d.getDate()} ${this.wlN(c,x)}`;},
  wlWait(t){const n=Math.max(0,Math.floor((Date.now()-(t||Date.now()))/864e5));return `<span class="wl-w ${n>=3?"w3":n>=1?"w2":""}">${n?n+" 天":"今天"}</span>`;},
  wlUnion(L){const m={};L.forEach(x=>(x.ch||[]).forEach(ch=>{const k=ch.k+"|"+ch.key,p=m[k];m[k]={ch,x,prev:p?p.prev.concat([p]):[]};}));return Object.values(m).sort((a,b)=>String(a.ch.k).localeCompare(String(b.ch.k),undefined,{numeric:true}));},
  wlChips(c,L,mark){return `<span class="wl-vs">${L.map((x,i)=>`<span class="wl-v ${mark&&i===L.length-1?"last":""}" title="${e(fmtT(x.at))} ${e(x.by||"")}">${e(this.wlVL(c,x))}${mark&&i===L.length-1&&L.length>1?" 最新":""}</span>`).join('<span class="wl-ar">›</span>')}</span>`;},
  wlData(){const G={new:[],ok:[],done:[],ret:[]};Object.entries(this.subs).forEach(([c,L0])=>{const L=L0.slice().sort((a,b)=>(a.at||0)-(b.at||0));
      Object.keys(G).forEach(st=>{const X=L.filter(x=>x.st===st);if(!X.length)return;const t=Math.min(...X.map(x=>st==="new"?x.at:((x[st]&&x[st].at)||x.at)));G[st].push({c,X,t});});});
    Object.values(G).forEach(A=>A.sort((a,b)=>a.t-b.t));return G;},
  wlHtml(can){if(typeof Live!=="undefined"&&Live.wlCss)Live.wlCss();const G=this.wlData(),F=this.wlF,on=k=>F==="all"||F===k;
    const top=`<div class="wl-top" style="grid-template-columns:repeat(4,1fr)">${[["new","t1","① 等海技確認"],["ok","t1","② 要到 OCIMF 改"],["done","t2","③ 還沒完成：差新 PDF"],["ret","t3","退回船上，等重送"]].map(([k,c,t])=>`<button type="button" class="${c} ${F===k?"on":""}" onclick="Piq.wlF=Piq.wlF==='${k}'?'all':'${k}';Piq.paintLive()"><b>${G[k].length}</b>${t}</button>`).join("")}</div>`;
    const ACT={new:o=>`<button class="btn" type="button" onclick="Piq.draft('${e(o.c)}','new')" title="完整 PIQ＋改過的地方紅字，可列印／存 PDF">📄 下載修改草稿</button><button class="btn o" type="button" onclick="Piq.wlSet('${e(o.c)}','new','ok')">✓ 確認${o.X.length>1?`（${o.X.length} 次一起）`:""}，接著到 OCIMF 改</button><button class="btn" type="button" onclick="Piq.ret('${e(o.c)}','${e(o.X[o.X.length-1].id)}')">↩ 退回</button>`,
      ok:o=>`<button class="btn" type="button" onclick="Piq.draft('${e(o.c)}','ok')">📄 修改草稿</button><button class="btn" type="button" onclick="Piq.wlOpen='ok|${e(o.c)}';Piq.paintLive()">📋 OCIMF 修改清單</button><span class="wl-ar">›</span><button class="btn g" type="button" onclick="Piq.wlSet('${e(o.c)}','ok','done')">✔ OCIMF 網站已改好${o.X.length>1?`（${o.X.length} 次一起）`:""}</button>`,
      done:o=>`<button class="btn o" type="button" onclick="Piq.askPdf('${e(o.c)}')">📄 上傳新 PDF</button>${this.docs[o.c]?`<button class="btn" type="button" onclick="Piq.recheck('${e(o.c)}')">🔄 重新核對</button>`:""}`};
    const sec=(st,title,hint)=>{const A=G[st];if(!on(st))return "";return `<div class="card wl-sec"><h3>${title}（${A.length} 艘）</h3><div class="hint" style="margin-bottom:6px">${hint}</div>${A.length?`<table class="wl-t"><thead><tr><th>順序</th><th>船</th><th>這艘送了幾次</th><th>改了</th><th>等了</th><th>要做</th></tr></thead><tbody>${A.map((o,i)=>{const U=this.wlUnion(o.X),k=st+"|"+o.c,op=this.wlOpen===k,ms=o.X.filter(x=>x.chk&&x.chk.miss&&x.chk.miss.length);
        return `<tr class="wr ${op?"op":""}" onclick="if(!event.target.closest('button,a')){Piq.wlOpen=Piq.wlOpen==='${e(k)}'?'':'${e(k)}';Piq.paintLive();}"><td class="c1"><span class="wl-no ${st==="done"?"g":""}">${st==="done"?"✔":i+1}</span></td><td class="c2"><b style="font-size:15px">${e(o.c)}</b> <span class="hint">${e((S.byCode[o.c]||{}).zh||"")}</span></td>
          <td class="c3">${this.wlChips(o.c,o.X,true)}<div class="hint">${o.X.length>1?`共 ${o.X.length} 次，已合併成一張清單（同一格以最新為準）`:"第 1 次送"}</div></td>
          <td class="c4"><b>${new Set(U.map(u=>u.ch.k)).size}</b> 題 ${U.length} 格 <span class="hint">${op?"▲ 收起":"▼ 看清單"}</span></td><td class="c5">${this.wlWait(o.t)}</td>
          <td class="c6">${ms.map(x=>`<div class="wl-warn">⚠ ${e(fd(pd(x.chk.date))||x.chk.date)} 的 PDF 還有 ${x.chk.miss.length} 格沒改到</div>`).join("")}${can?`<div class="wl-st">${ACT[st](o)}</div>`:'<span class="hint">限海技處理</span>'}</td></tr>
          ${op?`<tr class="wd"><td colspan="6">${o.X.filter(x=>x.note).map(x=>`<div class="pq-note">💬 ${e(this.wlVL(o.c,x))} 船上說明：${e(x.note)}</div>`).join("")}
            <div class="pq-tw"><table class="pq-tbl"><thead><tr><th>題號</th><th>題目／欄位</th><th>原本</th><th>改成（以最新為準）</th><th>哪一次改的</th></tr></thead><tbody>${U.map(u=>{const ch=u.ch,o0=(u.prev[0]||u).ch.o;return `<tr><td class="qn" data-l="題號">${e(ch.k)}</td><td data-l="題目"><b>${e(ZH[ch.k]||"")}</b><div class="en">${e(ch.lb||"")}</div></td><td data-l="原本">${o0?e(o0):'<span class="pq-bl">（空白）</span>'}</td>
              <td data-l="改成" class="pq-new">${ch.n?e(ch.n):'<span class="pq-bl">（清空）</span>'} ${ch.n?`<button class="btn sm" type="button" onclick="Piq.copy(this)" data-v="${e(ch.n)}">📋 複製</button>`:""}</td><td data-l="哪一次">${u.prev.map(p=>`<s class="hint">${e(this.wlVL(o.c,p.x))} ${e(p.ch.n||"空白")}</s> → `).join("")}${e(this.wlVL(o.c,u.x))}${u.prev.length?" 再改":""}</td></tr>`;}).join("")}</tbody></table></div></td></tr>`:""}`;}).join("")}</tbody></table>`:'<div style="color:var(--ok)">✓ 沒有</div>'}</div>`;};
    const R=on("ret")&&G.ret.length?`<div class="card wl-sec"><h3>退回船上，等船上重送（${G.ret.length} 艘）</h3><div class="hint" style="margin-bottom:6px">不用做事，船上重送後會自動跑到 ①。</div>${G.ret.map(o=>o.X.map(x=>`<div class="wl-st" style="padding:5px 0;border-bottom:1px solid #edf1f5"><b>${e(o.c)}</b><span class="wl-v">${e(this.wlVL(o.c,x))}</span><span class="hint">${e(fmtT(x.ret&&x.ret.at))} 退回：${e((x.ret&&x.ret.why)||"")}</span></div>`).join("")).join("")}</div>`:"";
    return top+sec("new","① 等海技確認","等最久的在最上面。看過清單沒問題就按 ✓ 確認，同一艘船送好幾次會一起確認。")+sec("ok","② 要到 OCIMF 網站改","點一列打開 OCIMF 修改清單（已合併、同一格以最新為準），照清單逐格改好按 ✔。")+sec("done","③ 還沒完成：OCIMF 已改好，差新 PDF","從 OCIMF 網站下載新 PDF 按「📄 上傳新 PDF」，系統核對全部改到才算完成；沒改到的會留在這裡。")+R;},
  /* 2026-12-21 使用者：按完「OCIMF 網站已改好」馬上跳出上傳新 PDF；PDF 上傳、核對全部改到才算完成 */
  askPdf(c){if(!Auth.isAdmin())return;const L=(this.subs[c]||[]).filter(x=>x.st==="done");const n=new Set(L.reduce((a,x)=>a.concat((x.ch||[]).map(y=>y.k+"|"+y.key)),[])).size;
    modal(`📄 ${c} 還差一步：上傳新的 PIQ PDF`,`<div class="tip">請從 OCIMF 網站下載 <b>${e(c)} 新的 PIQ PDF</b> 上傳。<br><b>上傳 PDF、系統核對${n?`這 ${n} 格`:""}全部改到，才算完成</b>；在那之前 ${e(c)} 會留在「③ 還沒完成：差新 PDF」。</div>
      <label data-wpdrop style="display:block;margin-top:10px;border:2px dashed #0f7a8a;border-radius:10px;background:#eef8f9;padding:22px 12px;text-align:center;cursor:pointer;color:#0b5a66;font-weight:700">📄 點這裡選 ${e(c)} 新的 PIQ PDF<div class="hint" style="font-weight:400;margin-top:4px">或把 PDF 拖進這個框</div><input type="file" accept=".pdf" hidden></label>
      <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn" type="button" data-x>稍後再上傳（OCIMF 網站還在改）</button></div>`);
    const m=[...document.querySelectorAll(".modal")].pop(),d=m&&m.querySelector("[data-wpdrop]");if(!d)return;m.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>m.remove());
    const go2=async fs=>{m.remove();await this.pickFiles(fs);this.badge();this.paintLive();};
    d.querySelector("input").onchange=ev=>go2(ev.target.files);d.ondragover=ev=>{ev.preventDefault();d.style.background="#d9f0f2";};d.ondragleave=()=>d.style.background="#eef8f9";d.ondrop=ev=>{ev.preventDefault();go2(ev.dataTransfer.files);};},
  /* 2026-12-21 使用者：確認前可下載修改草稿＝完整 PIQ，改過的格子「原本（刪除線）→ 改成（紅字）」，背景 DRAFT 浮水印，列印／存 PDF 拿去 OCIMF 網站改
     2026-12-21 使用者：版面要跟 OCIMF 官網 PIQ Report 一樣（封面、章節深藍條、小節灰藍條、題目淺灰底、答案藍綠字），只是多 DRAFT */
  draft(c,st){const X=(this.subs[c]||[]).filter(x=>x.st===st).sort((a,b)=>(a.at||0)-(b.at||0));if(!X.length){toast("這艘船沒有要處理的送出");return;}
    const w=window.open("","_blank");if(!w){toast("⚠ 瀏覽器擋住新視窗，請允許彈出視窗後再按一次",true);return;}
    const U=this.wlUnion(X),doc=this.docs[c],sh=S.byCode[c]||{},byK={};U.forEach(u=>(byK[u.ch.k]=byK[u.ch.k]||[]).push(u));
    const o0=u=>(u.prev[0]||u).ch.o,emp=v=>v===""||v==null,CHE=C.CHE||{};
    const cell=(old,u)=>`<span class="o">${emp(old)?"（blank）":e(old)}</span> <span class="n">${emp(u.ch.n)?"（clear）":e(u.ch.n)}</span>`;
    const val=v=>emp(v)?"":`<span class="v">${e(v)}</span>`;
    const blk=(k,q,L)=>{const us=byK[k]||[],M={},used=new Set();us.forEach(u=>M[u.ch.key]=u);let h="";
      C.parse(L).forEach(it=>{if(it.t==="f"){const u=M["f:"+it.label];if(u)used.add(u);h+=`<div class="fr ${u?"ch":""}"><div class="fl">${e(it.label)}</div><div class="fv">${u?cell(it.val,u):val(it.val)}</div></div>`;return;}
        const hk="t:"+it.hdr.join("|");h+=`<table class="mt"><thead><tr><th></th>${it.hdr.map(x=>`<th>${e(x)}</th>`).join("")}</tr></thead><tbody>${it.rows.map(r=>`<tr><th>${e(r.label)}</th>${it.hdr.map((x,i)=>{const u=M[hk+"#"+r.label+"#"+(i+1)],v=r.cells[i]==null?"":r.cells[i];if(u){used.add(u);return `<td class="ch">${cell(v,u)}</td>`;}return `<td>${val(v)}</td>`;}).join("")}</tr>`).join("")}</tbody></table>`;});
      us.filter(u=>!used.has(u)).forEach(u=>{h+=u.ch.key==="f:__note"?`<div class="fr ch"><div class="fl">（船上說明／Ship's note）</div><div class="fv"><span class="n">${e(u.ch.n||"")}</span></div></div>`:`<div class="fr ch"><div class="fl">＋ ${e(u.ch.lb||u.ch.key)}</div><div class="fv">${cell(o0(u),u)}</div></div>`;});
      return `<div class="qb ${us.length?"chq":""}"><div class="qh"><span class="qn">${e(k)}.</span><span class="qt">${e(q||"")}</span>${us.length?`<span class="tag">已修改 ${us.length} 格</span>`:""}</div>${h}</div>`;};
    let main="";const inDoc=new Set();
    if(doc&&Array.isArray(doc.blocks)){let chap=null,sec=null,cbuf="",chas=false,sbuf="",shas=false;
      const endS=()=>{if(sec!==null)cbuf+=`<div class="sec ${shas?"chs":""}"><div class="sh">${e(sec)}</div>${sbuf}</div>`;sbuf="";shas=false;sec=null;};
      const endC=()=>{endS();if(chap!==null)main+=`<section class="chap ${chas?"chs":""}"><div class="chh">${e(chap)}. ${e(CHE[chap]||"")}</div>${cbuf}</section>`;cbuf="";chas=false;};
      doc.blocks.forEach(b=>{inDoc.add(b[0]);const ch=String(b[0]).split(".")[0];if(ch!==chap){endC();chap=ch;}if(b[1]!==sec){endS();sec=b[1]||"";}if(byK[b[0]]){shas=true;chas=true;}sbuf+=blk(b[0],b[2],b[3]);});endC();}
    const miss=Object.keys(byK).filter(k=>!inDoc.has(k));if(miss.length)main+=`<section class="chap chs"><div class="chh">本船目前 PIQ 沒有的題目</div><div class="sec chs">${miss.map(k=>blk(k,byK[k][0].ch.lb,[])).join("")}</div></section>`;
    const sum=`<section class="chap sumc"><div class="chh">修改清單 Change list（DRAFT）</div><div class="sumh">船上送出：${X.map(x=>e(this.wlVL(c,x))).join("、")}｜共 ${new Set(U.map(u=>u.ch.k)).size} 題 ${U.length} 格｜同一格送了好幾次以最新為準｜產出：${e(fmtT(Date.now()))} ${e(Auth.name()||"")}</div>
      <table class="sum"><thead><tr><th>#</th><th>No.</th><th>Field</th><th>Original</th><th>Change to</th><th>Sent</th></tr></thead><tbody>${U.map((u,i)=>`<tr><td>${i+1}</td><td class="k">${e(u.ch.k)}</td><td>${e(u.ch.lb||"")}${ZH[u.ch.k]?`<div class="zh">${e(ZH[u.ch.k])}</div>`:""}</td><td><span class="o">${emp(o0(u))?"（blank）":e(o0(u))}</span></td><td><span class="n">${emp(u.ch.n)?"（clear）":e(u.ch.n)}</span></td><td>${e(this.wlVL(c,u.x))}${u.prev.length?" 再改":""}</td></tr>`).join("")}</tbody></table>
      ${X.filter(x=>x.note).map(x=>`<div class="note">💬 ${e(this.wlVL(c,x))} 船上說明：${e(x.note)}</div>`).join("")}</section>`;
    const title=`${c}_PIQ修改草稿_${new Date().toISOString().slice(0,10)}`,vn=(doc&&doc.name)||sh.name||c;
    w.document.write(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap"><style>
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#8a9098;color:#333;font:12px/1.4 "Source Sans 3","Source Sans Pro",Calibri,Arial,"Microsoft JhengHei",sans-serif}
.bar{position:sticky;top:0;z-index:60;background:#003a57;color:#fff;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:9px 16px;font-family:"Microsoft JhengHei",sans-serif}.bar b{font-size:15px}
.bar button{border:0;border-radius:8px;padding:8px 14px;font-weight:700;font-size:14px;font-family:inherit;cursor:pointer;background:#d97a2b;color:#fff}.bar label{display:flex;gap:6px;align-items:center;cursor:pointer;font-size:13px}.bar .h{opacity:.8;font-size:12px}
.wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:50}.wm span{transform:rotate(-35deg);font:700 170px/1 Arial,sans-serif;letter-spacing:.06em;color:rgba(200,30,30,.11);border:9px solid rgba(200,30,30,.11);padding:0 .14em;border-radius:22px}
.doc{width:210mm;max-width:100%;margin:14px auto;background:#fff;padding:12mm 11mm;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.cover{background:#003a57;color:#fff;min-height:250mm;padding:24mm 10mm 10mm;position:relative;margin:-12mm -11mm 0}
.cover .dr{position:absolute;right:10mm;top:12mm;font:700 30px/1 Arial,sans-serif;letter-spacing:.12em;border:3px solid #fff;padding:4px 12px;border-radius:6px}
.cover h1{font-weight:400;font-size:30px;margin:80mm 0 22mm}.cover .cr{display:flex;border-bottom:1px solid rgba(255,255,255,.25);padding:7px 0;font-size:13px}.cover .cr span{width:44%;color:#b9c9d6}.cover .cr b{font-weight:600}
.cover .cn{margin-top:18mm;font-family:"Microsoft JhengHei",sans-serif;font-size:13px;line-height:1.7;color:#dce6ee}.cover .cn i{font-style:normal;color:#fff;font-weight:700}
.chap{break-before:page;margin-top:10mm}.chh{background:#003a57;color:#fff;font-size:16px;font-weight:600;padding:9px 12px}
.sh{background:#e2e8ee;color:#1d4560;font-size:13.5px;padding:7px 12px;margin-top:3px}
.qb{background:#f4f6f8;padding:9px 12px 6px;margin-top:3px;break-inside:avoid}
.qh{display:flex;gap:10px;align-items:flex-start;color:#1d4560;font-size:12.5px;padding-bottom:6px;border-bottom:1px solid #dde3e9;margin-bottom:2px}.qn{white-space:nowrap;min-width:52px}.qt{flex:1}
.fr{display:flex;gap:12px;padding:6px 0;border-bottom:1px solid #dde3e9}.fl{width:46%;font-size:11.5px;color:#333}.fv{flex:1;font-size:11.5px}.v{color:#1b8496;font-weight:600}
table.mt{width:100%;border-collapse:collapse;margin:8px 0 4px;font-size:11.5px}.mt th{text-align:left;font-weight:600;color:#333;padding:6px 6px}.mt thead th{padding-top:10px}.mt tbody th{width:17%}.mt td{padding:6px 6px;vertical-align:top}
.o{color:#8d98a3;text-decoration:line-through;font-size:11px}.n{color:#d0021b;font-weight:700}.o+.n::before{content:"→ ";color:#d0021b}
.fr.ch,td.ch{background:#ffe8e8}.qb.chq{box-shadow:inset 4px 0 0 #d0021b;background:#fff3f3}.tag{background:#d0021b;color:#fff;border-radius:9px;padding:0 8px;font-size:10.5px;white-space:nowrap;font-family:"Microsoft JhengHei",sans-serif}
.sumh{font-family:"Microsoft JhengHei",sans-serif;color:#555;font-size:11.5px;margin:8px 0}.zh{color:#777;font-size:10.5px;font-family:"Microsoft JhengHei",sans-serif}
table.sum{width:100%;border-collapse:collapse;font-size:11.5px}.sum th{background:#e2e8ee;color:#1d4560;text-align:left;padding:5px 7px}.sum td{border-bottom:1px solid #dde3e9;padding:5px 7px;vertical-align:top}.sum .k{white-space:nowrap;color:#1d4560;font-weight:600}
.note{background:#fff7e6;border:1px solid #f0d199;border-radius:6px;padding:6px 10px;margin:8px 0;font-family:"Microsoft JhengHei",sans-serif}
.foot{display:flex;justify-content:space-between;border-top:1px solid #ccd3da;margin-top:10mm;padding-top:5px;color:#666;font-size:10px}
body.only .chap:not(.chs):not(.sumc),body.only .sec:not(.chs),body.only .qb:not(.chq){display:none}body.nosum .sumc{display:none}
@media(max-width:700px){.doc{padding:6mm 4mm}.cover{margin:-6mm -4mm 0;min-height:auto;padding-bottom:20mm}.cover h1{margin:30mm 0 12mm}.fr{flex-direction:column;gap:2px}.fl{width:auto}.mt{display:block;overflow-x:auto}.wm span{font-size:90px}}
@page{size:A4;margin:12mm 11mm 14mm;@bottom-left{content:"DRAFT — 船上修改草稿，非 OCIMF 正式版";font-size:9px;color:#888}@bottom-right{content:"Page " counter(page) " of " counter(pages);font-size:9px;color:#888}}
@media print{body{background:#fff}.bar,.foot{display:none}.doc{width:auto;margin:0;padding:0;box-shadow:none}.cover{margin:0;min-height:268mm}.chap{margin-top:0}.wm span{font-size:150px}}
</style></head><body><div class="wm"><span>DRAFT</span></div>
<div class="bar"><b>📄 ${e(c)} PIQ 修改草稿</b><button type="button" onclick="window.print()">🖨 列印／存成 PDF</button><label><input type="checkbox" onchange="document.body.classList.toggle('only',this.checked)"> 只看有修改的題目</label><label><input type="checkbox" checked onchange="document.body.classList.toggle('nosum',!this.checked)"> 附修改清單</label><span class="h">存 PDF：列印視窗「目的地」選「另存為 PDF」；邊界選「預設」</span></div>
<div class="doc"><div class="cover"><div class="dr">DRAFT</div><h1>PIQ Report</h1><div class="cr"><span>Vessel Name</span><b>${e(vn)}</b></div><div class="cr"><span>Date</span><b>${doc?e(doc.date||""):"—"}</b></div><div class="cr"><span>Status</span><b>DRAFT — ship's proposed changes</b></div>
<div class="cn">船上修改草稿（不是 OCIMF 正式版）<br>船上送出：<i>${X.map(x=>e(this.wlVL(c,x))).join("、")}</i>｜改 <i>${new Set(U.map(u=>u.ch.k)).size} 題 ${U.length} 格</i><br>改過的地方：<span style="text-decoration:line-through;color:#9fb2c2">原本的內容</span> → <span style="color:#ff8a8a;font-weight:700">船上改成的內容（紅字）</span></div></div>
${sum}${main||'<section class="chap"><div class="note">還沒有本船 PIQ PDF，只能列出修改清單。</div></section>'}<div class="foot"><span>DRAFT — 船上修改草稿，非 OCIMF 正式版</span><span>${e(fmtT(Date.now()))}</span></div></div></body></html>`);
    w.document.close();},
  async polSet(k,off){if(!Auth.canReview())return;busy(true,"儲存中…");try{const cur=await getKey("piq_pol_off")||{};if(off)cur[k]={by:Auth.name(),at:Date.now()};else delete cur[k];await setKey("piq_pol_off",cur);this.polOff=cur;toast(off?`✓ ${k} 改成依各船狀況，不再比同型船`:`✓ ${k} 恢復跟同型船比對`);}catch(err){toast("⚠ 沒有存成功："+err.message,true);}busy(false);this.paint();},
  async wlSet(c,from,to){if(!Auth.canReview())return;busy(true,"儲存中…");let n=0;
    try{await this.subRMW(c,null,L=>{L.forEach(x=>{if(x.st!==from)return;x.st=to;x[to]={by:Auth.name(),at:Date.now()};n++;});if(!n)return false;});
      toast(n?(to==="ok"?`✓ ${c} 已確認 ${n} 次送出，請照 OCIMF 修改清單到網站改`:`✓ ${c} 已標記 OCIMF 網站已改好（${n} 次），請上傳新 PDF`):"這艘船已經被處理過了");if(to==="ok")this.wlOpen="ok|"+c;if(to==="done"&&n)setTimeout(()=>this.askPdf(c),250);}
    catch(err){toast("⚠ 沒有存成功："+err.message,true);}busy(false);this.badge();this.paintLive();},
  copy(b){const v=b.dataset.v;(navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(()=>toast("✓ 已複製："+v.slice(0,40))).catch(()=>{prompt("請複製：",v);});},
  async setSt(c,id,st){if(!Auth.canReview())return;busy(true,"儲存中…");
    try{await this.subRMW(c,id,L=>{const x=L[0];if(st==="ok"&&x.st!=="new")return false;if(st==="done"&&x.st!=="ok")return false;x.st=st;x[st]={by:Auth.name(),at:Date.now()};});toast(st==="ok"?"✓ 已確認，請照 OCIMF 修改清單到網站改":"✓ 已標記 OCIMF 網站已改好，請上傳新 PDF");}
    catch(err){toast("⚠ 沒有存成功："+err.message,true);}busy(false);this.badge();this.paintLive();},
  ret(c,id){modal("退回船上",`<label>退回原因（船上會看到）*</label><textarea id="pqRetWhy" rows="3" style="width:100%"></textarea>`,async()=>{const why=$("#pqRetWhy").value.trim();if(!why){toast("⚠ 請填退回原因",true);return false;}
      busy(true,"儲存中…");try{await this.subRMW(c,id,L=>{L[0].st="ret";L[0].ret={by:Auth.name(),at:Date.now(),why};});toast("已退回船上");}catch(err){toast("⚠ 沒有存成功："+err.message,true);}busy(false);this.badge();this.paintLive();},"退回");},
  async recheck(c){const d=this.docs[c];if(!d)return;busy(true,"核對中…");try{const r=await this.verify(c,d);toast(r||"沒有需要核對的送出");}catch(err){toast("⚠ "+err.message,true);}busy(false);this.badge();this.paintLive();},
  async open(p){for(let i=0;i<60&&!(S.ships&&S.ships.length);i++)await new Promise(r=>setTimeout(r,250));await this.load();if(p==="piq")this.paint();else if(p==="piqsum")this.paintSum();else if(p==="piqfiles")this.paintFiles();else if(p==="piqlive")this.paintLive();}
};
window.Piq=P;
/* 切到 PIQ 分頁時畫面 */
const _go=window.go;window.go=function(p){const r=_go.apply(this,arguments);if(/^piq/.test(p))P.open(p);return r;};
/* 網址直接開 #piq… */
const h=(location.hash||"").slice(1);if(/^piq/.test(h))setTimeout(()=>{try{go(h);}catch(err){}},0);
/* HVPQ／PIQ 切換鈕上的「船上 PIQ 修改待確認」數字：只讀送出紀錄（輕量） */
setTimeout(async()=>{if(P.loaded)return;try{const r=await api("app_db?select=k,payload&k=like.piq_sub_*&limit=100");(r||[]).forEach(x=>{P.subs[x.k.replace("piq_sub_","")]=(x.payload&&x.payload.list)||[];});P.subsOk=Array.isArray(r);P.badge();}catch(err){}},2500);
})();
