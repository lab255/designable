// Injected into the preview page. Return plain data so every warning can be inspected offline.
(() => {
  const css = getComputedStyle;
  const all = () => [...document.querySelectorAll('[data-able-kit], [data-able-kit] *')];
  const interactive = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true],audio[controls],video[controls],[role=button],[role=link],[role=menuitem],[role^=menuitem],[role=option],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=slider],[role=treeitem],[role=combobox],[role=spinbutton],[role=gridcell],[draggable=true]';
  const visible = el => el?.checkVisibility({ opacityProperty:true, visibilityProperty:true }) && el.getBoundingClientRect().width > 1;
  const id = el => [...el.classList].find(c => c.startsWith('able-')) || el.getAttribute('role') || el.localName;
  const round = n => Math.round(n*1000)/1000;
  const disabled = el => !!el.closest(':disabled,[data-disabled],[aria-disabled=true]');
  function proxy(el) {
    if (el.matches('.able-PinInput-input')) return el.closest('.able-PinInput-control');
    if (el.matches('input[type=radio],input[type=checkbox],input[type=range]'))
      return el.closest('label,.able-Slider-thumb') || el;
    return el;
  }
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently:true });
  const palette = new Map();
  function rgb(color) {
    if (!palette.has(color)) {
      canvas.clearRect(0,0,1,1);
      canvas.fillStyle = color;
      canvas.fillRect(0,0,1,1);
      palette.set(color, [...canvas.getImageData(0,0,1,1).data].map(n=>n/255));
    }
    return palette.get(color);
  }
  const over = (a,b) => b.map((n,i)=>n*(1-a[3])+a[i]*a[3]);
  function bg(el) {
    if (!el) return matchMedia('(forced-colors: active) and (prefers-color-scheme: dark)').matches ? [0,0,0] : [1,1,1];
    const color = rgb(css(el).backgroundColor);
    return color[3] === 1 ? color.slice(0,3) : over(color,bg(el.parentElement));
  }
  function luminance(color) {
    const [r,g,b] = color.map(n => n <= .04045 ? n/12.92 : ((n+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  }
  function ratio(a,b) {
    const x = luminance(a), y = luminance(b);
    return round((Math.max(x,y)+.05)/(Math.min(x,y)+.05));
  }
  const contrast = (color,back) => ratio(over(rgb(color),back),back);
  const directText = el => [...el.childNodes].some(n=>n.nodeType===3 && n.textContent.trim());
  function inspect(forced=false) {
    const targets=[], text=[], motion=[], boundaries=[];
    if (!forced) for(const a of document.getAnimations()) {
      const target=a.effect?.target;
      if(!target?.closest?.('[data-able-kit]')) continue;
      const seconds=a.effect.getComputedTiming().activeDuration/1000;
      const fade=a.effect.getKeyframes().every(frame=>Object.keys(frame).every(k=>
        ['opacity','offset','computedOffset','easing','composite'].includes(k)));
      if(seconds>(fade ? .2 : .001)) motion.push({id:id(target),name:a.animationName||a.transitionProperty||'web-animation',seconds:String(seconds)});
    }
    const seen = new Set();
    for (const el of all()) {
      const s=css(el);
      if (el.matches(interactive) && !el.closest('[inert],select[aria-hidden=true], [aria-hidden=true] select') && !el.matches('[role=status],[role=region],[role=tabpanel],[role=dialog],[role=alertdialog]')) {
        const t=proxy(el);
        if (visible(t) && !seen.has(t)) {
          seen.add(t);
          const r=t.getBoundingClientRect();
          let w=r.width,h=r.height;
          for (const part of [t,t.querySelector('.able-Checkbox-box,.able-Radio-box')].filter(Boolean)) {
            for (const pseudo of ['::before','::after']) {
              const p=css(part,pseudo);
              if (p.content==='none'||p.position!=='absolute'||p.pointerEvents==='none') continue;
              w=Math.max(w,parseFloat(p.width)||0);
              h=Math.max(h,parseFloat(p.height)||0);
            }
          }
          const kit=parseFloat(css(t).getPropertyValue('--able-hit-target'));
          targets.push({id:id(t), name:t.getAttribute('aria-label')||t.innerText?.slice(0,60), disabled:disabled(el),
            box:[round(r.width),round(r.height)], w:round(w),h:round(h),kit, aa:Math.min(w,h)>=24,
            kitOK:Math.min(w,h)>=kit, ink:t.matches('.able-Slider-thumb') ? ratio(bg(t),bg(t.parentElement)) :
              contrast(css(t).color,bg(t.querySelector('.able-Segment-indicator')||t))});
        }
      }
      if (!visible(el)) continue;
      if (seen.has(el)||el.matches('.able-Field-control,.able-PinInput-cell,.able-Checkbox-box,.able-Radio-box,.able-Switch-track,.able-Slider-thumb')) {
        const back=bg(el.parentElement), fill=bg(el);
        const border=parseFloat(s.borderTopWidth) ? ratio(over(rgb(s.borderTopColor),fill),back) : null;
        const shadow=s.boxShadow.match(/rgba?\([^)]+\)/)?.[0];
        boundaries.push({id:id(el),disabled:disabled(el),border,fill:ratio(fill,back),
          inset:shadow && s.boxShadow.includes('inset') ? contrast(shadow,back) : null});
      }
      if (forced) continue;
      const placeholder=el.matches(':placeholder-shown');
      if (directText(el)||el.matches('input,textarea') && (el.value||placeholder)) {
        const color=placeholder ? css(el,'::placeholder').color : s.color;
        const size=parseFloat(s.fontSize);
        text.push({id:id(el),disabled:disabled(el),sample:(placeholder?el.placeholder:el.value||el.textContent)?.trim().slice(0,50),
          color, ratio:contrast(color,bg(el)), min:size>=24 || (size>=18.667 && +s.fontWeight>=700) ? 3 : 4.5});
      }
      for (const style of [s,css(el,'::before'),css(el,'::after')]) {
        if (style!==s && style.content==='none') continue;
        for(const type of ['transition','animation']) {
          const names=style[type==='animation'?'animationName':'transitionProperty'].split(', ');
          const durations=style[type+'Duration'].split(', ');
          names.forEach((name,i)=>{
            const seconds=parseFloat(durations[i%durations.length]);
            if(name!=='none' && seconds>(name==='opacity' ? .2 : .001)) motion.push({id:id(el),name,seconds});
          });
        }
      }
    }
    return {targets,text,boundaries,motion};
  }
  function layout() {
    const clip=[], overlap=[], lines=[];
    // Ranges extend beyond scrollports. A line below a scrollport cannot
    // collide with the footer outside it. Still compare all lines within it,
    // including those the reader will see after scrolling.
    const scrollports=new WeakMap();
    function scrollport(el) {
      if (!el || el===document.body) return null;
      if (scrollports.has(el)) return scrollports.get(el);
      const port=/auto|scroll/.test(css(el).overflowY) && el.scrollHeight>el.clientHeight
        ? el.getBoundingClientRect() : scrollport(el.parentElement);
      scrollports.set(el,port);
      return port;
    }
    for (const el of all().filter(el=>visible(el)&&!el.closest('[inert],[aria-hidden=true]'))) {
      const s=css(el);
      if ((/hidden|clip/.test(s.overflowX) && el.scrollWidth>el.clientWidth+1 ||
           /hidden|clip/.test(s.overflowY) && el.scrollHeight>el.clientHeight+1) && el.textContent.trim() && el.clientWidth)
        clip.push(id(el));
      for (const n of el.childNodes) {
        if(n.nodeType!==3||!n.textContent.trim()) continue;
        const range=new Range();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          if(r.width<2) continue;
          const port=scrollport(el);
          for(const other of lines) {
            const b=other.r;
            if(port!==other.port &&
               Math.min(r.bottom,b.bottom,port?.bottom??Infinity,other.port?.bottom??Infinity) -
               Math.max(r.top,b.top,port?.top??-Infinity,other.port?.top??-Infinity)<=3) continue;
            if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>2 &&
               Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>3 && other.el!==el)
              overlap.push(id(other.el)+'/'+id(el));
          }
          lines.push({el,r,port});
        }
      }
    }
    return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),clip,overlap};
  }
  let visited=new Set();
  function focus(reset) {
    if(reset) visited=new Set();
    const el=document.activeElement;
    if(el===document.body || visited.has(el)) return null;
    visited.add(el);
    const t=proxy(el)||el;
    const nodes=[t,...t.querySelectorAll('*')];
    for(let a=t.parentElement;a&&a!==document.body;a=a.parentElement) nodes.push(a);
    const ring=nodes.find(n=>visible(n)&&parseFloat(css(n).outlineWidth)>0 && !n.matches('input[type=checkbox],input[type=radio],input[type=range]'));
    const box=(ring||t).getBoundingClientRect();
    const hits=[.15,.5,.85].map(x=>document.elementFromPoint(box.left+x*box.width,box.top+box.height/2));
    const result={id:id(t),name:t.getAttribute('aria-label')||t.innerText?.slice(0,60),ring:ring?id(ring):null,obscured:!hits.some(n=>n && ((ring||t).contains(n)||n.contains(t)||n===el))};
    if(ring) {
      for(const animation of ring.getAnimations()) {
        if(animation instanceof CSSTransition && animation.transitionProperty==='outline-color') animation.finish();
      }
      const s=css(ring);
      result.ratio=contrast(s.outlineColor, bg(parseFloat(s.outlineOffset)<0?ring:ring.parentElement));
      result.color=s.outlineColor;
    }
    if (t.matches('.able-DateSegment[data-focused]') && !(ring === t && t.hasAttribute('data-readonly'))) {
      // Editable segments invert the fill. Read-only segments can have their own outline.
      result.ring='segment fill';
      result.color=css(t).backgroundColor;
      result.ratio=ratio(bg(t),bg(t.parentElement));
      result.textRatio=contrast(css(t).color,bg(t));
    }
    return result;
  }
  // Capture the post-play stop before changing the viewport or text metrics.
  const openingFocus = () => document.activeElement.matches(':focus-visible,[data-focus-visible]')
    ? focus(true) : null;
  window.probes={inspect,layout,focus,openingFocus};
})();
