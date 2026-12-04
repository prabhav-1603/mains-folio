'use strict';
const { questions, topics } = window.FOLIO;
const $ = selector => document.querySelector(selector);
const topicById = new Map(topics.map(t => [t.id, t]));
const years = [...new Set(questions.map(q => q.year))].sort((a,b) => b-a);
const decades = [...new Set(years.map(y => Math.floor(y/10)*10))];
const gsNames = ['', 'GS I', 'GS II', 'GS III', 'GS IV'];
const gsTitles = ['', 'Heritage, history, geography & society', 'Governance, polity, social justice & international relations', 'Economy, technology, environment & security', 'Ethics, integrity & aptitude'];
const pageSize = 16;
const topicCounts = new Map();
for (const q of questions) for (const id of q.topics) topicCounts.set(id,(topicCounts.get(id)||0)+1);
const fmt = n => n.toLocaleString('en-IN');
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function route(view, fields={}) {
  const params = new URLSearchParams();
  for (const [k,v] of Object.entries(fields)) if (v !== '' && v != null) params.set(k,String(v));
  return '#' + view + (params.size ? '?' + params : '');
}
function readRoute() {
  const [view, qs=''] = location.hash.slice(1).split(/\?(.*)/s);
  return {view: ['years','topics','search'].includes(view) ? view : 'years', params: new URLSearchParams(qs)};
}
function link(href, title, current=false, cls='') {
  return '<a class="'+cls+'" href="'+esc(href)+'"'+(current?' aria-current="true"':'')+'>'+esc(title)+'</a>';
}
const icons={
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',
  book:'<path d="M2 5c4-1 7 0 10 2 3-2 6-3 10-2v14c-4-1-7 0-10 2-3-2-6-3-10-2zM12 7v14"/>'
};
function sidebar(title,icon,body,switchText,switchTo) {
  $('#sidebar').innerHTML='<div class="side-box"><div class="side-head"><h2 class="side-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">'+icons[icon]+'</svg>'+title+'</h2></div><div class="side-body">'+body+'</div></div><p class="switch-index">'+link(switchTo,switchText)+'</p>';
}
function option(value,label,selected) {
  return '<option value="'+esc(value)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
}
function yearSidebar(year,decade) {
  const decadeChoice=decades.map(d=>option(d,d+'–'+(d+9),d===decade)).join('');
  const grid=years.filter(y=>Math.floor(y/10)*10===decade).map(y=>link(route('years',{year:y}),y,y===year)).join('');
  sidebar('Year index','calendar','<label for="decade">Decade</label><div class="select-wrap"><select id="decade" aria-label="Choose decade">'+decadeChoice+'</select></div><div class="year-grid">'+grid+'</div>','Browse syllabus topics',route('topics'));
  $('#decade').onchange=e=>{const d=Number(e.target.value);location.hash=route('years',{year:years.find(y=>Math.floor(y/10)*10===d)});};
}
function gsSidebar(gs) {
  const links=[1,2,3,4].map(i=>link(route('topics',{gs:i}),gsNames[i],gs===i)).join('');
  sidebar('Syllabus index','book','<div class="gs-list">'+links+'</div>','Browse exam years',route('years'));
}
function textWithTables(text) {
  const lines=text.split('\n');
  const pieces=[];
  for (let i=0;i<lines.length;) {
    if (lines[i].includes('|') && lines[i+1]?.includes('|')) {
      let table='<div class="q-table-wrap"><table>';let first=true;
      while (i<lines.length && lines[i].includes('|')) {
        const tag=first?'th':'td';
        table+='<tr>'+lines[i].split('|').map(s=>'<'+tag+'>'+esc(s.trim())+'</'+tag+'>').join('')+'</tr>';
        first=false;i++;
      }
      pieces.push(table+'</table></div>');
    } else pieces.push(esc(lines[i++]));
  }
  return pieces.join('\n');
}
function questionCard(q,showYear) {
  const text=q.text.trim();
  const long=text.length>780;
  const short=long?text.slice(0,Math.max(260,text.lastIndexOf(' ',420)))+'…':text;
  const article=document.createElement('article');
  article.className='question';
  const chips=q.topics.map(id=>{
    const t=topicById.get(id);
    return link(route('topics',{gs:t.gs,topic:id}),t.title,false,'chip');
  }).join('');
  const source = q.sourceUrl
    ? '<a class="source source-link" href="'+esc(q.sourceUrl)+(q.page?'#page='+q.page:'')+'" target="_blank" rel="noopener">UPSC paper'+(q.page?' · p. '+q.page:'')+'</a>'
    : '<span class="source">PDF p. '+q.page+'</span>';
  article.innerHTML='<div class="q-top"><span class="q-num">Q. '+esc(q.number)+'</span><span class="q-paper">'+esc(q.paper)+'</span>'+(q.examDetails?'<span class="q-paper">'+esc(q.examDetails)+'</span>':'')+(showYear?'<a class="q-year" href="'+esc(route('years',{year:q.year,paper:q.paper}))+'">'+q.year+'</a>':'')+'</div>'+
    (q.instruction?'<p class="instruction">'+esc(q.instruction)+'</p>':'')+
    '<div class="q-text">'+textWithTables(short)+'</div>'+
    (long?'<button class="more" aria-expanded="false">Read full question</button>':'')+
    '<div class="q-foot">'+chips+source+'</div>'+
    (q.sourceNote?'<p class="source note">'+esc(q.sourceNote)+'</p>':'');
  const button=article.querySelector('.more');
  if (button) button.onclick=()=>{
    const opening=button.getAttribute('aria-expanded')==='false';
    button.setAttribute('aria-expanded',String(opening));
    button.textContent=opening?'Show less':'Read full question';
    article.querySelector('.q-text').innerHTML=textWithTables(opening?text:short);
  };
  return article;
}
function render() {
  const {view,params}=readRoute();
  $('#yearNav').setAttribute('aria-current',view==='years'?'page':'false');
  $('#topicNav').setAttribute('aria-current',view==='topics'?'page':'false');
  const top=$('#readerTop');
  let rows=[],head='',mode='';
  if (view==='years') {
    const year=years.includes(Number(params.get('year')))?Number(params.get('year')):years[0];
    const yearRows=questions.filter(q=>q.year===year);
    const papers=[...new Set(yearRows.map(q=>q.paper))];
    const requested=params.get('paper');
    const paper=requested==='all'?'all':papers.includes(requested)?requested:papers[0];
    yearSidebar(year,Math.floor(year/10)*10);
    rows=yearRows.filter(q=>paper==='all'||q.paper===paper);
    head='<div class="micro">Year-wise collection</div><h2>'+year+' <em>Mains papers</em></h2><nav class="paper-tabs" aria-label="Select paper">'+papers.map(p=>link(route('years',{year,paper:p}),p,p===paper)).join('')+link(route('years',{year,paper:'all'}),'All papers',paper==='all')+'</nav>';
    mode=paper==='all'?'All papers':(/^GS [IV]+$/.test(paper)?'General Studies '+paper.slice(3):paper);
  } else if (view==='topics') {
    const n=Number(params.get('gs'));
    const gs=n>=1 && n<=4 && Number.isInteger(n)?n:1;
    const options=topics.filter(t=>t.gs===gs);
    const topic=options.find(t=>t.id===params.get('topic'))||options[0];
    gsSidebar(gs);
    rows=questions.filter(q=>q.topics.includes(topic.id));
    head='<div class="micro">Topic-wise collection</div><h2>General Studies <em>'+gsNames[gs].slice(3)+'</em></h2><p class="subtitle">'+esc(gsTitles[gs])+'</p><div class="topic-filter"><label class="select-label" for="topic">Syllabus topic</label><div class="select-wrap"><select id="topic">'+options.map(t=>option(t.id,t.title+' ('+fmt(topicCounts.get(t.id)||0)+')',t===topic)).join('')+'</select></div></div><p class="topic-description">'+esc(topic.description)+'</p>';
    mode='Newest year first';
  } else {
    const term=(params.get('q')||'').trim();
    const words=term.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    rows=words.length?questions.filter(q=>words.every(word=>searchIndex.get(q).includes(word))):[];
    sidebar('Search','book','<form id="sideSearch"><label for="sideTerm">Search all papers</label><input id="sideTerm" aria-label="Search all papers" type="search" value="'+esc(term)+'" required><button class="primary">Search</button></form>','Browse exam years',route('years'));
    $('#sideSearch').onsubmit=e=>{e.preventDefault();const q=$('#sideTerm').value.trim();if(q)location.hash=route('search',{q});};
    head='<div class="micro">Archive search</div><h2>Search results</h2><p class="subtitle">Results for “'+esc(term)+'”</p>';
    mode='Newest year first';
  }
  const totalPages=Math.max(1,Math.ceil(rows.length/pageSize));
  const page=Math.max(1,Math.min(totalPages,parseInt(params.get('page'),10)||1));
  const start=(page-1)*pageSize;
  top.innerHTML=head+'<div class="results-meta"><span>'+fmt(rows.length)+' '+(rows.length===1?'entry':'entries')+'</span><span>'+esc(mode)+'</span></div>';
  if(view==='topics') $('#topic').onchange=e=>{const t=topicById.get(e.target.value);location.hash=route('topics',{gs:t.gs,topic:t.id});};
  $('#results').replaceChildren(...rows.slice(start,start+pageSize).map(q=>questionCard(q,view!=='years')));
  if(!rows.length) $('#results').innerHTML='<p class="empty">'+(view==='topics'?'No matching questions in this collection.':'No matching questions. Try a shorter phrase or a different keyword.')+'</p>';
  const fields=Object.fromEntries(params);
  $('#pager').innerHTML=totalPages>1?'<nav class="pager" aria-label="Question pages"><span>Page '+page+' of '+totalPages+'</span>'+(page>1?link(route(view,{...fields,page:page-1}),'Previous'):'')+(page<totalPages?link(route(view,{...fields,page:page+1}),'Next page'):'')+'</nav>':'';
}
const searchIndex=new Map(questions.map(q=>[q,[q.year,q.paper,q.paper.replace(' ',''),'GS'+gsNames.indexOf(q.paper),'GS '+gsNames.indexOf(q.paper),q.number,q.text,...q.topics.map(t=>topicById.get(t).title)].join(' ').toLocaleLowerCase()]));
function openSearch() {
  const d=$('#searchDialog');
  if(d.open)return;
  d.showModal();$('#searchTerm').focus();$('#searchTerm').select();
}
$('#searchBtn').onclick=openSearch;
$('#aboutBtn').onclick=()=>$('#aboutDialog').showModal();
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('dialog[open]')&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();openSearch();}});
$('#searchForm').onsubmit=e=>{e.preventDefault();const q=$('#searchTerm').value.trim();if(q){$('#searchDialog').close();location.hash=route('search',{q});$('#collection').scrollIntoView();}};
$('#spanYears').textContent=years.at(-1)+'–'+years[0];
$('#numEntries').textContent=fmt(questions.length);
window.addEventListener('hashchange',()=>{render();$('#collection').scrollIntoView({block:'start'});});
render();
