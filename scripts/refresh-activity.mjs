import { readFile, writeFile } from 'node:fs/promises';

const names = ["bukalemun","salvo","Ai-Pacino","nexus","Umay","engram","qrovia","billora"];
const owner = 'nickzsche';
const esc = s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
function render(data){
 const day=86400000,end=Date.parse(data.end+"T00:00:00Z"),start=end-83*day, totals={};
 for(const r of data.repos)for(const [d,n] of Object.entries(r.days))totals[d]=(totals[d]||0)+n;
 const dates=Array.from({length:84},(_,i)=>new Date(start+i*day).toISOString().slice(0,10));
 const snapshot = data.privateTotals;
 if (!Number.isSafeInteger(snapshot.repositories) || snapshot.repositories < 1 ||
     !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.asOf)) throw new Error('Invalid private summary');
 let privateCount = 0;
 for (const date of dates) {
   const n = snapshot.days[date] ?? 0;
   if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid daily count');
   totals[date] = (totals[date] || 0) + n;
   privateCount += n;
 }
 const total=dates.reduce((s,d)=>s+(totals[d]||0),0),active=dates.filter(d=>totals[d]).length,peak=Math.max(1,...dates.map(d=>totals[d]||0));
 const color=n=>!n?"#272019":n<=2?"#34583a":n<=5?"#568044":n<=12?"#86b94c":"#b6d976";
 const ranked=[...data.repos].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
 const max=Math.max(1,...ranked.map(r=>r.count));
 const grid=dates.map((d,i)=>`<rect x="${37+Math.floor(i/7)*29}" y="${180+i%7*24}" width="22" height="19" rx="3" fill="${color(totals[d]||0)}"><title>${d}: ${totals[d]||0} commits</title></rect>`).join("");
 const bars=ranked.map((r,i)=>`<text x="465" y="${165+i*30}" fill="#e3c9ae" font-size="13">${esc(r.name)}</text><rect x="603" y="${153+i*30}" width="271" height="13" rx="4" fill="#272019"/><rect x="603" y="${153+i*30}" width="${271*r.count/max}" height="13" rx="4" fill="${i<3?"#f0a15c":"#b87442"}"/><text x="923" y="${165+i*30}" text-anchor="end" fill="#f7e6d1" font-size="13">${r.count}</text>`).join("");
 const metrics=[[total,"COMMITS"],[data.repos.length + snapshot.repositories,"REPOSITORIES"],[active,"ACTIVE DAYS"],[Math.max(0,...Object.values(totals)),"PEAK / DAY"]].map(([v,l],i)=>`<g transform="translate(${20+232*i} 20)"><rect width="224" height="88" rx="9" fill="#251910" stroke="#5d3b29"/><text x="16" y="23" font-size="11" fill="#c1a88f" letter-spacing="1">${l}</text><text x="16" y="66" font-size="37" font-weight="bold" fill="${i===0?"#f0a15c":"#f6e4cf"}">${v}</text><path d="M192 62H208M200 54V70" stroke="#a36232" stroke-width="1.5"/></g>`).join("");
 const months=[];let last="";for(let w=0;w<12;w++){const label=new Date(start+w*7*day).toISOString().slice(0,7);if(label!==last){months.push(`<text x="${37+w*29}" y="169" fill="#c1a88f" font-size="10">${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(label.slice(5))-1]}</text>`);last=label}}
 return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="460" viewBox="0 0 960 460"><rect x="1" y="1" width="958" height="458" rx="13" fill="#15110f" stroke="#67422c"/><g font-family="monospace">${metrics}<path d="M20 124H940M434 140V407M20 419H940" stroke="#5d3b29"/><text x="35" y="148" font-size="12" fill="#f0a15c" letter-spacing="1.3">12-WEEK COMMIT HEATMAP</text>${months.join("")}${grid}<text x="37" y="367" font-size="10" fill="#c1a88f">LESS</text>${[0,1,3,8,15].map((v,i)=>`<rect x="${80+i*25}" y="355" width="18" height="14" rx="2" fill="${color(v)}"/>`).join("")}<text x="213" y="367" font-size="10" fill="#c1a88f">MORE</text><text x="37" y="396" font-size="13" fill="#f0a15c">${privateCount} COMMITS · ${snapshot.repositories} PRIVATE REPOS</text><text x="465" y="140" font-size="12" fill="#f0a15c" letter-spacing="1.3">FEATURED PUBLIC REPOS / COMMITS</text>${bars}<text x="25" y="444" font-size="11" fill="#c1a88f">${dates[0]} — ${data.end} UTC · DEFAULT BRANCHES · MERGES INCLUDED</text><text x="935" y="444" font-size="11" fill="#f0a15c" text-anchor="end">PRIVATE DATA AS OF ${snapshot.asOf}</text></g></svg>`;
}
function recentRows(data){
 return data.repos.flatMap(r=>r.recent.map(c=>({...c,repo:r.name}))).sort((a,b)=>b.date.localeCompare(a.date)||a.sha.localeCompare(b.sha)).slice(0,6);
}

function cleanText(s){
 return Array.from(String(s).replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim());
}

function shorten(s,n){
 const a=cleanText(s);return a.length>n?a.slice(0,n-1).join("")+"…":a.join("");
}

function renderCommit(c,index){
 const match=c.message.match(/^([a-z]+)(?:\([^)]*\))?!?:\s*/i);
 const kind=match?match[1].toUpperCase():"COMMIT";
 const colors={FIX:"#f0a15c",FEAT:"#d79d77",DOCS:"#cf9b83",TEST:"#e9be79",CI:"#b5bf9a",CHORE:"#c8ac91",REFACTOR:"#d98d70"};
 const color=colors[kind]||"#f0a15c";
 const message=shorten(match?c.message.slice(match[0].length):c.message,83);
 const day=c.date.slice(0,10);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="78" viewBox="0 0 960 78"><title>${esc(c.repo+" — "+shorten(c.message,180)+" — "+c.sha.slice(0,7))}</title><rect x="1" y="1" width="958" height="76" rx="10" fill="#15110f" stroke="#67422c"/><rect x="1" y="10" width="3" height="58" rx="1.5" fill="${color}"/><g font-family="monospace"><rect x="17" y="16" width="42" height="46" rx="7" fill="#2a1e17"/><path d="M38 21V33M38 45V57" stroke="${color}" stroke-width="1.7"/><circle cx="38" cy="39" r="6.5" stroke="${color}" stroke-width="1.8" fill="#2a1e17"/><circle cx="38" cy="39" r="2.3" fill="${color}"/><text x="73" y="25" font-size="13" font-weight="bold" letter-spacing=".6" fill="${color}">${esc(shorten(c.repo.toUpperCase(),24))}</text><text x="286" y="25" font-size="10" letter-spacing="1" fill="#c1a88f">${esc(shorten(kind,14))}</text><text x="73" y="52" font-size="13" fill="#f4dfc7">${esc(message)}</text><path d="M755 14V64" stroke="#5d3b29"/><text x="778" y="26" font-size="10" fill="#c1a88f">${esc(day)} UTC</text><text x="778" y="51" font-size="14" font-weight="bold" fill="${color}">${esc(c.sha.slice(0,7))}</text><path d="M918 31H937V50M937 31L918 50" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/></g></svg>`;
}

