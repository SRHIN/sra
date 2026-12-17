(function(){
  var C = window.SRA || {};
  var $ = function(s,r){return (r||document).querySelector(s)};
  var $$ = function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};

  /* mobile menu */
  var btn=$('.menu-btn'), nav=$('nav.main'), scrim=$('.scrim');
  function toggle(open){
    nav.classList.toggle('open',open); scrim.classList.toggle('show',open);
    btn.setAttribute('aria-expanded',open); document.body.style.overflow=open?'hidden':'';
  }
  if(btn){btn.addEventListener('click',function(){toggle(!nav.classList.contains('open'))});
    scrim.addEventListener('click',function(){toggle(false)});
    $$('nav.main a').forEach(function(a){a.addEventListener('click',function(){toggle(false)})});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')toggle(false)});}

  /* modal for links that are not yet supplied */
  var modal=$('#modal');
  function showModal(title,msg){
    $('#modal-title').textContent=title; $('#modal-msg').textContent=msg; modal.classList.add('show');
  }
  if(modal){modal.addEventListener('click',function(e){if(e.target===modal||e.target.hasAttribute('data-close'))modal.classList.remove('show')});}

  /* wire data-link buttons */
  $$('[data-link]').forEach(function(el){
    var key=el.getAttribute('data-link'), url=(C.links||{})[key];
    if(url){el.href=url; el.target='_blank'; el.rel='noopener';}
    else{
      el.href='#';
      el.addEventListener('click',function(e){
        e.preventDefault();
        if(key==='privacy'||key==='terms') showModal('Coming soon','The approved '+(key==='privacy'?'Privacy Policy':'Terms and Conditions')+' will be published here once supplied.');
        else if(key==='memberLogin') showModal('Member portal coming soon','The secure member login and dashboard will open here once the member portal is launched.');
        else showModal('Application link coming soon','This application form link will be added as soon as it is supplied. Please check back shortly.');
      });
    }
  });

  /* contact details */
  var ct=C.contact||{};
  var hasContact=!!(ct.email||(ct.numbers&&ct.numbers.length)), hasTesti=!!(C.testimonials&&C.testimonials.length);
  $$('[data-requires]').forEach(function(el){
    var r=el.getAttribute('data-requires');
    if((r==='memberlogin'&&!(C.links&&C.links.memberLogin))||(r==='induction'&&!(C.cohort&&C.cohort.induction))||(r==='contact'&&!hasContact)||(r==='email'&&!ct.email)||(r==='testimonials'&&!hasTesti)) el.remove();
  });
  $$('[data-contact=email]').forEach(function(el){
    if(ct.email){el.textContent=ct.email; el.href='mailto:'+ct.email;} else {(el.closest('li, .card')||el).remove();}
  });
  $$('[data-contact=numbers]').forEach(function(el){
    var nums=ct.numbers||[]; if(!nums.length){(el.closest('li, .card')||el).remove();return;}
    el.textContent='';
    nums.forEach(function(n){
      var intl=String(n).replace(/\D/g,'').replace(/^0/,'234');
      var row=document.createElement('span'); row.style.display='block';
      var call=document.createElement('a'); call.href='tel:+'+intl; call.textContent=n;
      row.appendChild(call);el.appendChild(row);
    });
  });
  var s=C.social||{};
  $$('[data-social]').forEach(function(el){var u=s[el.getAttribute('data-social')]; if(u){el.href=u;el.target='_blank';el.rel='noopener';}else el.remove();});

  /* cohort text */
  var ch=C.cohort||{};
  $$('.deadline-line').forEach(function(el){ if(!ch.deadline) el.remove(); });
  $$('[data-cohort=deadline]').forEach(function(el){el.textContent=ch.deadline||'';});
  $$('[data-cohort=induction]').forEach(function(el){ if(ch.induction) el.textContent=ch.induction; else (el.closest('span')||el).remove(); });
  $$('[data-cohort=format]').forEach(function(el){el.textContent=(C.cohort&&C.cohort.format)||'To be confirmed';});

  /* stats */
  $$('[data-stat]').forEach(function(el){var v=(C.stats||{})[el.getAttribute('data-stat')]; if(v===null||v===undefined||v===''){el.textContent='—';}else{el.textContent=v;var m=String(v).match(/^(\d+(?:\.\d+)?)(.*)$/); if(m){el.setAttribute('data-count',m[1]);el.setAttribute('data-suffix',m[2]);}}});

  /* news from news.json */
  var nl=$('#news-list'), art=$('#news-article');
  if(nl||art){
    fetch('news.json').then(function(r){return r.json()}).then(function(items){
      if(nl){
        items.forEach(function(n){
          var a=document.createElement('a'); a.className='card news-card'; a.href='news.html?id='+encodeURIComponent(n.id);
          var m=document.createElement('div'); m.className='meta'; m.textContent=[n.category,n.date].filter(Boolean).join(' · ');
          var h=document.createElement('h3'); h.textContent=n.title;
          var p=document.createElement('p'); p.textContent=n.summary;
          var d=document.createElement('span'); d.className='news-more'; d.textContent='Read more →';
          a.appendChild(m);a.appendChild(h);a.appendChild(p);a.appendChild(d);nl.appendChild(a);
        });
      }
      if(art){
        var id=new URLSearchParams(location.search).get('id'); var n=items.filter(function(x){return x.id===id})[0]||items[0];
        document.title=n.title+' | SRHIN Research Academy';
        $('#news-title').textContent=n.title; $('#news-cat').textContent=[n.category,n.date].filter(Boolean).join(' · ');
        art.innerHTML=''; (n.body||[n.summary]).forEach(function(t){var p=document.createElement('p');p.textContent=t;art.appendChild(p);});
        var cc=C.cohort||{}; if(n.cta){[['Application deadline',cc.deadline],['Induction',cc.induction]].forEach(function(x){if(!x[1])return;var p=document.createElement('p');var bb=document.createElement('b');bb.textContent=x[0]+': ';p.appendChild(bb);p.appendChild(document.createTextNode(x[1]));art.appendChild(p);});}
        if(n.cta){var b=document.createElement('a');b.className='btn btn-primary';b.href=n.cta.href;b.textContent=n.cta.label;$('#news-actions').insertBefore(b,$('#news-actions').firstChild);}
      }
    }).catch(function(){});
  }

  /* testimonials */
  var tl=$('#testimonial-list');
  if(tl && C.testimonials && C.testimonials.length){
    tl.innerHTML='';
    C.testimonials.forEach(function(t){
      var d=document.createElement('figure'); d.className='card';
      var q=document.createElement('blockquote'); q.textContent='“'+t.text+'”'; q.style.marginBottom='1rem';
      var c=document.createElement('figcaption'); c.innerHTML='<b></b><br><small></small>';
      c.querySelector('b').textContent=t.name; c.querySelector('small').textContent=t.role||'';
      d.appendChild(q);d.appendChild(c);tl.appendChild(d);
    });
  }

  /* mailto buttons: open the visitor's email app with a subject filled in */
  $$('[data-mailto]').forEach(function(el){
    if(ct.email){ el.href='mailto:'+ct.email+'?subject='+encodeURIComponent(el.getAttribute('data-mailto')); }
    else { el.remove(); }
  });

  /* auto reveal with stagger */
  $$('.section .card, .section .stat, .section .mv, .section .support, .section h2, .section .pill-list, .section .notice').forEach(function(el,i){
    el.classList.add('reveal'); var sib=Array.prototype.indexOf.call(el.parentNode.children,el); el.style.transitionDelay=(Math.min(sib,5)*0.09)+'s';
  });
  /* count-up for numeric stats */
  function countUp(el){
    var end=parseFloat(el.getAttribute('data-count')); if(isNaN(end)) return;
    var t0=null,dur=1400; function step(t){if(!t0)t0=t; var p=Math.min((t-t0)/dur,1); el.textContent=Math.round(end*(1-Math.pow(1-p,3)))+(el.getAttribute('data-suffix')||''); if(p<1)requestAnimationFrame(step);} requestAnimationFrame(step);
  }
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* reveal on scroll */
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');(function(t){setTimeout(function(){t.style.transitionDelay='0s'},1100)})(e.target);var n=e.target.querySelector&&e.target.querySelector('[data-count]'); if(n&&!reduce)countUp(n); io.unobserve(e.target)}})},{threshold:.12});
    $$('.reveal').forEach(function(el){io.observe(el)});
  } else $$('.reveal').forEach(function(el){el.classList.add('in')});
})();


/* apply page: fade hint while a benefits list has more to scroll */
(function(){
  var lists=document.querySelectorAll('.apply-card .checks');
  function upd(el){ el.classList.toggle('more', el.scrollHeight>el.clientHeight+4 && el.scrollTop+el.clientHeight<el.scrollHeight-6); }
  lists.forEach(function(el){ upd(el); el.addEventListener('scroll',function(){upd(el)},{passive:true}); });
  window.addEventListener('resize',function(){ lists.forEach(upd); });
  window.addEventListener('load',function(){ lists.forEach(upd); });
})();
