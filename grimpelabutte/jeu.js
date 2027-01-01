/* Mini-jeu de la Butte. Il court tout seul ; glisser à gauche ou à droite change de couloir.
   Usage : const jeu = jeuButte({img:'img/jeu/', perso:'img/', son:'son/', fermer:()=>{…}}); jeu.ouvrir(); */
const REGLE=false;
function jeuButte(opt={}){
/* réglages du glissement, en points d'écran et en millisecondes */
const GESTE={premier:22,/* premier changement après avoir posé le doigt */demiTour:22,/* repartir dans l'autre sens */
  pause:80,tremble:4,/* le doigt est « arrêté » s'il bouge de moins de 4 points en 80 ms */apresPause:24,/* même sens, après un arrêt */
  delai:350,suite:60/* même sens, sans arrêt : attendre 350 ms puis 60 points de plus */};
const UNITE=REGLE?' $':' m',IMG=opt.img||'img/jeu/',SON=opt.son||'son/',CARTES=opt.perso||'img/',BUTTE=36,CALME=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* joueurs : carte du carrousel, feuilles de course img/jeu/<id>.webp (3/4 gauche) et <id>-dos.webp ; trois = la vue de droite a sa propre feuille */
const JOUEURS=[{id:'arnaud',cellule:1,nom:'Arnaud',carte:'1-arnaud.jpg?v=6',mot:'« Je cours. Maintenant, on m’a rattrapé. »'},
 {id:'max',cellule:1,nom:'Max',carte:'2-max.jpg?v=6',mot:'« C’était dans le plan. »'},
 {id:'basile',cellule:1,nom:'Basile',carte:'3-basile.jpg?v=6',mot:'« On la refait ? »'},
 {id:'flore',cellule:1,nom:'Flore',elle:1,carte:'4-flore.jpg?v=6',mot:'« J’étais avec Arnaud toute la soirée. »'},
 {id:'sintra',nom:'Sintra',elle:1,chat:1,cellule:1,taille:.8,carte:'5-sintra.jpg?v=6',mot:'Elle n’a rien dit.'},
 {nom:'l’Inconnu',carte:'6-inconnu.jpg?v=6',non:'Il ne court pas.'}];
let J=JOUEURS[0];try{J=JOUEURS.find(j=>j.id&&j.id==localStorage.getItem('butte-joueur'))||J}catch(e){}
const ET='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l3.200 7.400 8 .7-6.100 5.300 1.900 7.900L12 18.100 5 22.300l1.900-7.900L.8 9.100l8-.7z"/></svg>';
const E=document.createElement('div');E.className='jb';E.hidden=true;E.setAttribute('role','dialog');E.setAttribute('aria-label','Mini-jeu : grimpe la Butte');
E.innerHTML=`<div class="cadre"><canvas></canvas>
<div class="haut"><div><p class="somme">0${UNITE}</p><p class="lieu">Butte n° 1</p></div><div><div class="etoiles" role="img" aria-label="Niveau de recherche">${ET.repeat(6)}</div><div class="outils"><button class="bm" aria-label="Pause et menu"><svg viewBox="0 0 24 24"><path d="M8 4v16M16 4v16"/></svg></button></div></div></div>
<p class="annonce" aria-live="polite"></p>
<div class="debut"><h2>Grimpe la Butte</h2><p><span class="seul"></span> Toi, tu esquives.</p><div class="glisse"><svg viewBox="0 0 220 60" aria-hidden="true"><path d="M44 10L14 30l30 20M176 10l30 20-30 20M22 30h176"/><circle cx="110" cy="30" r="19"/></svg><span>Glisse à gauche ou à droite</span></div></div>
<div class="verdict" hidden><p></p></div>
<div class="fin" hidden><img class="cellule" alt="" hidden><h2></h2><p class="mot"></p><p class="gain"></p><p class="det"></p><p class="rec"></p><button class="re">Rejouer</button><div class="deux"><button class="pa">Partager</button><button class="ch">Changer de joueur</button></div><button class="bx2">Quitter le jeu</button><p class="note">${REGLE?'Un butin pour de faux. ':''}Arnaud, lui, doit vraiment les grimper.</p></div>
<p class="compte" aria-live="assertive" hidden></p>
<div class="menu" hidden><h2>Pause</h2><p class="etatM"></p><button class="reprendre">Reprendre</button><button class="recom">Recommencer</button><button class="ch2">Changer de joueur</button><button class="bson" aria-pressed="true">Son : <span class="on">activé</span><span class="off">coupé</span></button><button class="bx">Quitter le jeu</button></div>
<div class="choix"><h2>Choisis ton joueur</h2><div class="carteJ"><img alt="" draggable="false"><canvas width="220" height="352" aria-hidden="true"></canvas></div><div class="rang">${JOUEURS.map((j,i)=>`<button aria-label="${j.nom}" data-i="${i}" ${j.non?'class="q">?':`style="background-image:url(${CARTES+j.carte})">`}</button>`).join('')}</div><button class="go"></button></div>
<div class="image" hidden><p>Appuie longuement sur l’image pour l’enregistrer, ou fais une capture.</p><img alt="Ton score, prêt pour une story"><button class="ok">Retour au jeu</button></div></div>`;
document.body.append(E);
const $=s=>E.querySelector(s),cv=$('canvas'),cadre=$('.cadre'),etoiles=[...E.querySelectorAll('.etoiles svg')];

/* images */
const I={},att={};
const im_=f=>att[f]||(att[f]=new Promise(r=>{const i=new Image();i.onload=r;i.onerror=()=>{delete att[f];r()};i.src=IMG+f;I[f.split('.')[0]]=i}));
const feuilles=j=>Promise.all((j.chat?[j.id+'-dos']:[j.id,j.id+'-dos']).map(n=>im_(n+'.webp')));
const cellule=j=>{const n='prison-'+j.id;if(j.cellule&&!att[n+'.jpg'])im_(n+'.jpg')};
const charge=(j=J)=>Promise.all([...['fond.jpg','marches.jpg','decor.webp','sols.webp','arche.webp','police.webp','police-dos.webp','police-droite.webp'].map(im_),feuilles(j)]);
/* découpe de decor.webp : x, y, largeur, hauteur, ligne de sol */
const D={o:[[0,0,300,246],[306,0,210,317],[522,0,250,275],[778,0,270,282],[1054,0,330,268]],pilier:[1390,0,140,266],balustre:[1536,0,76,213],cabine:[0,330,370,481],lampe:[376,330,112,504],arbre:[494,330,460,496],buisson:[960,330,400,247],helico:[960,583,340,245]};
const LO=[.6,.44,.52,.64,.64];/* largeur de chaque obstacle, en part de DL */
const PAR=['Par une poubelle.','Par une publicité.','Par des valises.','Par une trottinette.','Par un barrage.'];

/* sons */
let ctx=null,sonOn=true;const S={};
function reveil(){if(ctx){if(ctx.state!='running')ctx.resume();return}try{ctx=new (window.AudioContext||window.webkitAudioContext)();ctx.resume();for(const n of ['touche','boum','coup','refus'])fetch(SON+n+'.wav').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b,d=>{S[n]=d},()=>{})).catch(()=>{})}catch(e){}}
function joue(n,v=1,r=1){if(!sonOn||!ctx||!S[n])return;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=S[n];s.playbackRate.value=r;g.gain.value=v;s.connect(g).connect(ctx.destination);s.start()}