function timeline(data){
 const rows=recentRows(data);
 const safe=s=>esc(shorten(s,180)).replace(/[\[\]`]/g,c=>({"[":"&#91;","]":"&#93;","`":"&#96;"}[c]));
 return ["<!-- activity:start -->",...rows.map((c,i)=>`<a href="https://github.com/nickzsche/${c.repo}/commit/${c.sha}"><img width="960" src="./assets/profile/commit-${i+1}.svg" alt="${safe(c.repo+": "+c.message+" ("+c.sha.slice(0,7)+")")}"/></a>`),"<!-- activity:end -->"].join("\n\n");
}

function renderLanguages(repos) {
  const counts = Object.create(null);
  for (const repo of repos) {
    for (const [name, bytes] of Object.entries(repo.languages)) {
      if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) throw new Error('Invalid language byte count');
      counts[name] = (counts[name] || 0) + bytes;
    }
  }
  const ranked = Object.entries(counts).filter(([, bytes]) => bytes > 0).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]));
  const total = ranked.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (!total) throw new Error('No public language statistics');
  const items = ranked.slice(0,7);
  if (ranked.length > 7) items.push(['Other',ranked.slice(7).reduce((sum, [, bytes]) => sum + bytes, 0)]);
  const colors = ['#f0a15c','#d18e4b','#d79d77','#cf9b83','#e9be79','#d98d70','#b6a292','#84776c'];
  let x=24;
  const segments=items.map(([name,bytes],i)=>{
    const width=912*bytes/total;
    const v=`<rect x="${x}" y="48" width="${width}" height="16" fill="${colors[i]}"><title>${esc(name)}: ${(bytes/total*100).toFixed(1)}%</title></rect>`;
    x+=width;return v;
  }).join('');
  const legend=items.map(([name,bytes],i)=>{
    const gx=24+(i%4)*232,gy=90+Math.floor(i/4)*31;
    return `<g transform="translate(${gx} ${gy})"><circle cx="5" cy="-4" r="5" fill="${colors[i]}"/><text x="18" y="0" font-size="12" fill="#e3c9ae">${esc(name.slice(0,20))}</text><text x="218" y="0" font-size="12" text-anchor="end" fill="#f7e6d1">${(bytes/total*100).toFixed(1)}%</text></g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="164" viewBox="0 0 960 164"><defs><clipPath id="bar"><rect x="24" y="48" width="912" height="16" rx="5"/></clipPath></defs><rect x="1" y="1" width="958" height="162" rx="12" fill="#15110f" stroke="#67422c"/><g font-family="monospace"><text x="24" y="29" font-size="12" fill="#f0a15c" letter-spacing="1.3">CODE COMPOSITION / GITHUB LINGUIST</text><text x="936" y="29" font-size="11" text-anchor="end" fill="#c1a88f">8 PUBLIC PROJECTS</text><g clip-path="url(#bar)">${segments}</g>${legend}<text x="24" y="148" font-size="10" fill="#c1a88f">SHARE OF LANGUAGE BYTES · NOT SKILL PROFICIENCY</text></g></svg>`;
}

const api = async path => {
  const token = process.env.GITHUB_TOKEN;
  const response = await fetch('https://api.github.com' + path, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  });
  if (!response.ok) throw new Error(path + ': HTTP ' + response.status);
  return response.json();
};

