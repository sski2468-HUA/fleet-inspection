/* ════════ PIQ（2026-12-18，主系統第一階段）════════
   接在 hvpq.html 裡（用它的 S、GROUPS、api、getKey、setKey、Auth、busy、toast、modal、esc、PhotoCloud、HVPQ.parsePIQ）
   ・📂 各輪 PIQ 檔案：海技上傳 OCIMF 網站下載的 PIQ PDF → 解析 → app_db piq_doc_<船>（保留上一版）＋ piq_index
   ・🧾 PIQ 檢查：期限（以預計受檢日算）、申報了要有報告、公司規定類跟姊妹船不同、這一版改了、以前被開過、PIQ×HVPQ 對照（初稿）
   ・📊 船隊 PIQ 總覽：各船一列
   申報佐證確認存在 app_db piq_ev_<船> {題號:{ok,by,at,sig}}，答案變了（sig 不同）要重新確認 */
(function(){
const $=s=>document.querySelector(s);
const e=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const MO={January:0,February:1,March:2,April:3,May:4,June:5,July:6,August:7,September:8,October:9,November:10,December:11,Jan:0,Feb:1,Mar:2,Apr:3,Jun:5,Jul:6,Aug:7,Sep:8,Sept:8,Oct:9,Nov:10,Dec:11};
const DRE=/(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec) (\d{4})/;
const pd=s=>{const m=DRE.exec(String(s||""));return m?new Date(+m[3],MO[m[2]],+m[1]):null;};
const fd=d=>d?`${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")}`:"";
const addM=(d,n)=>{const x=new Date(d);x.setMonth(x.getMonth()+n);return x;};
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d;};
const NZ=v=>String(v||"").toLowerCase().replace(/[^a-z0-9.%]/g,"");

/* 中文題目（簡稱） */
const ZH={"1.1.1":"船舶種類","2.1.1":"船級檢驗員最近一次上船","2.2.1001":"機務督導 18 個月內完整檢查","2.2.1002":"海務督導 18 個月內完整檢查",
"2.3.3001":"貨艙檢查頻率／最舊報告","2.3.3002":"壓載艙檢查頻率／最舊報告","2.3.3003":"空艙檢查頻率／最舊報告","2.3.5001":"船況評估計畫（CAP）","2.3.5002":"CAP 含疲勞評估","2.3.5003":"CAP 檢驗日期","2.3.5004":"CAP 發證船級",
"2.5.1001":"12 個月內結構變更","2.5.1002":"12 個月內加裝新設備","2.5.1003":"12 個月內設備非同型替換","2.5.1004":"12 個月內設備停用","2.6.2":"VOC 管理計畫","2.7.1001":"船上 SMS 語言","2.7.1002":"船上共同工作語言","2.8.2":"最近三次 PSC",
"3.1.3001":"最低安全配員","3.1.3002":"公司標準配員","3.1.3003":"STS 作業額外配員","3.1.3004":"港內／短航程額外配員","3.1.3005":"保全措施額外配員","3.1.3006":"其他作業額外配員","3.1.3007":"同部門高級船員交接最短間隔",
"3.2.1":"岸上人員 12 個月內靜態航行評估","3.2.2":"岸上人員 24 個月內動態航行評估","3.2.3":"第三方 12 個月內動態航行評估","3.2.4":"12 個月內無預警遠端航行評估","3.2.5":"12 個月內貨油作業全面稽核（TMSA 6.4.2）","3.2.6":"12 個月內機艙全面稽核（TMSA 4.4.5）","3.2.7":"12 個月內繫泊／錨泊全面稽核（TMSA 6A.4.3）","3.2.8":"行為能力評估（BCA）計畫",
"3.3.1":"BTM／BRM 模擬機訓練（5 年內）","3.3.3":"貨油模擬機訓練（5 年內）","3.3.4":"機艙模擬機訓練（5 年內）","3.4.2001":"最近一次藥檢","3.4.2002":"最近一次無預警酒測","3.4.2003":"船上血液酒精濃度上限","3.4.2004":"12 個月內藥酒測陽性","3.5.1":"ECDIS 型式訓練方式",
"4.1.1":"主要航行方式","4.1.11":"VDR 資料保存時間","4.2.2":"最小動態富餘水深（UKC）","5.2.4":"機艙固定滅火系統","5.2.5":"貨油泵間固定滅火系統","5.2.13":"機艙局部固定滅火系統","5.6.4":"LNG 燃料","5.7.2":"12 個月內虛驚報告數",
"5.8.3":"是否有貨油泵間","5.8.7001":"是否有壓載泵間","5.8.7002":"是否有燃油駁運泵間","5.10.4":"人員吊籃（PTB）","6.3.1":"壓艙水處理系統（BWMS）","7.2.1001":"航行高保全風險區","7.2.1002":"船舶強化計畫物料","8.3.10":"油氣回收系統（VEC／VRS）","8.3.13":"貨艙次要透氣裝置","8.3.15":"深井式貨油泵",
"8.99.8":"貨油軟管","8.99.300":"貨艙裝載限制","8.99.300~2":"完整穩度疑慮","10.2.1":"緊急電源","10.2.3":"廢氣洗滌系統（EGCS）","10.3.6":"SOLAS 水密門","10.4.2":"滑油化驗計畫","10.5.2":"燃油化驗計畫","10.7.4":"液壓動力單元在主機艙","10.7.300":"主機曲軸箱防爆","10.7.300~2":"副機曲軸箱防爆",
"12.1.1":"極地航行證書","12.1.2":"冰級註記","12.1.3":"冬季化註記","12.1.4":"常航行零下溫度區","12.6.100":"冰區航行訓練（船長、大副）","12.6.100~2":"冰區航行訓練（當值駕駛員）","12.6.100~3":"冰區航行訓練（當值乙級船員）"};
(function(){for(let i=1001;i<=1029;i++){const k="5.7."+i;if(!ZH[k])ZH[k]="12 個月內事故";}})();
const CHN={"1":"1 一般資料","2":"2 證書與文件","3":"3 船員管理","4":"4 航行","5":"5 安全管理","6":"6 防污染","7":"7 保全","8":"8 貨物與壓艙","10":"10 機艙","12":"12 冰區"};

/* 期限：題目寫「preceding twelve months」等 → 自動抓；另外補公司規定 */
const NUMW={six:6,twelve:12,eighteen:18,"twenty four":24,"twenty-four":24,"thirty six":36,"thirty-six":36};
const DUE_X={"3.4.2001":{m:12,why:"公司規定每年一次"},"3.4.2002":{m:12,why:"公司規定每年一次"}};
function dueRule(k,q){if(DUE_X[k])return DUE_X[k];if(/^3\.3\./.test(k)||/^5\.7\./.test(k)||/^2\.5\./.test(k)||/^3\.4\.2004/.test(k))return null;
  const m=/(?:preceding|previous|past)\s+(six|twelve|eighteen|twenty[ -]four|thirty[ -]six|\d+)\s+months/i.exec(q||"");if(!m)return null;const w=String(m[1]).toLowerCase();const n=NUMW[w]||+w;return n?{m:n,why:`題目：${n} 個月內`}:null;}

/* 申報了要有報告（2024～2026 SIRE PIQ 缺失 7 件有 5 件是「申報了拿不出報告／報告不合格」） */
const EV={"3.2.1":{doc:"靜態航行評估報告",need:["評估人是公司岸上代表（不是船長或船上人員）","報告寫明評估員的資格與經驗","報告日期跟 PIQ 填的一樣"]},
"3.2.2":{doc:"動態航行評估報告（岸上人員）",need:["評估人是公司岸上代表","報告日期跟 PIQ 填的一樣"]},
"3.2.3":{doc:"動態航行評估報告（第三方）",need:["第三方公司報告正本在船上","報告日期跟 PIQ 填的一樣"]},
"3.2.4":{doc:"無預警遠端航行評估報告",need:["含 VDR／ECDIS 資料審查","報告日期跟 PIQ 填的一樣"]},
"3.2.5":{doc:"貨油作業全面稽核報告（TMSA 6.4.2）",need:["稽核人是岸上人員","報告日期、觀察的作業跟 PIQ 填的一樣"]},
"3.2.6":{doc:"機艙全面稽核報告（TMSA 4.4.5）",need:["稽核人是岸上人員","報告日期、觀察的作業跟 PIQ 填的一樣"]},
"3.2.7":{doc:"繫泊／錨泊全面稽核報告（TMSA 6A.4.3）",need:["稽核人是岸上人員","報告日期、觀察的作業跟 PIQ 填的一樣"]},
"3.2.8":{doc:"BCA 評估紀錄＋船上評估員訓練證明",need:["船上評估員受過公司規定的評估員訓練","評估範圍跟 PIQ 填的一樣（只填有做的領域）"]}};

/* 公司規定類：同型船應一致 */
const POL=new Set(["2.3.3001","2.3.3002","2.3.3003","2.7.1001","2.7.1002","3.1.3002","3.1.3003","3.1.3004","3.1.3005","3.1.3006","3.1.3007","3.3.1","3.3.3","3.3.4","3.4.2003","3.5.1","4.1.1","4.1.11","4.2.2","5.2.4","5.2.5","5.2.13","5.8.3","5.8.7001","5.8.7002","5.10.4","6.3.1","8.3.10","8.3.13","8.3.15","8.99.8","10.2.1","10.2.3","10.3.6","10.4.2","10.5.2","10.7.300","10.7.300~2","12.1.1","12.1.2","12.1.3"]);

/* PIQ × HVPQ 同類題（初稿，待海技確認） */
const HV={"1.1.1":["1.1.8","船型"],"2.1.1":["1.5.11","最近一次年度檢驗"],"10.2.1":["11.3.3","緊急電源"],"8.3.10":["9.9.10","VEC"],"6.3.1":["8.2.3","BWTS"],"12.1.2":["1.5.2","冰級"]};

const P={docs:{},index:{ships:{}},ev:{},cited:{},citedHits:{},loaded:false,s:"",f:"all",q:"",open:null,
  async load(force){if(this.loaded&&!force)return;busy(true,"讀取 PIQ 資料中…");const ok=x=>x.catch(err=>{console.warn("piq",err);return null;});
    const [docs,ix,evs,defs]=await Promise.all([ok(api("app_db?select=k,payload&k=like.piq_doc_*&limit=100")),ok(getKey("piq_index")),ok(api("app_db?select=k,payload&k=like.piq_ev_*&limit=100")),
      ok(api("sync_defs?select=payload->>ship,payload->>date,payload->>itype,payload->>detail,payload->>actual&or=(payload->>detail.ilike.*PIQ*,payload->>actual.ilike.*PIQ*)&limit=1000"))]);
    this.docs={};(docs||[]).forEach(r=>{const c=r.k.replace("piq_doc_","");if(r.payload&&Array.isArray(r.payload.blocks))this.docs[c]=r.payload;});
    this.index=ix&&ix.ships?ix:{ships:{}};this.ev={};(evs||[]).forEach(r=>{this.ev[r.k.replace("piq_ev_","")]=r.payload||{};});
    this.cited={};this.citedHits={};(defs||[]).forEach(d=>{const t=(d.detail||"")+" "+(d.actual||"");if(!/PIQ/i.test(t))return;
      /* 只抓 PIQ 字樣附近的題號（同一筆也可能提到 HVPQ 題號） */
      const segs=t.split(/(?=HVPQ|PIQ)/i).filter(x=>/^PIQ/i.test(x));const nums=new Set();segs.forEach(sg=>(sg.slice(0,400).match(/\b\d{1,2}\.\d{1,2}\.\d{1,4}\b/g)||[]).forEach(n=>nums.add(n)));
      nums.forEach(n=>{(this.citedHits[n]=this.citedHits[n]||[]).push({ship:d.ship,date:d.date,itype:d.itype,txt:(d.detail||"").slice(0,300)});this.cited[n]=(this.cited[n]||0)+1;});});
    this.loaded=true;busy(false);},
  tankers(){return S.ships.filter(p=>p.vtype==="tanker").map(p=>p.code);},
  codeByName(n){n=NZ(n);const p=S.ships.find(x=>NZ(x.name)===n);return p?p.code:"";},
  /* 一題的答案：rowText 陣列 → 比較用字串 */
  sig(b){return (b[3]||[]).join(" ## ");},
  vals(b){return (b[3]||[]).filter(l=>!/^（列）/.test(l)).map(l=>{const i=l.indexOf(" | ");return i<0?"":l.slice(i+3);}).filter(Boolean);},
  first(b){const v=this.vals(b);return v[0]||"";},
  map(c){const d=this.docs[c];if(!d)return {};if(d._m)return d._m;const m={};d.blocks.forEach(b=>m[b[0]]=b);Object.defineProperty(d,"_m",{value:m,enumerable:false});return m;},
  sisOf(c){const g=groupOf(c);return g?g.ships.filter(x=>x!==c&&this.docs[x]):[];},
  insp(c){try{const v=localStorage.getItem("piq_insp_"+c);if(v){const d=new Date(v);if(!isNaN(d))return d;}}catch(err){}return today();},
  /* 期限用的日期：表格「Last」那一列，否則第一個日期 */
  dueDate(b){const L=b[3]||[];const last=L.find(l=>/^Last\b/.test(l)&&DRE.test(l))||L.find(l=>/Date from - Last|oldest/i.test(l)&&DRE.test(l))||L.find(l=>DRE.test(l));return last?pd(last):null;},
  freqM(b){const l=(b[3]||[]).find(x=>/frequency/i.test(x));const m=l&&/(\d+)\s*months/i.exec(l);return m?+m[1]:0;},
  rows(c){const d=this.docs[c];if(!d)return [];const sis=this.sisOf(c),ins=this.insp(c),evs=this.ev[c]||{},prev=(d.prev&&d.prev.vals)||null;
    return d.blocks.map(b=>{const k=b[0],q=b[2]||"",r={k,b,q,zh:ZH[k]||"",ch:String(k).split(".")[0],tags:[]};
      /* 期限 */
      let rule=dueRule(k,q),fm=this.freqM(b);if(/^2\.3\.300/.test(k)&&fm)rule={m:fm,why:`規定頻率 ${fm} 個月（以最舊報告算）`};
      const yn=this.first(b);
      if(rule&&!/^No\b/.test(yn)){const d0=this.dueDate(b);if(d0){const due=addM(d0,rule.m);r.due={d0,due,m:rule.m,why:rule.why};
        if(due<ins)r.tags.push(["due",`已過期：${fd(d0)} 起 ${rule.m} 個月，${fd(due)} 到期（${rule.why}）`]);
        else if(due<addM(ins,2))r.tags.push(["soon",`快到期：${fd(due)} 到期，受檢後 2 個月內，請提早安排`]);}}
      /* 申報了要有報告 */
      if(EV[k]&&/^Yes\b/.test(yn)){const x=evs[k];r.ev={need:EV[k],st:x&&x.ok?(x.sig===this.sig(b)?"ok":"re"):"no",x};if(r.ev.st!=="ok")r.tags.push(["ev",r.ev.st==="re"?"答案變了，報告要重新確認":`要有報告：${EV[k].doc}`]);}
      /* 公司規定類跟姊妹船不同 */
      r.sv=sis.map(x=>{const bb=this.map(x)[k];return {s:x,b:bb||null};});
      if(POL.has(k)&&sis.length){const mine=NZ(this.vals(b).filter(v=>!DRE.test(v)).join("|"));const oth=r.sv.filter(y=>y.b).map(y=>NZ(this.vals(y.b).filter(v=>!DRE.test(v)).join("|")));
        if(oth.length&&!oth.includes(mine)){r.tags.push(["sis","公司規定類，跟同型船都不一樣"]);r.sisDiff=true;}}
      /* 這一版改了 */
      if(prev&&prev[k]!=null&&prev[k]!==this.sig(b)){r.chg=prev[k];r.tags.push(["chg","這一版改了"]);}
      else if(prev&&prev[k]==null){r.chg="（上一版沒有這題）";r.tags.push(["chg","這一版新增"]);}
      /* 以前被開過 */
      const base=String(k).split("~")[0];const H=this.citedHits[base]||[];if(H.length){r.ck=H;r.tags.push(["ck",`以前被開過 ${H.length} 次`]);}
      /* HVPQ 對照 */
      if(HV[base]){const hd=S.docs[c],hv=hd&&hd.map?hd.map[HV[base][0]]:null;r.hv={k:HV[base][0],t:HV[base][1],a:hv?(hv.n?hv.n+" 列":hv.a||"（空白）"):"（沒有 HVPQ）"};}
      r.need=r.tags.some(t=>t[0]!=="ck"&&t[0]!=="chg")||!!r.chg||!!r.ck;
      return r;});},
  F:{all:{t:"全部要看",d:"期限、報告、姊妹船、改了、被開過",c:"#1a4c75",f:r=>r.need},
     due:{t:"期限到／快到",d:"以預計受檢日算",c:"#c0392b",f:r=>r.tags.some(t=>t[0]==="due"||t[0]==="soon")},
     ev:{t:"申報了要有報告",d:"報告正本在船上、內容對得起來",c:"#d97a2b",f:r=>r.ev&&r.ev.st!=="ok"},
     sis:{t:"跟同型船不同",d:"公司規定類題目應一致",c:"#c9a000",f:r=>!!r.sisDiff},
     chg:{t:"這一版改了",d:"跟上一版 PDF 比",c:"#2f6690",f:r=>!!r.chg},
     ck:{t:"以前被開過",d:"船隊 SIRE／內稽被開過",c:"#5b3a8c",f:r=>!!r.ck},
     hv:{t:"PIQ×HVPQ 對照",d:"同類題要對得起來（初稿）",c:"#0f7a8a",f:r=>!!r.hv},
     every:{t:"全部題目",d:"",c:"#7a8794",f:()=>true}},
  ansHtml(L){L=L||[];if(!L.length)return '<span class="pq-bl">（空白）</span>';let h="",tb=null;const flush=()=>{if(tb){h+=`<table class="pq-mt"><thead><tr>${tb.h.map(x=>`<th>${e(x)}</th>`).join("")}</tr></thead><tbody>${tb.r.map(r=>`<tr>${r.map(x=>`<td>${e(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;tb=null;}};
    L.forEach(l=>{const p=l.split(" | ");if(p[0]==="（列）"){flush();tb={h:[""].concat(p.slice(1)),r:[]};return;}if(tb&&p.length>1){tb.r.push(p);return;}if(tb&&p.length===1){tb.r.push([p[0]]);return;}
      h+=p.length>1?`<div class="pq-f"><span>${e(p[0])}</span><b>${e(p.slice(1).join(" | "))}</b></div>`:`<div class="pq-f"><span>${e(p[0])}</span></div>`;});flush();return h;},
  short(b){if(!b)return '<span class="pq-bl">（沒有 PIQ）</span>';const v=this.vals(b);return v.length?e(v.slice(0,3).join("・").slice(0,120)):'<span class="pq-bl">（空白）</span>';},
  shipBtns(){const c=this.s;return GROUPS.filter(g=>g.ships.some(x=>this.tankers().includes(x))).map(g=>`<div class="o1-g"><span>${e(g.label)}</span>${g.ships.filter(x=>this.tankers().includes(x)).map(x=>{const n=this.docs[x]?this.rows(x).filter(r=>r.tags.some(t=>t[0]==="due"||(t[0]==="ev"))).length:0;return `<button type="button" class="${x===c?"on":""}" ${this.docs[x]?"":"style='opacity:.45' title='還沒有上傳 PIQ'"} onclick="Piq.pick('${x}')">${x}${n?`<i class="r" title="期限已過／要有報告">${n}</i>`:""}</button>`;}).join("")}</div>`).join("");},
  pick(c){this.s=c;this.open=null;try{localStorage.setItem("piq_ship",c);}catch(err){}this.paint();},
  /* ── 🧾 PIQ 檢查 ── */
  paint(){const B=$("#piqBody");if(!B)return;
    if(!this.s){let pv="";try{pv=localStorage.getItem("piq_ship")||"";}catch(err){}this.s=(this.docs[pv]&&pv)||(myShips().find(x=>this.docs[x]))||Object.keys(this.docs)[0]||this.tankers()[0]||"";}
    const c=this.s,d=this.docs[c],adm=Auth.isAdmin();
    if(!d){B.innerHTML=`<div class="o1-ships">${this.shipBtns()}</div><div class="empty">${e(c)} 還沒有上傳 PIQ。${adm?`請到「📂 各輪 PIQ 檔案」上傳 OCIMF 網站下載的 PIQ PDF。`:""}</div>`;return;}
    const L=this.rows(c),F=this.F[this.f]||this.F.all,q=this.q.toLowerCase();
    const show=L.filter(r=>F.f(r)&&(!q||(r.k+" "+r.q+" "+r.zh+" "+(r.b[3]||[]).join(" ")).toLowerCase().includes(q)));
    const sis=this.sisOf(c),ins=this.insp(c),ix=(this.index.ships||{})[c]||{};
    let h="",last="";show.forEach(r=>{if(r.ch!==last){last=r.ch;h+=`<tr class="pq-chap"><td colspan="${4+(sis.length?1:0)}">${e(CHN[r.ch]||r.ch)}</td></tr>`;}
      const op=this.open===r.k;
      h+=`<tr class="pq-row ${op?"open":""}" onclick="Piq.toggle('${e(r.k)}')"><td class="qn" data-l="題號">${e(r.k)}</td>
        <td class="pq-q" data-l="題目"><b>${e(r.zh||"")}</b><div class="en">${e(r.q)}</div></td>
        <td class="pq-a" data-l="本船 ${e(c)}">${this.ansHtml(r.b[3])}${r.chg?`<div class="pq-old">上一版：${e(String(r.chg).replace(/ ## /g,"；").slice(0,200))}</div>`:""}</td>
        ${sis.length?`<td class="pq-s" data-l="同型船">${r.sv.map(y=>`<div><b>${e(y.s)}</b> ${this.short(y.b)}</div>`).join("")}</td>`:""}
        <td class="pq-t" data-l="提醒">${r.tags.map(t=>`<span class="pq-tg ${t[0]}">${e(t[1])}</span>`).join("")}${r.hv?`<span class="pq-tg hv">HVPQ ${e(r.hv.k)} ${e(r.hv.t)}：${e(String(r.hv.a).slice(0,60))}</span>`:""}</td></tr>`;
      if(op)h+=`<tr class="pq-det"><td colspan="${4+(sis.length?1:0)}">${this.det(r)}</td></tr>`;});
    B.innerHTML=`<div class="o1-ships">${this.shipBtns()}</div>
      <div class="pq-head"><div><b>${e(c)}</b> ${e((S.byCode[c]||{}).zh||"")}　PIQ 日期 <b>${e(fd(pd(d.date))||d.date)}</b>${d.prev?`　<span class="hint">上一版 ${e(fd(pd(d.prev.date))||d.prev.date)}</span>`:""}${ix.file&&ix.file.url?`　<a href="${e(ix.file.url)}" target="_blank" rel="noopener">📄 PDF</a>`:""}</div>
        <label class="pq-ins">預計受檢日 <input type="date" value="${fd(ins).replace(/\//g,"-")}" onchange="Piq.setInsp(this.value)"></label></div>
      <div class="o1-sum pq-sum">${Object.entries(this.F).map(([k,x])=>`<button type="button" style="--c:${x.c}" class="${this.f===k?"on":""}" onclick="Piq.f='${k}';Piq.open=null;Piq.paint()"><b>${L.filter(x.f).length}</b><span class="ft">${x.t}</span><span class="fd">${x.d}</span></button>`).join("")}</div>
      <div class="pq-ctl"><input type="search" id="pq-src" placeholder="搜尋題號／題目／答案" value="${e(this.q)}" oninput="Piq.q=this.value;clearTimeout(Piq._qt);Piq._qt=setTimeout(()=>{Piq._focus=true;Piq.paint();},250)"><span class="hint">點一題看明細${sis.length?`；同型船：${sis.join("、")}`:"；同型船還沒有上傳 PIQ"}</span></div>
      <div class="pq-tw"><table class="pq-tbl"><thead><tr><th>題號</th><th>題目</th><th>本船 ${e(c)}</th>${sis.length?"<th>同型船</th>":""}<th>提醒</th></tr></thead><tbody>${h||`<tr><td colspan="5" class="empty">沒有符合的題目 ✓</td></tr>`}</tbody></table></div>`;
    if(this._focus){this._focus=false;const s=$("#pq-src");if(s){s.focus();s.setSelectionRange(s.value.length,s.value.length);}}},
  toggle(k){this.open=this.open===k?null:k;this.paint();},
  det(r){const c=this.s;let h=`<div class="pq-dg">`;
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
    B.innerHTML=`<div class="hint" style="margin-bottom:8px">期限以各船「預計受檢日」算（沒設定＝今天）。點一列開該船 PIQ 檢查。</div><div class="pq-tw"><table class="pq-tbl pq-sumt"><thead><tr><th>船</th><th>同型船組</th><th>PIQ 日期</th><th>已過期</th><th>快到期</th><th>要有報告</th><th>跟同型船不同</th><th>這一版改了</th><th>以前被開過</th></tr></thead><tbody>${order.map(c=>{const d=this.docs[c],g=groupOf(c);
      if(!d)return `<tr><td data-l="船"><b>${c}</b></td><td data-l="同型船組">${g?e(g.label):"—"}</td><td data-l="PIQ 日期" colspan="7"><span class="hint">還沒有上傳</span></td></tr>`;
      const L=this.rows(c),n=t=>L.filter(r=>r.tags.some(x=>x[0]===t)).length,cell=(v,cls,l)=>`<td data-l="${l}">${v?`<b class="pq-n ${cls}">${v}</b>`:'<span class="hint">0</span>'}</td>`;
      return `<tr class="pq-link" onclick="Piq.pick('${c}');go('piq')"><td data-l="船"><b>${c}</b> ${e((S.byCode[c]||{}).zh||"")}</td><td data-l="同型船組">${g?e(g.label):"—"}</td><td data-l="PIQ 日期">${e(fd(pd(d.date))||d.date)}</td>${cell(n("due"),"r","已過期")}${cell(n("soon"),"o","快到期")}${cell(L.filter(r=>r.ev&&r.ev.st!=="ok").length,"o","要有報告")}${cell(L.filter(r=>r.sisDiff).length,"y","跟同型船不同")}${cell(L.filter(r=>r.chg).length,"b","這一版改了")}${cell(L.filter(r=>r.ck).length,"p","以前被開過")}</tr>`;}).join("")}</tbody></table></div>`;},
  /* ── 📂 各輪 PIQ 檔案（上傳） ── */
  paintFiles(){const B=$("#piqFilesBody");if(!B)return;const adm=Auth.isAdmin(),T=this.tankers().slice().sort((a,b)=>GROUPS.findIndex(g=>g.ships.includes(a))-GROUPS.findIndex(g=>g.ships.includes(b))||a.localeCompare(b));
    B.innerHTML=`${adm?`<div class="pq-up"><label class="btn o">📤 上傳 PIQ PDF<input type="file" accept=".pdf" multiple hidden onchange="Piq.pickFiles(this.files);this.value=''"></label><span class="hint">OCIMF 網站下載的 PIQ PDF，可一次選多份；系統依船名自動對船，同一艘新的一版會保留上一版比對。</span></div>`:`<div class="hint" style="margin-bottom:8px">上傳 PIQ 限海技管理員。</div>`}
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
  async save(list){if(!list.length){toast("沒有可以上傳的檔案");return;}let ok=0;
    for(let i=0;i<list.length;i++){const o=list[i];busy(true,`上傳中…（${i+1}/${list.length}）${o.code}`);
      try{const file=await PhotoCloud.uploadPdf(o.f,20*1048576);
        const old=await getKey("piq_doc_"+o.code);let prev=null;
        if(old&&Array.isArray(old.blocks)&&old.date!==o.date){const vals={};old.blocks.forEach(b=>vals[b[0]]=(b[3]||[]).join(" ## "));prev={date:old.date,vals};}
        if(old&&old.date===o.date&&old.prev)prev=old.prev; /* 同一版重傳：保留原本的上一版 */
        await setKey("piq_doc_"+o.code,{code:o.code,name:o.name,date:o.date,blocks:o.blocks,prev,at:Date.now(),by:Auth.name()});
        const ix=await getKey("piq_index")||{ships:{}};ix.ships=ix.ships||{};const cur=ix.ships[o.code]||{};const hist=(cur.hist||[]).slice();if(cur.date&&cur.date!==o.date)hist.unshift({date:cur.date,file:cur.file,by:cur.by,at:cur.at});
        ix.ships[o.code]=Object.assign({},cur,{date:o.date,file:{name:o.f.name,url:file.url,path:file.path},by:Auth.name(),at:Date.now(),hist:hist.slice(0,20)});await setKey("piq_index",ix);ok++;
      }catch(err){toast(`⚠ ${o.code} 沒有上傳成功：${err.message}`,true);}}
    busy(false);await this.load(true);toast(`✓ 已上傳 ${ok} 份 PIQ`);this.paintFiles();},
  async open(p){for(let i=0;i<60&&!(S.ships&&S.ships.length);i++)await new Promise(r=>setTimeout(r,250));await this.load();if(p==="piq")this.paint();else if(p==="piqsum")this.paintSum();else if(p==="piqfiles")this.paintFiles();}
};
window.Piq=P;
/* 切到 PIQ 分頁時畫面 */
const _go=window.go;window.go=function(p){const r=_go.apply(this,arguments);if(/^piq/.test(p))P.open(p);return r;};
/* 網址直接開 #piq… */
const h=(location.hash||"").slice(1);if(/^piq/.test(h))setTimeout(()=>{try{go(h);}catch(err){}},0);
})();