/* partie */
let G,record=0;try{record=+localStorage.getItem('butte-record')||0}catch(e){}
const zero=()=>({etat:'attente',m:0,cam:0,cote:0,x:0,xp:0,pasVu:0,pas:0,ecart:6,obst:new Map(),fait:0,libre:0,etoiles:0,t:0,tFin:0,choc:-9,chocs:0,coeur:0,vit:0,par:''});
const alea=opt.alea||Math.random;
/* la difficulté monte à chaque sommet, sans plafond : vitesse (m/s), secondes entre deux rangées, part de rangées à deux obstacles.
   Après la 6e Butte, chaque sommet ajoute 9 % de vitesse. Dans une Butte, la vitesse monte sans arrêt, puis saute au sommet. */
const CRAN=[[2.600,1.500,.05],[3.300,1.300,.25],[4,1.120,.4],[4.700,1,.55],[5.400,.9,.65],[6.200,.82,.75]];
const cran=m=>{const b=Math.floor(m/BUTTE);return b<6?CRAN[b]:[6.200*Math.pow(1.09,b-5),Math.max(.46,.82*Math.pow(.965,b-5)),Math.min(1,.75+(b-5)*.03)]};
const vitesse=()=>{const a=cran(G.cam)[0],b=cran(G.cam+BUTTE)[0];return a+(b-a)*.6*(G.cam%BUTTE)/BUTTE};
/* obstacles : le couloir « libre » ne bouge que d'un cran par rangée, il reste donc toujours un passage.
   Poubelles et panneaux d'abord, valises à la 2e Butte, trottinettes qui traversent à la 3e, barrages à la 4e */
function garnir(){while(G.fait<G.cam+20){const [v,T,deux]=cran(G.fait),n=G.fait=G.fait?G.fait+Math.max(3,Math.round(v*T+alea()*1.200)):10;
  const d=n%BUTTE,b=Math.floor(n/BUTTE);if(d<2||d>BUTTE-1)continue;/* sommet dégagé */
  G.libre=Math.max(-1,Math.min(1,G.libre+Math.floor(alea()*3)-1));
  if(b>=2&&G.libre&&alea()<.3){G.vise=G.libre;G.obst.set(n,[{c:0,k:3,t:0,va:-G.libre,ph:alea()*6}]);continue}
  let c=[-1,0,1].filter(x=>x!=G.libre);if(alea()>deux)c=alea()<.6&&c.includes(G.vise)?[G.vise]:[c[alea()<.5?0:1]];
  G.vise=G.libre;const barrage=b>=3&&alea()<.45;G.obst.set(n,c.map(x=>({c:x,k:barrage?4:Math.floor(alea()*(b?3:2)),t:0})))}
  for(const n of G.obst.keys())if(n<G.cam-4)G.obst.delete(n)}
/* place d'un obstacle : une trottinette va et vient entre deux couloirs, jamais dans le libre */
const ou=(o,G)=>o.va&&!o.t?o.va*(.5-.5*Math.cos(G.t*2.100+o.ph)):o.t&&o.va?o.x:o.c;
function nouvelle(){G=zero();cadre.classList.remove('pris');$('.verdict').hidden=true;$('.annonce').classList.remove('la');garnir();$('.fin').hidden=true;$('.image').hidden=true;$('.debut').hidden=false;$('.seul').textContent=J.seul||(J.elle?'Elle court toute seule.':'Il court tout seul.');affiche();etoiles.forEach(e=>e.classList.remove('v','neuf'))}
function affiche(){$('.somme').textContent=G.m+UNITE;$('.lieu').textContent='Butte n° '+(Math.floor(G.m/BUTTE)+1)}
function annonce(a,b){const n=$('.annonce');n.innerHTML='';n.append(a);const s=document.createElement('small');s.textContent=b;n.append(s);n.classList.remove('la');void n.offsetWidth;n.classList.add('la')}
const NIV=['','Une patrouille. Et des valises partout.','Les sirènes. Des trottinettes traversent.','Les barrages. Il reste un passage.','L’hélicoptère. Il te voit.','Toutes les unités. Bonne chance.'];
function niveau(){const n=Math.min(6,Math.floor(G.m/BUTTE)+1);if(n>G.etoiles&&G.m>0){G.etoiles=n;etoiles.forEach((e,i)=>{e.classList.toggle('v',i<n);e.classList.toggle('neuf',i==n-1)})}}
function demarre(){if(G.etat=='attente'){G.etat='court';$('.debut').hidden=true;joue('boum',.7)}}
function glisser(c){if(G.etat=='fini')return;demarre();const n=Math.max(-1,Math.min(1,G.cote+c));if(n!=G.cote){G.cote=n;joue('coup',.35,1.300)}}
/* un choc : il trébuche et la police revient ; un second trop tôt, c'est fini */
function heurte(o){o.x=ou(o,G);o.t=G.t;o.s=G.x>o.x?-1:1;G.choc=G.t;G.chocs++;G.ecart-=4.300;if(G.ecart<=0)return finir(PAR[o.k]);
  joue('refus');joue('coup',.9);if(G.chocs==1)annonce('Aïe','Encore un choc et ils t’attrapent.')}