const end = new Date().toISOString().slice(0,10);
const since = new Date(Date.parse(end+'T00:00:00Z') - 83*86400000).toISOString();
const repos = await Promise.all(names.map(async name => {
  const path = '/repos/' + owner + '/' + name;
  const meta = await api(path);
  if (meta.private || meta.visibility !== 'public') throw new Error('Non-public repo: ' + name);
  const days = Object.create(null), recent = [];
  let count = 0;
  const seen = new Set();
  for(let page=1;page<=100;page++){
    const commits = await api(path + '/commits?sha=' + encodeURIComponent(meta.default_branch) + '&since=' + encodeURIComponent(since) + '&per_page=100&page=' + page);
    for(const c of commits){
      if(seen.has(c.sha)) continue;
      seen.add(c.sha);
      const date=c.commit.committer.date;
      const d=date.slice(0,10);
      if(d<since.slice(0,10)||d>end) continue;
      count++;
      days[d]=(days[d]||0)+1;
      if(c.parents.length<=1 && recent.length<8) recent.push({sha:c.sha,date,message:c.commit.message.split('\n')[0]});
    }
    if(commits.length<100) break;
    if(page===100) throw new Error('Commit limit exceeded: ' + name);
  }
  const languages = await api(path + '/languages');
  return {name,count,days,recent,languages};
}));
const privateTotals = JSON.parse(await readFile('assets/profile/private-totals.json','utf8'));
const data = {end,repos,privateTotals};
const readme = await readFile('README.md','utf8');
if(!readme.includes('<!-- activity:start -->')||!readme.includes('<!-- activity:end -->')) throw new Error('Missing timeline markers');
const next = readme.replace(/<!-- activity:start -->[\s\S]*?<!-- activity:end -->/,()=>timeline(data));
await writeFile('assets/profile/activity.svg',render(data));
await writeFile('assets/profile/languages.svg',renderLanguages(repos));
const rows = recentRows(data);
for(let i=0;i<6;i++){
  const placeholder = '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="78"><rect width="960" height="78" rx="10" fill="#15110f"/><text x="24" y="44" font-size="14" fill="#c1a88f">No recent commit in this slot</text></svg>';
  await writeFile('assets/profile/commit-'+(i+1)+'.svg',rows[i]?renderCommit(rows[i],i):placeholder);
}
await writeFile('README.md',next);
console.log('Updated public repository activity:',repos.reduce((s,r)=>s+r.count,0),'commits');