function sommet(){const b=G.m/BUTTE;G.eclat=1;joue('boum',.8);annonce(b==1?'Sommet':b+' fois la Butte',b<6?NIV[b]:b==6?REGLE?'La descente ne rapporte rien.':'Plus vite.':'Plus vite.')}
/* « 4 Buttes · 152 m » */
function score(m){const b=Math.floor(m/BUTTE);return b?`${b} Butte${b>1?'s':''} · ${m} m`:`${m} m`}
function finir(par){G.etat='fini';$('.annonce').classList.remove('la');G.par=par;G.tFin=G.t;affiche();joue('refus');joue('boum',.6);const neuf=G.m>record;if(neuf){record=G.m;try{localStorage.setItem('butte-record',record)}catch(e){}}
  /* arrestation : ralenti, l'image perd ses couleurs, le verdict tombe, puis la cellule ; un toucher passe à la suite */
  const g=G,v=$('.verdict'),im=I['prison-'+J.id],c=$('.cellule');v.firstChild.textContent=J.elle?'Arrêtée':'Arrêté';cadre.classList.add('pris');
  const tombe=setTimeout(()=>{if(G===g){v.hidden=false;joue('boum',.9)}},CALME?0:380);
  $('.fin h2').textContent=(J.elle?'Arrêtée. ':'Arrêté. ')+par;$('.mot').textContent=J.mot;const b=Math.floor(G.m/BUTTE);$('.gain').textContent=REGLE?G.m+' $':score(G.m);if(!REGLE)$('.gain').style.cssText='font-size:min(34px,8.4vw);white-space:nowrap';$('.det').textContent=b?(REGLE?`${G.m} m grimpés, ${b} fois la Butte`:''):`${G.m} m grimpé${G.m>1?'s':''}. La Butte en fait ${BUTTE}.`;$('.rec').textContent=neuf?'Nouveau record':'Record : '+record+UNITE;
  if(c.hidden=!(im&&im.complete&&im.naturalWidth)){}else c.src=im.src;
  G.suite=()=>{if(G!==g||!$('.fin').hidden)return;clearTimeout(tombe);v.hidden=true;$('.fin').classList.toggle('photo',!c.hidden);if(!c.hidden)joue('coup',.8);$('.fin').hidden=false;g.pret=performance.now()+350;setTimeout(()=>{if(G===g)prepare(g)},500)};
  G.saut=performance.now()+700;setTimeout(G.suite,CALME?900:2100)}

/* dessin : une caméra derrière lui, l'escalier monte vers la basilique */
let W=0,H=0,R=1;
function taille(){const r=cadre.getBoundingClientRect();W=r.width;H=r.height;R=Math.min(2,devicePixelRatio||1);cv.width=Math.round(W*R);cv.height=Math.round(H*R)}
function dessine(c,W,H,G){
  const H0=H*.335,Y0=H*.8,ech=k=>1/(1+.21*k),py=s=>H0+(Y0-H0)*s,cx=W/2,DL=Math.min(W*.46,H*.29),LC=DL*.66,HA=H*.232,u=H/700;
  const im=(i,a,x,y,w,h)=>c.drawImage(i,a[0],a[1],a[2],a[3],x,y,w,h);
  const pose=(a,x,y,w)=>{const h=w*a[3]/a[2];im(I.decor,a,x-w/2,y-h,w,h)};
  const av=(G.cam%BUTTE)/BUTTE,tour=Math.floor(G.cam/BUTTE);
  /* ciel et basilique : elle grandit à l'approche du sommet */
  const f=I.fond,fh=H0*.95*(1+.24*av*av)+6,fw=Math.max(fh*f.width/f.height,W*1.02),fh2=fw*f.height/f.width;
  c.fillStyle='#15123a';c.fillRect(0,0,W,H);c.drawImage(f,cx-fw/2,H0+8*u-fh2,fw,fh2);
  if(tour%3){c.globalCompositeOperation='soft-light';c.globalAlpha=.75;c.fillStyle=tour%3==1?'#ff5a3c':'#2f8cff';c.fillRect(0,0,W,H0+10*u);c.globalAlpha=1;c.globalCompositeOperation='source-over'}
  /* talus */
  let g=c.createLinearGradient(0,H0,0,H);g.addColorStop(0,'#1f2630');g.addColorStop(.35,'#1c2a28');g.addColorStop(1,'#10151b');c.fillStyle=g;c.fillRect(0,H0+2*u,W,H-H0);
  /* herbe et voie du funiculaire : tranches de texture penchées pour suivre la perspective */
  const rx=s=>cx+DL*s*2.050,SO=I.sols,tranche=(sx,sw,k,dk,per,ox,l)=>{const s1=ech(k),s2=ech(k+dk),y1=py(s1),y2=py(s2),h=y1-y2,z=(((G.cam+k)%per)+per)%per;if(y2>H||y1<H0)return;
    const x1=cx+DL*ox*s1,x2=cx+DL*ox*s2,w=DL*l*(s1+s2)/2;if(Math.min(x1,x2)-w/2>W||Math.max(x1,x2)+w/2<0)return;
    c.save();c.transform(1,0,(x1-x2)/h,1,x2,y2);c.drawImage(SO,sx,Math.max(0,720-(z+dk)/per*720),sw,dk/per*720,-w/2,0,w,h+.7);c.restore()};
  const bandes=(per,f)=>{let m=Math.floor((G.cam+24)*4)/4;while(m>G.cam-1.750){const k=m-G.cam,dk=k>12?1:k>5?.5:.25;m-=dk;f(m-G.cam,dk)}};
  bandes(4,(k,dk)=>{const n=Math.ceil(W/2/(DL*3*ech(k+dk))+.2);for(let q=0;q<=n;q++)for(const d of [-1,1])tranche(0,640,k,dk,4,d*(2.500+q*3),3.060)});
  g=c.createLinearGradient(0,H0,0,H0+(Y0-H0)*.55);g.addColorStop(0,'#1f2630');g.addColorStop(.22,'#1f2630e0');g.addColorStop(1,'#1f263000');c.fillStyle=g;c.fillRect(0,H0+2*u,W,(Y0-H0)*.56);
  /* haie au pied de la terrasse : cache la ligne droite de l'horizon */
  for(let q=0;q<9;q++)for(const d of [-1,1])pose(D.buisson,cx+d*(DL*.36+q*46*u),H0+(16+(q*5%3)*5)*u,(74+(q*7%4)*9)*u);
  c.strokeStyle='#8d7f92';for(const d of [-.25,.25]){c.lineWidth=1.500*u;c.beginPath();c.moveTo(cx,H0);c.lineTo(cx+DL*(2.050+d)*ech(18),py(ech(18)));c.stroke()}
  bandes(3,(k,dk)=>tranche(648,512,k,dk,3,2.050,1.030));
  const kc=15-((G.t*.9+G.cam*.35)%17),nc=kc<14?Math.floor(G.cam+kc):-99;/* cabine, posée à son rang */
  /* du plus loin au plus près */
  const T=I.marches,base=Math.floor(G.cam*4);let i0=base+88;
  {const s=ech(21),y=py(s),q=c.createLinearGradient(0,H0,0,y);q.addColorStop(0,'#3d2c40');q.addColorStop(1,'#6b4d52');c.fillStyle=q;c.beginPath();c.moveTo(cx-DL*s*1.1,y);c.lineTo(cx+DL*s*1.1,y);c.lineTo(cx+DL*.05,H0);c.lineTo(cx-DL*.05,H0);c.fill();
    /* marches lointaines : simples traits qui défilent, et la rampe qui continue */
    c.fillStyle='#1b0f1e66';for(let m=Math.ceil(G.cam/1.5)*1.5+21;m<G.cam+75;m+=1.5){const e=ech(m-G.cam),l=DL*(.05+(s*1.1-.05)*(py(e)-H0)/(y-H0));c.fillRect(cx-l,py(e),l*2,Math.max(.6,5*u*e))}
    c.fillStyle='#a8917f';for(const d of [-1,1]){const h=64*u*s;c.beginPath();c.moveTo(cx+d*(DL*s*1.1-1.6*u),y-h);c.lineTo(cx+d*(DL*s*1.1+1.6*u),y-h);c.lineTo(cx+d*(DL*.05+.5*u),H0);c.lineTo(cx+d*(DL*.05-.5*u),H0);c.fill()}}
  const decorRang=(n)=>{const k=n-G.cam,s=ech(k),y=py(s);if(n==nc){const e=ech(kc);pose(D.cabine,rx(e),py(e)+4*u*e,DL*.74*e)}if(k<-1.400||s<0)return;
    if(n%3==0)pose(D.buisson,cx-DL*s*(1.75+.25*((n*7)%3)),y+4*u,DL*1.05*s);
    if(n%7==2)pose(D.arbre,cx-DL*s*2.1,y,DL*1.5*s);
    if(n%4==1)pose(D.buisson,cx+DL*s*(3.25+.3*(n%3)),y+4*u,DL*1.1*s);};
  /* rambarde en volume : socle, deux balustres par mètre, main courante (face intérieure et dessus), pilier tous les 6 m */
  const XI=1.050,XO=1.175,face=(d,s1,y1,s2,y2,xa,ha,xb,hb,f)=>{c.fillStyle=f;c.beginPath();c.moveTo(cx+d*DL*xa*s1,y1-ha*u*s1);c.lineTo(cx+d*DL*xb*s1,y1-hb*u*s1);c.lineTo(cx+d*DL*xb*s2,y2-hb*u*s2);c.lineTo(cx+d*DL*xa*s2,y2-ha*u*s2);c.fill()};
  const arete=(d,s1,y1,s2,y2,x,h,l,f)=>{c.strokeStyle=f;c.lineWidth=Math.max(.6,l*u*s1);c.beginPath();c.moveTo(cx+d*DL*x*s1,y1-h*u*s1);c.lineTo(cx+d*DL*x*s2,y2-h*u*s2);c.stroke()};
  const pierre=(d,a,b,y1,y2,h0,h1,joint)=>{face(d,a,y1,b,y2,XI,h0,XI,h1,'#7d6866');face(d,a,y1,b,y2,XI,h0,XI,h0+(h1-h0)*.4,'#5f4c53');face(d,a,y1,b,y2,XI,h1,XO,h1,'#ab928a');face(d,a,y1,b,y2,XI,h1,XI+.03,h1,'#c9b0a4');
    for(const [x,h] of [[XI,h0],[XI,h1],[XO,h1]])arete(d,a,y1,b,y2,x,h,1.900,'#160a16');
    if(joint){c.strokeStyle='#160a16b0';c.lineWidth=Math.max(.5,1.300*u*a);c.beginPath();c.moveTo(cx+d*DL*XI*a,y1-h0*u*a);c.lineTo(cx+d*DL*XI*a,y1-h1*u*a);c.lineTo(cx+d*DL*XO*a,y1-h1*u*a);c.stroke()}};
  const cote=(n)=>{const k=n-G.cam,s=ech(k),y=py(s);if(k<-1.300)return;c.lineCap='round';
    for(const d of [-1,1]){const x=cx+d*DL*1.112*s,s2=ech(k+1),y2=py(s2),p=((n%6)+6)%6;
      pierre(d,s,s2,y,y2,0,11,p%2==1);
      for(const q of [.75,.25]){const e=ech(k+q);pose(D.balustre,cx+d*DL*1.112*e,py(e)-9*u*e,18.500*u*e)}
      pierre(d,s,s2,y,y2,58,69,p%3==2);
      /* pierre usée : une tache et une fissure, toujours aux mêmes endroits */
      if(k<9){const v=((n*37+(d>0?11:0))%23+23)%23/23,e=ech(k+.15+v*.5),f=ech(k+.45+v*.5),X=t=>XI+.03+(XO-XI-.03)*t,P=(q,t)=>[cx+d*DL*X(t)*q,py(q)-69*u*q];
        c.fillStyle='#7f686a55';c.beginPath();c.moveTo(...P(e,.15));c.lineTo(...P(e,.8));c.lineTo(...P(f,1));c.lineTo(...P(f,.45));c.fill();
        if(v>.35){const m=(e+f)/2;c.strokeStyle='#2a1a22c0';c.lineWidth=1.200*u*e;c.beginPath();c.moveTo(...P(e,.95));c.lineTo(...P(m,.62));c.lineTo(...P(m*.6+f*.4,.7));c.lineTo(...P(f,.3));c.stroke()}}
      if(p==0)pose(D.pilier,x,y+4*u*s,44*u*s);
      if(n%6==3&&((n/3)%4==1)==(d<0)){pose(D.lampe,x+d*24*u*s,y+3*u*s,38*u*s);const ly=y-38*504/112*.85*u*s,lr=120*u*s,q=c.createRadialGradient(x+d*24*u*s,ly,0,x+d*24*u*s,ly,lr);q.addColorStop(0,'#ffca70b0');q.addColorStop(.3,'#ffb04a40');q.addColorStop(1,'#ffb04a00');c.globalCompositeOperation='lighter';c.fillStyle=q;c.fillRect(x-lr*1.2,ly-lr,lr*2.4,lr*2);c.globalCompositeOperation='source-over'}}};
  /* au-delà de 6 m/s les marches défilent trop vite pour l'écran : elles se fondent, une dalle claire tous les 6 m garde le rythme */
  const flou=G.etat=='court'?Math.max(0,Math.min(.72,(G.vit-6)*.09)):0;
  let fait=false;
  /* arche d'arrivée à chaque sommet (arche.webp) : pieds dans l'herbe, hors des couloirs ; seuls les montants s'étirent, pour que le bandeau reste au-dessus de la partie jouable */
  function arche(n,k,s,y){const o=Math.max(0,Math.min(1,(21.500-k)/3,k<-.15?1+(k+.15)*1.300:1)),i=I.arche;if(!o||!i||!i.width)return;
    const e=3.840*DL*s/i.width,A=300,B=530,C=i.height,bas=C-162,plus=Math.max(0,296*u*s-bas*e),l=i.width*e,x=cx-l/2,y0=y+7*u*s,yB=y0-(C-B)*e,yA=yB-(B-A)*e-plus,yH=yA-A*e;
    c.save();c.globalAlpha=o;c.drawImage(i,0,B,i.width,C-B,x,yB,l,(C-B)*e);c.drawImage(i,0,A,i.width,B-A,x,yA,l,yB-yA+.6);c.drawImage(i,0,0,i.width,A,x,yH,l,A*e+.6);
    c.font=`400 ${84*e}px Anton,Impact,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff4ec';c.fillText('SOMMET '+n/BUTTE,cx,yH+89*e);c.restore()}
  for(let j=i0;j>=base-6;j--){const k=j/4-G.cam,s1=ech(k),y1=py(s1),s2=ech(k+.25),y2=py(s2),n=Math.floor(j/4);if(y2>H+4)continue;
    const w=DL*2.2*s1,pal=j%4==0&&((n%BUTTE)+BUTTE)%BUTTE==0&&n>0;
    c.drawImage(T,0,(((j%8)+8)%8)*96,1200,96,cx-w/2,y2,w,y1-y2+.8);
    if(flou>0){c.fillStyle=(n%6+6)%6<1?`rgba(176,132,128,${(flou*.8).toFixed(2)})`:`rgba(104,74,78,${flou.toFixed(2)})`;c.fillRect(cx-w/2,y2,w,y1-y2+.8)}
    /* ligne d'arrivée : damier sur deux marches */
    if(pal||(j%4==1&&n>0&&n%BUTTE==0)){const N=22,q=w/N;c.fillStyle='#f4eadfd8';c.fillRect(cx-w/2,y2,w,y1-y2+.8);c.fillStyle='#160a16d8';for(let i=j%4;i<N;i+=2)c.fillRect(cx-w/2+i*q,y2,q,y1-y2+.8)}
    c.fillStyle='#160a1640';for(const d of [-1,1])c.fillRect(cx+d*LC*.5*s1-1.500*u*s1,y2,3*u*s1,y1-y2+.8);/* limites des couloirs */
    if(j%4==0){const kk=n-G.cam;
      decorRang(n);cote(n);
      if(pal)arche(n,kk,s1,y1);
      if(kk<=(J.chat?-.95:.05)&&!fait){fait=true;coureur()}
      const O=G.obst.get(n);if(O&&kk>-1.200)for(const o of O){const vol=o.t?G.t-o.t:0,x=cx+ou(o,G)*LC*s1;if(vol>.8)continue;c.globalAlpha=vol?1-vol/.8:kk<-.3?Math.max(0,1+(kk+.3)*1.500):Math.max(0,Math.min(1,(15-kk)/2));
        c.save();if(vol){c.translate(x+o.s*vol*260*u,y1-Math.sin(vol*3.600)*90*u);c.rotate(o.s*vol*4)}else{c.fillStyle='#0d071066';c.beginPath();c.ellipse(x,y1-1*u,DL*.31*s1,6*u*s1,0,0,7);c.fill();c.translate(x,y1+2*u*s1)}
        pose(D.o[o.k],0,0,DL*LO[o.k]*s1);
        if(o.k==3){const l=DL*.17*s1,X=-DL*.125*s1,Y=-DL*.56*s1,q=c.createRadialGradient(X,Y,0,X,Y,l);q.addColorStop(0,'#fff3c8');q.addColorStop(.25,'#ffe08a90');q.addColorStop(1,'#ffd06000');c.fillStyle=q;c.fillRect(X-l,Y-l,l*2,l*2)}/* phare */c.restore();c.globalAlpha=1}}}
  if(!fait)coureur();
  if(G.etat=='court'&&G.vit>5&&!CALME){const f=Math.min(1,(G.vit-5)/8),L=.6+G.vit*.16;c.lineCap='round';
    for(let q=0;q<22;q++){const k=((q*7.310-G.cam*1.150)%16+16)%16-1.500,a=ech(k),b=ech(k+L),d=q%2?1:-1,X=DL*(1.25+(q*5%7)*.17),Z=(40+(q*11%9)*38)*u;
      c.strokeStyle=`rgba(255,236,226,${(f*.42*Math.min(1,(14.500-k)/5)).toFixed(3)})`;c.lineWidth=2.600*u*a;c.beginPath();c.moveTo(cx+d*X*a,py(a)-Z*a);c.lineTo(cx+d*X*b,py(b)-Z*b);c.stroke()}c.lineCap='butt'}
  /* toujours tourné vers le centre : 3/4 gauche à droite, de dos au milieu, 3/4 droite à gauche */
  function lutin(qui,voie,x,y,h,ph){
    /* Sintra : toujours de dos, le corps penché vers le centre */
    if(qui=='sintra'){const i=I['sintra-dos'],w=i.width/7,k=((Math.floor(ph/2)%7)+7)%7,l=h*w/i.height;c.save();c.translate(x,y);c.transform(1,0,voie*.3,1,0,0);c.drawImage(i,k*w,0,w,i.height,-l/2,-h*.945,l,h);c.restore();return}
    const v=voie>.5?'':voie<-.5?'droite':'dos',trois=qui=='police'||J.chat,mir=v=='droite'&&!trois,img=I[mir||!v?qui:qui+'-'+v],n=img.width/img.height>4.500?14:7,/* planches Gemini : 7 poses de 3/4, centrées */an=v=='dos'||n==7?.5:v=='droite'&&!mir?.54:.46,w=img.width/n,k=((Math.floor(ph*n/14)%n)+n)%n,l=h*w/img.height;
    if(mir){c.save();c.translate(x,0);c.scale(-1,1);c.drawImage(img,k*w,0,w,img.height,-l*an,y-h*.945,l,h);c.restore()}else c.drawImage(img,k*w,0,w,img.height,x-l*an,y-h*.945,l,h)}
  function coureur(){const x=cx+G.x*LC,saut=Math.sin(Math.PI*Math.min(1,Math.abs(G.x-G.cote)))*8*u,tc=G.t-G.choc,pli=tc<.7?Math.sin(tc/.7*Math.PI):0;
    c.fillStyle='#0d071080';c.beginPath();c.ellipse(x,Y0+1*u,27*u,6*u,0,0,7);c.fill();
    c.save();c.translate(x,Y0-saut);c.rotate((G.cote-G.x)*.16+pli*.2*(G.chocs%2?1:-1));c.scale(1,1-pli*.08);if(tc<1.300&&G.etat=='court'&&!CALME)c.globalAlpha=Math.floor(G.t*9)%2?.6:1;lutin(J.id,G.x,0,0,HA*(J.taille||1),G.pasVu*7+3);c.restore();c.globalAlpha=1}
  /* la police : plus l'écart est petit, plus elle monte dans l'image */
  if(G.etat!='attente'){const n=Math.min(5,Math.max(1,G.etoiles)),P=[[0,0],[-.72,.35],[.78,.45],[-1.25,.95],[1.3,1.05]];
    for(let q=n-1;q>=0;q--){const e=Math.max(0,G.ecart)+P[q][1]*.9,s=1.12+.085*e,y=H*(.89+.072*e);
      let v=(G.xp*.5+P[q][0]*.6)*s;
      /* Sintra est petite : en la rattrapant, la police s'écarte pour ne pas la cacher */
      if(J.chat){const r=G.x*.66,d=v-r,k=Math.max(0,Math.min(1,1-G.ecart/1.500));if(Math.abs(d)<.5)v+=((d<-.05||(d<.05&&r>.1)?-1:1)*.5-d)*k}
      const x=cx+v*DL;lutin('police',(x-cx)/(LC*s),x,y+Math.sin(G.t*13+q*2)*3*u,HA*s,G.t*17+q*5)}}
  /* gyrophares : deux couleurs, une alternance lente */
  if(G.etat!='attente'){const pr=Math.max(0,1-G.ecart/6.500)*.75+Math.min(6,G.etoiles)*.05,b=CALME?.5:(Math.sin(G.t*7)+1)/2;c.globalCompositeOperation='lighter';
    for(const [x,col,a] of [[0,'255,31,61',b],[W,'42,107,255',1-b]]){const q=c.createRadialGradient(x,H,0,x,H,H*.62);q.addColorStop(0,`rgba(${col},${(pr*a).toFixed(3)})`);q.addColorStop(1,`rgba(${col},0)`);c.fillStyle=q;c.fillRect(0,H*.3,W,H*.7)}
    /* hélicoptère : le projecteur, à partir de cinq étoiles */
    if(G.etoiles>=5){const a=CALME?0:Math.sin(G.t*.9)*.7,x=cx+(G.x*.45+a)*DL,y=Y0,hx=cx+(CALME?.3:Math.sin(G.t*.55+.6))*W*.27,hy=H*.225+(CALME?0:Math.sin(G.t*1.700)*5*u),hw=150*u;
      c.globalCompositeOperation='source-over';c.save();c.translate(hx,hy);c.rotate(CALME?0:Math.cos(G.t*.55+.6)*.1);pose(D.helico,0,hw*.36,hw);c.globalAlpha=.16+.12*Math.sin(G.t*60);c.fillStyle='#dfe6f5';c.beginPath();c.ellipse(0,-hw*.29,hw*.5,hw*.05,0,0,7);c.fill();c.restore();c.globalCompositeOperation='lighter';const px_=hx,py_=hy+hw*.27;const q=c.createLinearGradient(0,py_,0,y);q.addColorStop(0,'rgba(210,225,255,.42)');q.addColorStop(1,'rgba(210,225,255,.12)');c.fillStyle=q;c.beginPath();c.moveTo(px_-4*u,py_);c.lineTo(px_+4*u,py_);c.lineTo(x+85*u,y);c.lineTo(x-85*u,y);c.fill();c.beginPath();c.ellipse(x,y,85*u,20*u,0,0,7);c.fill()}
    c.globalCompositeOperation='source-over'}
  const o=c.createLinearGradient(0,0,0,H*.2);o.addColorStop(0,'#0d0710aa');o.addColorStop(1,'#0d071000');c.fillStyle=o;c.fillRect(0,0,W,H*.2);
  if(G.eclat>0&&!CALME){c.fillStyle=`rgba(255,232,240,${G.eclat*.55})`;c.fillRect(0,0,W,H)}
}
function avance(dt){G.t+=dt;G.x+=(G.cote-G.x)*(1-Math.exp(-dt*19));G.xp+=(G.x-G.xp)*(1-Math.exp(-dt*4));if(G.eclat)G.eclat=Math.max(0,G.eclat-dt*3);
  if(G.etat=='court'){const tc=G.t-G.choc,but=vitesse()*(tc<.9?.4:1);G.vit+=(but-G.vit)*(1-Math.exp(-dt*(tc<.9?14:4)));const avant=G.cam;G.cam+=G.vit*dt;G.ecart=Math.min(6,G.ecart+dt*.32);
    G.pasVu+=dt*Math.min(6.500,2.400+G.vit*.36);if(Math.floor(G.pasVu)>G.pas){G.pas=Math.floor(G.pasVu);joue('touche',.32,.9+(G.pas%2)*.12)}
    const m=Math.floor(G.cam);if(m>G.m){G.m=m;affiche();niveau();if(m%BUTTE==0)sommet()}garnir();
    /* contact quand la rangée arrive à ses pieds ; tolérant si l'esquive est entamée */
    if(tc>1)for(let n=Math.floor(avant+.15)+1;n<=G.cam+.15;n++){const o=(G.obst.get(n)||[]).find(o=>!o.t&&Math.abs(G.x-ou(o,G))<.5);if(o){heurte(o);break}}
    G.coeur-=dt;if(G.etat=='court'&&G.ecart<4.500&&G.coeur<=0){joue('coup',.9-G.ecart*.12,.8);G.coeur=.3+G.ecart*.11}}
  else if(G.etat=='fini')G.ecart+=(.5-G.ecart)*(1-Math.exp(-dt*5))}
let tourne=false,av=0;
function boucle(t){if(!tourne)return;const dt=Math.min(.05,(t-av)/1000||0);av=t;if(!G.pause)avance(G.etat=='fini'&&$('.fin').hidden&&!CALME?dt*.3:dt);const c=cv.getContext('2d');c.setTransform(R,0,0,R,0,0);
  if(G.etat=='fini'&&!CALME){const e=Math.max(0,1-(G.t-G.tFin)*3);c.translate(Math.sin(G.t*70)*9*e,Math.cos(G.t*61)*7*e)}
  dessine(c,W,H,G);requestAnimationFrame(boucle)}

/* image de story, 1080 x 1920 */
async function carte(){try{await document.fonts.load('60px Anton')}catch(e){}
  const k=document.createElement('canvas');k.width=1080;k.height=1920;const c=k.getContext('2d');dessine(c,1080,1920,{...G,eclat:0,ecart:1.2,x:G.cote,choc:-9});
  let g=c.createLinearGradient(0,0,0,1920);g.addColorStop(0,'#0d0710f0');g.addColorStop(.3,'#0d071099');g.addColorStop(.48,'#0d071000');g.addColorStop(.8,'#0d071000');g.addColorStop(1,'#0d0710f0');c.fillStyle=g;c.fillRect(0,0,1080,1920);
  c.textAlign='center';c.lineJoin='round';const tx=(t,y,s,f='#fff4ec',p='Anton,Impact')=>{c.font=`${p[0]=='A'?400:600} ${s}px ${p},sans-serif`;c.lineWidth=s*.14;c.strokeStyle='#0d0710';c.strokeText(t,540,y);c.fillStyle=f;c.fillText(t,540,y)};
  const nb=Math.floor(G.m/BUTTE);tx('Avec '+J.nom+(REGLE?', j’ai volé':', j’ai grimpé'),330,84);tx(G.m+UNITE,570,240,'#7be06a');
  tx(nb?`soit ${nb} Butte${nb>1?'s':''}`:'sur la Butte',680,72);
  c.save();c.translate(540-6*39,712);const p=new Path2D('M12 1l3.200 7.400 8 .7-6.100 5.300 1.900 7.900L12 18.100 5 22.300l1.900-7.900L.8 9.100l8-.7z');for(let i=0;i<6;i++){c.save();c.translate(i*78,0);c.scale(3,3);c.lineWidth=2;c.strokeStyle='#0d0710';c.stroke(p);c.fillStyle=i<G.etoiles?'#fff':'#ffffff40';c.fill(p);c.restore()}c.restore();
  /* photo de cellule, posée sur la scène */
  const ph=I['prison-'+J.id];if(ph&&ph.width){c.save();c.shadowColor='#000a';c.shadowBlur=40;c.fillStyle='#fff4ec';c.fillRect(184,816,712,712);c.restore();c.drawImage(ph,196,828,688,688)}
  tx((J.elle?'Arrêtée. ':'Arrêté. ')+G.par,1614,62);tx('Fais mieux : grandtrailarnaud.fr/grimpelabutte',1696,44,'#fff4ec','Barlow');
  return k}
/* l'image est prête avant le toucher : le partage d'iOS exige une réponse immédiate */
const prepare=g=>g.image||(g.image=(async()=>{const k=await carte();return[k,await new Promise(r=>k.toBlob(r,'image/jpeg',.9))]})());
async function partager(){const [k,b]=await prepare(G);
  try{const f=new File([b],'butte-'+G.m+'.jpg',{type:'image/jpeg'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name=='AbortError')return}
  $('.image img').src=k.toDataURL('image/jpeg',.9);$('.image').hidden=false}

/* commandes */
const ouJoue=e=>!e.target.closest('button,.image,.fin,.choix,.menu');
/* Le doigt peut rester posé : chaque changement de couloir repart de l'endroit où il se trouve.
   Demi-tour : un petit mouvement suffit, mesuré depuis le point extrême. Même sens : après une pause du doigt,
   ou après un délai et une distance plus grande, pour que l'élan d'un geste ne saute pas deux couloirs. */
let doigt=null;
const pose_=(id,x,t=performance.now())=>{doigt={id,x0:x,x,t0:t,t,ref:x,sens:0,ext:x,arme:0,tc:0,H:[[t,x]],fait:false,debut:G.etat=='attente'};demarre()};
const change=(d,s,x,t)=>{d.sens=s;d.ext=x;d.tc=t;d.arme=0;d.fait=true;glisser(s)};
const bouge=(x,t=performance.now())=>{const d=doigt;if(!d)return;const g=GESTE,av=d.x;
  const fige=t-d.t>=g.pause||(d.H[0][0]<=t-g.pause&&Math.max(...d.H.map(h=>h[1]))-Math.min(...d.H.map(h=>h[1]))<=g.tremble);
  if(!d.sens){if(Math.abs(x-d.ref)>=g.premier)change(d,Math.sign(x-d.ref),x,t)}
  else{const s=d.sens;if((x-d.ext)*s>0)d.ext=x;
    if((d.ext-x)*s>=g.demiTour)change(d,-s,x,t);
    else{if(fige&&d.arme!=1){d.arme=1;d.ref=av}else if(!d.arme&&t-d.tc>=g.delai){d.arme=2;d.ref=av}
      if(d.arme&&(x-d.ref)*s>=(d.arme==1?g.apresPause:g.suite))change(d,s,x,t)}}
  d.x=x;d.t=t;d.H.push([t,x]);while(d.H.length>2&&d.H[1][0]<=t-g.pause)d.H.shift()};
const leve=(t=performance.now())=>{const d=doigt;doigt=null;if(!d||d.fait)return;const e=d.x-d.x0;if(Math.abs(e)>=8)return glisser(Math.sign(e));if(d.debut||t-d.t0>250)return;const r=cadre.getBoundingClientRect(),dx=d.x0-(r.left+r.width/2);if(Math.abs(dx)>r.width*.12)glisser(Math.sign(dx))};
const passe=()=>{if(G&&G.suite&&G.etat=='fini'&&performance.now()>G.saut)G.suite()};
E.addEventListener('touchstart',e=>{reveil();if(!$('.verdict').hidden)passe();if(!ouJoue(e))return;e.preventDefault();const t=e.changedTouches[0];pose_(t.identifier,t.clientX)},{passive:false});
E.addEventListener('touchmove',e=>{if(!e.target.closest('.image'))e.preventDefault();for(const t of e.changedTouches)if(doigt&&t.identifier==doigt.id)bouge(t.clientX)},{passive:false});
E.addEventListener('touchend',e=>{reveil();for(const t of e.changedTouches)if(doigt&&t.identifier==doigt.id)leve()});E.addEventListener('touchcancel',()=>{doigt=null});
E.addEventListener('mousedown',e=>{reveil();if(!$('.verdict').hidden)passe();if(ouJoue(e)&&e.button==0)pose_('s',e.clientX)});addEventListener('mousemove',e=>{if(doigt&&doigt.id=='s')bouge(e.clientX)});addEventListener('mouseup',()=>{if(doigt&&doigt.id=='s')leve()});
E.addEventListener('contextmenu',e=>{if(!e.target.closest('.image'))e.preventDefault()});
addEventListener('keydown',e=>{if(E.hidden)return;const c={ArrowLeft:-1,ArrowRight:1}[e.key];if(e.key=='Escape'){if(!$('.menu').hidden)reprendre();else if(tourne&&G.etat!='fini')pause();else if(!opt.sansCroix)fermer();return}if(!$('.menu').hidden)return;if(c&&!$('.choix').hidden){e.preventDefault();return montre((k+c+JOUEURS.length)%JOUEURS.length)}if(c){e.preventDefault();reveil();if(!e.repeat)glisser(c)}});
const rejoue=()=>{if(performance.now()<G.pret)return;nouvelle()};
$('.re').onclick=rejoue;$('.pa').onclick=partager;$('.ok').onclick=()=>{$('.image').hidden=true};
$('.fin').onclick=e=>{if(!e.target.closest('button'))rejoue()};
$('.bson').onclick=()=>{sonOn=!sonOn;$('.bson').setAttribute('aria-pressed',sonOn);if(sonOn)joue('coup',.7)};
/* menu : la partie est figée tant qu'il est ouvert, puis repart après 3, 2, 1 */
let compte=0;
function pause(){if(!tourne||G.etat=='fini'||!$('.choix').hidden)return;clearInterval(compte);$('.compte').hidden=true;G.pause=true;doigt=null;$('.etatM').textContent=(REGLE?G.m+' $':score(G.m))+' avec '+J.nom;$('.menu').hidden=false}
function reprendre(){$('.menu').hidden=true;if(G.etat!='court'){G.pause=false;return}const c=$('.compte'),g=G;let n=3;c.textContent=n;c.hidden=false;joue('coup',.7);clearInterval(compte);compte=setInterval(()=>{if(--n&&G===g){c.textContent=n;joue('coup',.7)}else{clearInterval(compte);c.hidden=true;g.pause=false}},550)}
const quitteMenu=()=>{clearInterval(compte);$('.compte').hidden=true;$('.menu').hidden=true};
$('.bm').onclick=()=>{joue('coup',.7);pause()};$('.reprendre').onclick=reprendre;$('.recom').onclick=()=>{joue('coup',.7);quitteMenu();nouvelle()};$('.ch2').onclick=()=>{joue('coup',.7);quitteMenu();choisir()};
$('.bx').onclick=$('.bx2').onclick=()=>fermer();
addEventListener('resize',()=>{if(tourne)taille()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&G&&G.etat=='court')pause();if(ctx&&tourne)document.hidden?ctx.suspend():ctx.resume()});
/* choix du joueur : au toucher, au glissé sur la carte ou aux flèches ; le dernier choix est retenu */
let k=0,apercu=0;
function montre(n,son=true){const d=n>=k?1:-1,j=JOUEURS[k=n],c=$('.carteJ'),i=c.querySelector('img');i.src=CARTES+j.carte;i.alt=j.nom;c.style.setProperty('--s',d);c.classList.remove('entre');void c.offsetWidth;c.classList.add('entre');
  E.querySelectorAll('.rang button').forEach((b,q)=>b.setAttribute('aria-pressed',q==n));const b=$('.go');b.textContent=j.non||'Jouer avec '+j.nom;if(j.sous){const p=document.createElement('small');p.textContent=j.sous;b.append(p)}b.disabled=!!j.non;if(son)joue(j.non?'refus':'coup',.8);if(j.id)feuilles(j)}
function choisir(){quitteMenu();tourne=false;$('.choix').hidden=false;$('.fin').hidden=true;$('.debut').hidden=true;montre(JOUEURS.indexOf(J),false);clearInterval(apercu);let f=0;const p=$('.carteJ canvas'),x=p.getContext('2d');
  apercu=setInterval(()=>{const j=JOUEURS[k],i=j.id&&I[j.id+'-dos'];x.clearRect(0,0,220,352);if(!i||!i.complete||!i.naturalWidth)return;if(!CALME)f++;const N=j.chat?7:14,w=i.width/N,h=340*(j.taille||1),l=h*w/i.height;x.drawImage(i,(f%N)*w,0,w,i.height,110-l/2,346-h*.96,l,h)},70)}
async function lancer(){const j=JOUEURS[k];if(j.non)return joue('refus');J=j;try{localStorage.setItem('butte-joueur',j.id)}catch(e){}$('.go').textContent='Chargement…';joue('boum',.7);await charge(j);cellule(j);if(E.hidden||JOUEURS[k]!=j)return;clearInterval(apercu);$('.choix').hidden=true;nouvelle();taille();if(!tourne){tourne=true;requestAnimationFrame(t=>{av=t;boucle(t)})}}
E.querySelectorAll('.rang button').forEach(b=>{b.onclick=()=>montre(+b.dataset.i)});$('.go').onclick=lancer;$('.ch').onclick=()=>{joue('coup',.7);choisir()};
{let x=null;const c=$('.carteJ');c.onpointerdown=e=>{x=e.clientX};addEventListener('pointerup',e=>{if(x===null)return;const d=e.clientX-x;x=null;if(Math.abs(d)>24)montre((k+(d<0?1:-1)+JOUEURS.length)%JOUEURS.length)});addEventListener('pointercancel',()=>{x=null})}
function ouvrir(){E.hidden=false;document.documentElement.style.overflow='hidden';nouvelle();choisir();charge()}
function fermer(){quitteMenu();tourne=false;clearInterval(apercu);E.hidden=true;document.documentElement.style.overflow='';opt.fermer&&opt.fermer(record)}
if(opt.sansCroix)$('.bx').hidden=$('.bx2').hidden=true;
return{ouvrir,fermer,charge,_:{choisir,montre,lancer,dessine:c=>dessine(c,W,H,G),get G(){return G},avance,glisser,carte,neuf:nouvelle,geste:{pose:pose_,bouge,leve}}}}
