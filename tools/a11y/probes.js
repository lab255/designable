// Injected into the preview page. Return plain data so every warning can be inspected offline.
(() => {
  const css = getComputedStyle;
  const all = () => [...document.querySelectorAll('[data-able-kit], [data-able-kit] *')];
  const interactive = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true],audio[controls],video[controls],[role=button],[role=link],[role=menuitem],[role^=menuitem],[role=option],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=slider],[role=treeitem],[role=combobox],[role=spinbutton],[role=gridcell],[draggable=true]';
  const visible = el => el?.checkVisibility({ opacityProperty:true, visibilityProperty:true }) && el.getBoundingClientRect().width > 1;
  const id = el => [...el.classList].find(c => c.startsWith('able-')) || el.getAttribute('role') || el.localName;
  const round = n => Math.round(n*1000)/1000;
  const disabled = el => !!el.closest(':disabled,[data-disabled],[aria-disabled=true]');
  // A press drawn by clipping rests on an inset that reaches outside the box on every side,
  // with corners that follow its own: it hides nothing. Any other clip may hide paint.
  const clips = value => value!=='none' && !/^inset\(-[\d.]+px( round [\d.]+px)?\)$/.test(value);
  // A busy indicator is essential motion: stopping it would make "working" look like "stuck".
  // Under reduced motion it may only pulse in place, so the named pulse on those parts is allowed
  // at any length, and the keyframe check below still requires it to change opacity alone.
  const busyPulse = (el,name) => /^able-[a-z]+-breathe$/.test(name) &&
    !!el.closest?.('.able-ProgressBar,.able-ProgressCircle,.able-Spinner,.able-Button-spinner');
  // A one-pixel live region or form proxy can have large descendant ranges.
  // Require actual clipping. Names, roles and focus still go through axe and Tab.
  function clippedAway(node,stop=null) {
    for(let el=node;el && el!==stop;el=el.parentElement) {
      const style=css(el);
      if(style.clipPath==='inset(50%)' ||
         style.clip==='rect(0px, 0px, 0px, 0px)' && /absolute|fixed/.test(style.position)) return true;
    }
    return false;
  }
  // React Aria gives reading rows a tabindex for arrow navigation. Its
  // useSelectableItem adds press props even for a collection-level action.
  // Unknown widgets may delegate events, so require the RAC item signature.
  function readingRow(el) {
    return el.matches(':is([role=row],[role=listitem],li:not([role]))[data-rac][data-collection][data-key]') &&
      !el.matches('[data-react-aria-pressable],[data-pressable],[aria-selected],[data-selected],[data-selection-mode]:not([data-selection-mode=none]),[aria-checked],[href],[data-href],[aria-expanded],[data-expanded],[aria-haspopup],[popovertarget],[draggable=true],[data-allows-dragging],[onclick],[ondblclick]') &&
      !el.onclick && !el.ondblclick && !el.onpointerdown && !el.onpointerup;
  }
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
  // Only count generated boxes whose stacking and geometry we can establish.
  // A positioned, isolated host paints negative layers above its own fill
  // and below in-flow text. Resolve insets against its padding box.
  function layers(el) {
    // The selected radio paints its fill on a separate child.
    // Both siblings are positioned, so the later content paints on top.
    const indicator=el.matches('.able-Segment-button[data-selected]') &&
      el.querySelector(':scope > .able-Segment-indicator');
    const body=indicator||el;
    const host=css(body);
    if(host.position==='static') return [];
    if(indicator) {
      const label=indicator.nextElementSibling;
      if(!label?.matches('.able-Segment-content') || css(label).position==='static' ||
         host.zIndex!=='auto'||css(label).zIndex!=='auto') return [];
    } else if(host.isolation!=='isolate') return [];
    const rect=el.getBoundingClientRect();
    const origin=body.getBoundingClientRect();
    const paints=[];
    for(const pseudo of ['::before','::after']) {
      const p=css(body,pseudo);
      if(p.content==='none'||p.content==='normal'||p.display==='none'||p.visibility!=='visible'||
         p.position!=='absolute'||(indicator ? pseudo!=='::before'||p.zIndex!=='auto' : !(Number(p.zIndex)<0))||+p.opacity===0||
         [p.transform,p.translate,p.rotate,p.scale,p.maskImage,p.filter].some(v=>v!=='none')||clips(p.clipPath)||
         p.backgroundClip!=='border-box'||p.mixBlendMode!=='normal') continue;
      // Rects include CSS zoom from ancestors, computed lengths do not.
      const zoom=body.currentCSSZoom||1;
      const px=key=>zoom*parseFloat(p[key]);
      const extra=axis=>p.boxSizing==='border-box'?0:axis.reduce((n,k)=>n+px('padding'+k)+px('border'+k+'Width'),0);
      const left=origin.left+zoom*parseFloat(host.borderLeftWidth)+px('left')+px('marginLeft');
      const top=origin.top+zoom*parseFloat(host.borderTopWidth)+px('top')+px('marginTop');
      const right=left+px('width')+extra(['Left','Right']);
      const bottom=top+px('height')+extra(['Top','Bottom']);
      // Reject stripes, dots and partial decorations even on icon-only controls.
      if(!(right-left>=rect.width*.8 && bottom-top>=rect.height*.8 &&
           left<=rect.left+rect.width*.1 && top<=rect.top+rect.height*.1 &&
           right>=rect.right-rect.width*.1 && bottom>=rect.bottom-rect.height*.1)) continue;
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      let node,covered=true;
      while((node=walker.nextNode())) {
        if(!node.textContent.trim() || css(node.parentElement).visibility!=='visible') continue;
        if(clippedAway(node.parentElement,el)) continue;
        const range=new Range();
        range.selectNodeContents(node);
        for(const r of range.getClientRects()) {
          if(r.width && r.height && (r.left<left-.5||r.right>right+.5||r.top<top-.5||r.bottom>bottom+.5))
            covered=false;
        }
      }
      if(covered) paints.push(p);
    }
    return paints.sort((a,b)=>Number(a.zIndex)-Number(b.zIndex));
  }
  // A uniform hover wash is often encoded as the first gradient layer.
  // Non-uniform relief and imagery require the screenshot check.
  function wash(style,base) {
    const match=style.backgroundImage.match(/^linear-gradient\((rgba?\([^)]+\)), \1\)/);
    return match ? over(rgb(match[1]),base) : base;
  }
  // Masks can only remove ink. Use the full resolved colour even between
  // dots, under a fade and at grid intersections. An opaque descendant
  // stops bg() before this ground. A translucent one composites above it.
  const pageGround='[data-able-paint][data-able-texture]';
  function textureStyle(el) {
    const layer=el.matches('.able-Texture');
    const s=css(el,layer?null:'::before');
    if(!layer && ['none','normal'].includes(s.content)) return null;
    return s.display!=='none' && s.visibility==='visible' && +s.opacity>0 ? s : null;
  }
  function textures(mode) {
    const issues=[];
    const nodes=document.querySelectorAll(pageGround+',.able-Texture');
    for(const el of nodes) {
      const s=textureStyle(el);
      const part=el.matches('.able-Texture')?'element':'page';
      if(mode) {
        if(s) issues.push(mode+' '+part);
        continue;
      }
      if(part==='element' && el.getAttribute('aria-hidden')!=='true') issues.push('aria-hidden');
      if(!s) continue;
      if(s.pointerEvents!=='none') issues.push('pointer '+part);
      if(s.animationName!=='none'||s.transitionDuration.split(',').some(d=>parseFloat(d)>0))
        issues.push('motion '+part);
    }
    return {count:nodes.length,issues};
  }
  function bg(el) {
    if (!el) return matchMedia('(forced-colors: active) and (prefers-color-scheme: dark)').matches ? [0,0,0] : [1,1,1];
    const s=css(el), color=rgb(s.backgroundColor);
    let back=wash(s,color[3]===1 ? color.slice(0,3) : over(color,bg(el.parentElement)));
    for(const p of layers(el)) {
      const surface=wash(p,over(rgb(p.backgroundColor),back));
      back=over([...surface,Number(p.opacity)],back);
    }
    // The hero paints into a separate backdrop behind its copy.
    const ground=el.matches(pageGround)?el:el.querySelector(
      ':scope > .able-Texture, :scope > .able-Hero-backdrop > .able-Texture'
    );
    const layer=ground && textureStyle(ground);
    if(layer) back=over(rgb(layer.backgroundColor),back);
    return back;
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
  function inlineLink(t) {
    if (!t.matches('a[href]') || css(t).display!=='inline') return false;
    const parent=t.closest('p,li,blockquote,figcaption');
    return !!parent && [...parent.childNodes].some(n=>n.nodeType===3 && /\p{L}/u.test(n.textContent));
  }
  function edgeLabel(el) {
    // A passing accessible name alone is insufficient. Measure visible copy
    // or the actual icon ink and keep state-bearing edges separate.
    const essential=el.matches('input,textarea,select,[contenteditable=true],[role=textbox],[role=combobox],[role=searchbox],[role=spinbutton],[role=checkbox],[role=radio]:not(.able-Button),[role=switch],[role=slider],[role=menuitemcheckbox],[role=menuitemradio],.able-Field-control,.able-PinInput-cell,.able-Checkbox-box,.able-Radio-box,.able-Switch-track,.able-Slider-thumb,.able-Segment-button') ||
      !!el.querySelector('input,textarea,select') ||
      el.matches('[data-selected],[aria-selected=true],[aria-pressed=true],[data-checked],[aria-checked=true],[aria-current]:not([aria-current=false]),[data-invalid],[aria-invalid=true],[data-expanded]');
    const text=[el,...el.querySelectorAll('*')].filter(n=>directText(n)&&visible(n)&&
      !n.closest('.able-visually-hidden,[hidden],svg') && css(n).clipPath==='none');
    if(text.length) return {essential,label:'text',ink:Math.min(...text.map(n=>contrast(css(n).color,bg(n))))};
    const icon=[...el.querySelectorAll('svg.able-Icon')].find(visible);
    if (icon) {
      const s=css(icon);
      const color=s.stroke!=='none'?s.stroke:s.fill;
      if(color!=='none') return {essential,label:'icon',ink:contrast(color,bg(icon))};
    }
    // A busy control shows a spinner where its icon was. The arc is its ink.
    const arc=[...el.querySelectorAll('.able-ProgressCircle-value')].find(visible);
    if (arc && css(arc).stroke!=='none') return {essential,label:'icon',ink:contrast(css(arc).stroke,bg(arc))};
    return {essential};
  }
  function selectionEvidence(el) {
    if(el.matches('.able-Field-control')) {
      const input=el.querySelector('input[readonly],textarea[readonly],[aria-readonly=true]');
      if(!input) return {};
      const label=input.labels?.[0] ?? el.closest('.able-Field')?.querySelector('.able-Field-label');
      const values=[...el.querySelectorAll('.able-TagField-text')].filter(visible);
      if(input.value && visible(input)) values.push(input);
      const segments=[...el.querySelectorAll('.able-DateSegment[role=spinbutton]')].filter(visible);
      if(segments.length) {
        if(!segments.every(n=>n.matches('[aria-readonly=true][aria-valuenow]:not([data-placeholder])') && n.textContent.trim()))
          return {readonlyInk:0};
        values.push(...segments);
      }
      const readonlyInk=visible(label)&&label.textContent.trim()&&values.length ?
        Math.min(...[label,...values].map(n=>contrast(css(n).color,bg(n)))):0;
      return {readonlyInk};
    }
    if(!el.matches('[data-selected],[aria-selected=true]')) return {};
    const calendar=el.closest('.able-RangeCalendar');
    if(calendar && el.matches('.able-Calendar-cell')) {
      const day=el.querySelector('.able-Calendar-day');
      const end=el.matches('[data-selection-start],[data-selection-end]');
      const ordinary=calendar.querySelector('.able-Calendar-cell:not([data-selected],[data-disabled],[data-today],[data-outside-month],[data-unavailable]) .able-Calendar-day');
      const distinct=visible(day) && css(day).color!==css(ordinary??calendar).color;
      const both=['start','end'].every(k=>visible(calendar.querySelector('[data-selection-'+k+']')));
      return {range:{end,marked:!!el.closest('[aria-selected=true]'),
        contrast:visible(day)?ratio(bg(day),bg(el.parentElement)):0,
        ink:visible(day)?contrast(css(day).color,bg(day)):0,distinct,both}};
    }
    if(!el.matches('.able-ListItem,.able-ListBoxItem,.able-Tree-item,.able-MenuItem,.able-Table-row,.able-DataGrid-table [role=row]')) return {};
    const mark=el.querySelector('.able-ListItem-mark svg,.able-Table-mark svg,.able-ListBoxItem-check,.able-ListBoxItem-box svg,.able-MenuItem-box svg,.able-MenuItem-mark svg,.able-Tree-line > span > svg,.able-Checkbox-button[data-selected] .able-Checkbox-mark');
    const path=mark?.querySelector('path')??mark;
    if(!visible(mark)||!path||css(path).stroke==='none') return {};
    return {checkInk:contrast(css(path).stroke,bg(mark))};
  }
  // Adjacent selected items share one perimeter. Walk DOM siblings only:
  // section boundaries and unselected neighbours always end a run.
  function selectionRun(first,seen) {
    const type=['able-ListItem','able-Table-row','react-aria-Row','able-MenuItem','able-ListBoxItem','able-Tree-item','able-Calendar-cell']
      .find(name=>first.classList.contains(name));
    const calendar=type==='able-Calendar-cell';
    if(!type || (type==='react-aria-Row'&&!first.closest('.able-DataGrid')) || !first.matches('[data-selected],[aria-selected=true]') ||
       (calendar && !first.closest('.able-RangeCalendar'))) return null;
    const horizontal=calendar || first.parentElement.matches('.able-ListBox[data-orientation=horizontal]');
    const selected=node=>{
      const item=calendar?node?.querySelector(':scope > .able-Calendar-cell'):node;
      return item?.matches('.'+type+':is([data-selected],[aria-selected=true])') && visible(item) ? item:null;
    };
    const box=el=>calendar?el.parentElement:el;
    const items=[];
    for(let el=first;el;el=selected(box(el).nextElementSibling)) {
      seen.add(el);
      items.push(el);
    }
    const sides=horizontal?['BlockStart','BlockEnd']:['InlineStart','InlineEnd'];
    const ends=horizontal?['InlineStart','InlineEnd']:['BlockStart','BlockEnd'];
    const hairline=parseFloat(css(first).getPropertyValue('--able-stroke-hairline'))||1;
    const problems=[];
    let minimum=21,previous;
    for(const [i,el] of items.entries()) {
      if(calendar && el.querySelector('.able-Calendar-day')) {
        const {range}=selectionEvidence(el);
        if(!range.marked || range.end && range.contrast<3) problems.push(i+' range selection');
      }
      const p=css(el,calendar?'::before':'::after');
      const rect=el.getBoundingClientRect();
      const rtl=horizontal && css(el).direction==='rtl';
      const start=horizontal?(rtl?-rect.right:rect.left):rect.top;
      const end=horizontal?(rtl?-rect.left:rect.right):rect.bottom;
      const startInset=parseFloat(p['inset'+ends[0]]);
      const endInset=parseFloat(p['inset'+ends[1]]);
      const cross=horizontal?rect.top:rect.left;
      const span=horizontal?rect.height:rect.width;
      const width=parseFloat(p.width)+(p.boxSizing==='border-box'?0:parseFloat(p.borderLeftWidth)+parseFloat(p.borderRightWidth));
      const height=parseFloat(p.height)+(p.boxSizing==='border-box'?0:parseFloat(p.borderTopWidth)+parseFloat(p.borderBottomWidth));
      if(p.content==='none'||p.display==='none'||p.visibility!=='visible'||p.position!=='absolute'||
         p.transform!=='none'||p.clipPath!=='none'||p.maskImage!=='none'||
         !(width>=rect.width-.5 && height>=rect.height-.5)||
         [...sides,...ends].some(k=>!(Math.abs(parseFloat(p['inset'+k]))<=hairline+.01)))
        problems.push(i+' geometry');
      if(previous && (start+startInset-previous.end>hairline+.01 ||
         Math.abs(cross-previous.cross)>.5 || Math.abs(span-previous.span)>.5)) problems.push(i+' gap');
      previous={cross,span,end:end-endInset};
      const required=[...sides];
      const cell=box(el);
      const row=cell.parentElement;
      const fromPrevious=calendar && !cell.previousElementSibling && !el.hasAttribute('data-selection-start') &&
        selected(row.previousElementSibling?.lastElementChild);
      const toNext=calendar && !cell.nextElementSibling && !el.hasAttribute('data-selection-end') &&
        selected(row.nextElementSibling?.firstElementChild);
      if(!i && !fromPrevious) required.push(ends[0]);
      if(i===items.length-1 && !toNext) required.push(ends[1]);
      const surface=bg(el.parentElement), tint=bg(el);
      for(const side of required) {
        const [r,g,b,a]=rgb(p['border'+side+'Color']);
        const ink=over([r,g,b,a*Number(p.opacity)],tint);
        const score=parseFloat(p['border'+side+'Width'])>0 ?
          Math.min(ratio(ink,tint),ratio(ink,surface)):1;
        minimum=Math.min(minimum,score);
        if(score<3) problems.push(i+' '+side+' '+score);
      }
    }
    return {length:items.length,problems,ratio:minimum};
  }
  function inspect(forced=false) {
    const targets=[], text=[], motion=[], boundaries=[], geometry=[];
    if (!forced) for(const a of document.getAnimations()) {
      const target=a.effect?.target;
      if(!target?.closest?.('[data-able-kit]')) continue;
      const seconds=a.effect.getComputedTiming().activeDuration/1000;
      const fade=a.effect.getKeyframes().every(frame=>Object.keys(frame).every(k=>
        ['opacity','offset','computedOffset','easing','composite'].includes(k)));
      if(fade && busyPulse(target,a.animationName||'')) continue;
      if(seconds>(fade ? .2 : .001)) motion.push({id:id(target),name:a.animationName||a.transitionProperty||'web-animation',seconds:String(seconds)});
    }
    const seen = new Set();
    const joined = new WeakSet();
    for (const el of all()) {
      const s=css(el);
      // Programmatic return anchors and non-sortable column labels can have
      // a tabindex for keyboard navigation without offering a pointer action.
      const passive=el.matches(':is(h1,h2,h3,h4,h5,h6,[role=heading])[tabindex="-1"]:not([role=button],[onclick],[data-pressable]),[role=columnheader]:not([aria-sort],[data-pressable],[onclick])');
      const dateField=el.matches('.able-Field-control:is(.able-DateInput,.able-DatePicker-control)');
      const hiddenDate=el.matches('input:is([type=date],[type=time],[type=datetime-local])[tabindex="-1"]') &&
        el.closest('[aria-hidden=true]') && clippedAway(el);
      if (!hiddenDate && !passive && (dateField || el.matches(interactive)) && !el.closest('[inert],select[aria-hidden=true], [aria-hidden=true] select') && !el.matches('[role=status],[role=region],[role=tabpanel],[role=dialog],[role=alertdialog]')) {
        const t=proxy(el);
        if (visible(t) && !seen.has(t)) {
          seen.add(t);
          if (!readingRow(t)) {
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
            const datePart=t.matches('.able-Field-control :is(.able-DateSegment,.able-DateTextInput-input)');
            // HelpTip expands asymmetrically when an adjacent field limits its reach.
            let y=r.top+r.height/2;
            if(t.matches('.able-HelpTip')) {
              const tip=css(t,'::before');
              if(tip.content!=='none' && tip.pointerEvents!=='none' && Number.isFinite(parseFloat(tip.top)))
                y=r.top+t.clientTop+parseFloat(tip.top)+h/2;
            }
            geometry.push({node:t,x:r.left+r.width/2,y,w,h});
            targets.push({id:id(t),datePart, name:t.getAttribute('aria-label')||t.innerText?.slice(0,60), disabled:disabled(el),
              box:[round(r.width),round(r.height)], w:round(w),h:round(h),kit, aa:Math.min(w,h)>=24,
              embedded:t.matches('.able-Field-control :is(button,[role=button]),.able-TagField-control :is(.able-Tag,.able-Field-input)'),inlineLink:inlineLink(t), kitOK:Math.min(w,h)>=kit, ink:t.matches('.able-Slider-thumb') ? ratio(bg(t),bg(t.parentElement)) :
                contrast(css(t).color,bg(t))});
          }
        }
      }
      if (!visible(el)) continue;
      // Composite surfaces and column headings are not the controls they contain.
      // Keep their focus, target, text and child controls in the audit.
      const selected=el.matches('[data-selected],[aria-selected=true],[aria-current]:not([aria-current=false])');
      const container=!selected && el.matches('.able-DataGrid-table[role=grid],.able-List[role=grid],.able-Sidebar:not(button,a,input,[role=button]),.able-CommandPalette-preview[role=group],[role=columnheader]');
      if (!container && !joined.has(el) && (seen.has(el)||el.matches('.able-Segment-button[data-selected],.able-Field-control,.able-PinInput-cell,.able-Checkbox-box,.able-Radio-box,.able-Switch-track,.able-Slider-thumb'))) {
        const back=bg(el.parentElement), fill=bg(el);
        const paints=[s,...layers(el)];
        // A selection stroke may be painted above the content. Its border
        // can identify the state, but its background never counts as ink backing.
        if(el.matches('[data-selected],[aria-selected=true]')) {
          for(const pseudo of ['::before','::after']) {
            const p=css(el,pseudo);
            if(p.content!=='none' && p.position==='absolute' && p.visibility==='visible' &&
               +p.opacity===1 && ['left','right','top','bottom'].every(k=>parseFloat(p[k])===0) &&
               p.transform==='none' && !clips(p.clipPath) && p.maskImage==='none' &&
               parseFloat(p.width)>=el.clientWidth*.8 && parseFloat(p.height)>=el.clientHeight*.8)
              paints.push(p);
          }
        }
        const edge=paints.findLast(p=>parseFloat(p.borderTopWidth) && rgb(p.borderTopColor)[3]);
        const border=edge ? ratio(over(rgb(edge.borderTopColor),fill),back) : null;
        const shadow=paints.findLast(p=>p.boxShadow.includes('inset'))?.boxShadow.match(/rgba?\([^)]+\)/)?.[0];
        const kit=el.closest('[data-able-kit]');
        const outline=el.matches('[data-focus-visible]:not([data-selected],[aria-selected=true],[aria-checked=true],[aria-pressed=true])') &&
          !edge && s.outlineStyle!=='none' && parseFloat(s.outlineWidth)>0
          ? contrast(s.outlineColor,parseFloat(s.outlineOffset)<0?fill:back):null;
        const high=matchMedia('(prefers-contrast: more)').matches ||
          kit?.matches('[data-able-contrast=high],[data-able-language=technical][data-able-purpose=machine]');
        const run=high?selectionRun(el,joined):null;
        const embedded=el.matches('.able-Field-control :is(.able-Tag:not([data-selection-mode]),.able-Field-button,.able-Tag-remove)');
        const ghostRest=el.matches('.able-Button[data-variant=ghost]:not([data-hovered],[data-pressed],[data-selected])');
        const row=el.matches('.able-ListItem,.able-Table-row,.able-SidebarItem,.able-DataGrid-table [role=row]');
        const restingRow=row&&!selected&&!el.matches('[data-hovered],[data-pressed],[data-invalid],[aria-expanded],[aria-checked=true]') &&
          !rgb(s.backgroundColor)[3] && !layers(el).length && !shadow &&
          !['Left','Right','Bottom'].some(side=>parseFloat(s['border'+side+'Width'])&&rgb(s['border'+side+'Color'])[3]);
        const peers=el.matches('.able-SidebarItem[aria-current=page]') ?
          [...el.parentElement.querySelectorAll(':scope > .able-SidebarItem:not([aria-current])')].filter(visible):[];
        const heavier=peers.length>0 && peers.every(n=>Number(s.fontWeight)>Number(css(n).fontWeight));
        const selectedToggle=el.matches('.able-Button:is([role=radio],.able-ToggleButton):is([aria-checked=true],[aria-pressed=true],[data-selected])');
        const requiresEdge=selectedToggle || high && (row&&selected || el.matches('.able-Button:is([data-variant=solid],[data-variant=soft],[data-variant=outline]),.able-Button[data-variant=ghost]:is([data-hovered],[data-pressed])'));
        if(!restingRow) boundaries.push({id:id(el),disabled:disabled(el),requiresEdge,heavier,border,fill:ratio(fill,back),high,outline,run,embedded,ghostRest,
          ...edgeLabel(el),...selectionEvidence(el),
          inset:shadow && rgb(shadow)[3] ? contrast(shadow,back) : null});
      }
      if (forced) continue;
      const placeholder=el.matches(':placeholder-shown');
      if (directText(el)||el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=hidden]),textarea') && (el.value||placeholder)) {
        const color=placeholder ? css(el,'::placeholder').color : s.color;
        const size=parseFloat(s.fontSize);
        const seriesMark=el.matches('.able-Chart-point > span,:is(.able-Chart,.able-ChartGrid-key,.able-Chart-chip) span[aria-hidden=true]') &&
          /^[●■▲◆✚✳]$/u.test(el.textContent.trim());
        text.push({id:seriesMark?'series-mark':id(el),disabled:disabled(el),sample:(placeholder?el.placeholder:el.value||el.textContent)?.trim().slice(0,50),
          color, ratio:contrast(color,bg(el)), min:seriesMark || size>=24 || (size>=18.667 && +s.fontWeight>=700) ? 3 : 4.5});
      }
      for (const style of [s,css(el,'::before'),css(el,'::after')]) {
        if (style!==s && style.content==='none') continue;
        for(const type of ['transition','animation']) {
          const names=style[type==='animation'?'animationName':'transitionProperty'].split(', ');
          const durations=style[type+'Duration'].split(', ');
          names.forEach((name,i)=>{
            const seconds=parseFloat(durations[i%durations.length]);
            if(name!=='none' && !busyPulse(el,name) && seconds>(name==='opacity' ? .2 : .001)) motion.push({id:id(el),name,seconds});
          });
        }
      }
    }
    // A shorter tip still needs an independent hit area. Check all targets,
    // including controls below a label, without counting the same action twice.
    for(const [i,tip] of geometry.entries()) {
      if(!tip.node.matches('.able-HelpTip') || targets[i].disabled) continue;
      const clash=geometry.find((other,j)=>{
        if(i===j||targets[j].disabled||other.node.contains(tip.node)||tip.node.contains(other.node)) return false;
        const intersects=(x,y,w,h)=>Math.abs(tip.x-x)<(tip.w+w)/2-.01 &&
          Math.abs(tip.y-y)<(tip.h+h)/2-.01;
        if(!intersects(other.x,other.y,other.w,other.h)) return false;
        // End controls span the row, but column two belongs to the tip.
        // Check the actual title and indicator and sample pointer ownership.
        if(other.node.parentElement!==tip.node.parentElement ||
          !css(other.node).gridTemplateColumns.startsWith('subgrid') ||
          css(tip.node).gridColumnStart!=='2') return true;
        const parts=[...other.node.children].filter(n=>['1','4'].includes(css(n).gridColumnStart));
        if(parts.length!==2 || parts.some(n=>{
          const r=n.getBoundingClientRect();
          return intersects(r.left+r.width/2,r.top+r.height/2,r.width,r.height);
        })) return true;
        for(const x of [tip.x-tip.w/2+1,tip.x,tip.x+tip.w/2-1])
          for(const y of [tip.y-tip.h/2+1,tip.y,tip.y+tip.h/2-1]) {
            const hit=document.elementFromPoint(x,y);
            if(hit && other.node.contains(hit)) return true;
          }
        return false;
      });
      if(clash) targets[i].overlap=id(clash.node);
    }
    // WCAG 2.5.8 spacing. A 24px circle around a small date segment must
    // clear both neighbouring targets and circles around other small targets.
    // The enclosing field represents the same input, not a competing action.
    targets.forEach((target,i)=>{
      const {node,x,y}=geometry[i];
      if(target.aa||!target.datePart||!node.matches('.able-DateSegment')) return;
      const field=node.closest('.able-Field-control');
      target.spaced=geometry.every((other,j)=>{
        if(j===i||targets[j].disabled||other.node===field) return true;
        const dx=Math.abs(other.x-x),dy=Math.abs(other.y-y);
        if(!targets[j].aa && Math.hypot(dx,dy)<24) return false;
        return Math.hypot(Math.max(0,dx-other.w/2),Math.max(0,dy-other.h/2))>=12;
      });
    });
    return {targets,text,boundaries,motion};
  }
  function layout() {
    const clip=[], overlap=[], lines=[];
    // Range rectangles include font leading. For a candidate collision on
    // single-line text, check the ink extents using the actual glyphs.
    function inkRect(el,node,r) {
      const s=css(el);
      if (s.writingMode!=='horizontal-tb'||s.textTransform!=='none'||s.transform!=='none') return r;
      canvas.font=s.fontStyle+' '+s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
      const m=canvas.measureText(node.textContent);
      if(Math.abs(m.fontBoundingBoxAscent+m.fontBoundingBoxDescent-r.height)>2) return r;
      const baseline=r.top+m.fontBoundingBoxAscent;
      return {top:baseline-m.actualBoundingBoxAscent,bottom:baseline+m.actualBoundingBoxDescent};
    }
    const sticky=new WeakMap();
    function stickyParent(el) {
      if(!el) return null;
      if(!sticky.has(el)) sticky.set(el,css(el).position==='sticky'?el:stickyParent(el.parentElement));
      return sticky.get(el);
    }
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
    const clipped=new WeakMap();
    function concealed(el) {
      if(!el) return false;
      if(!clipped.has(el)) clipped.set(el,clippedAway(el,el.parentElement)||concealed(el.parentElement));
      return clipped.get(el);
    }
    for (const el of all().filter(el=>visible(el)&&!el.closest('[inert],[aria-hidden=true]')&&!concealed(el))) {
      const s=css(el);
      if ((/hidden|clip/.test(s.overflowX) && el.scrollWidth>el.clientWidth+1 ||
           /hidden|clip/.test(s.overflowY) && el.scrollHeight>el.clientHeight+1) && el.textContent.trim() && el.clientWidth)
        clip.push(id(el));
      for (const n of el.childNodes) {
        if(n.nodeType!==3||!n.textContent.trim()) continue;
        const range=new Range();
        range.selectNodeContents(n);
        const rects=range.getClientRects();
        for (const r of rects) {
          if(r.width<2) continue;
          const port=scrollport(el);
          for(const other of lines) {
            const b=other.r;
            if(port!==other.port &&
               Math.min(r.bottom,b.bottom,port?.bottom??Infinity,other.port?.bottom??Infinity) -
               Math.max(r.top,b.top,port?.top??-Infinity,other.port?.top??-Infinity)<=3) continue;
            if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>2 &&
               Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>3 && other.el!==el) {
              if(stickyParent(other.el)!==stickyParent(el)) continue;
              const ink=rects.length===1?inkRect(el,n,r):r;
              const prev=other.single?inkRect(other.el,other.node,b):b;
              if(Math.min(ink.bottom,prev.bottom)>Math.max(ink.top,prev.top))
                overlap.push(id(other.el)+'/'+id(el));
            }
          }
          lines.push({el,r,port,node:n,single:rects.length===1});
        }
      }
    }
    return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),clip,overlap,
      sticky:lines.some(line=>stickyParent(line.el))};
  }
  // Hit-test an actual destination rather than incidental content scrolled
  // beneath navigation. A tall article's first heading identifies the landing.
  function stickyCover(node) {
    if(!node || node===document.body) return null;
    const target=proxy(node);
    const r=target.getBoundingClientRect();
    let blocker;
    for(const y of [.1,.5,.9]) for(const x of [.15,.5,.85]) {
      const hit=document.elementFromPoint(r.left+r.width*x,r.top+r.height*y);
      if(!hit) continue;
      if(target.contains(hit)||hit.contains(target)) return null;
      for(let n=hit;n;n=n.parentElement) if(['sticky','fixed'].includes(css(n).position)) blocker=n;
    }
    return blocker ? id(target)+' under '+id(blocker) : null;
  }
  function hashCover() {
    const hash=document.querySelector(':target');
    if(!hash) return null;
    const heading=hash.querySelector('h1,h2,h3,h4,h5,h6');
    hash.scrollIntoView({block:'start',behavior:'instant'});
    return stickyCover(heading||hash);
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
    // The first keyboard frame can still have the initial zero opacity
    // of a permalink that reveals on focus. Only settle short fades.
    for(const animation of t.getAnimations()) {
      if(animation instanceof CSSTransition && animation.transitionProperty==='opacity' &&
         animation.effect.getComputedTiming().endTime<=200) animation.finish();
    }
    const ring=nodes.find(n=>visible(n)&&!['none','hidden'].includes(css(n).outlineStyle)&&parseFloat(css(n).outlineWidth)>0 && !n.matches('input[type=checkbox],input[type=radio],input[type=range]'));
    const box=(ring||t).getBoundingClientRect();
    // A separator can have a central resize button. Sample both ends too.
    const hits=[.5,.15,.85].flatMap(y=>[.15,.5,.85].map(x=>
      document.elementFromPoint(box.left+x*box.width,box.top+y*box.height)));
    const result={id:id(t),name:t.getAttribute('aria-label')||t.innerText?.slice(0,60),ring:ring?id(ring):null,obscured:!hits.some(n=>n && ((ring||t).contains(n)||n.contains(t)||n===el))};
    result.stickyCover=stickyCover(el);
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
      result.color='rgb('+bg(t).map(v=>Math.round(v*255)).join(', ')+')';
      result.ratio=ratio(bg(t),bg(t.parentElement));
      result.textRatio=contrast(css(t).color,bg(t));
    }
    return result;
  }
  // Capture the post-play stop before changing the viewport or text metrics.
  function openingFocus() {
    const el=document.activeElement;
    const marked=el.closest('[data-focus-visible]');
    if (!marked && ['pointerdown','mousedown'].includes(window.auditInput) &&
        (el.matches('[data-rac][data-focused]') || (el.matches('input[type=radio],input[type=checkbox]') &&
        proxy(el)!==el))) return null;
    return marked || el.matches(':focus-visible') ? focus(true) : null;
  }
  async function tabFocus(reset) {
    // React Aria may scroll a newly focused row on the next frame.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return focus(reset);
  }
  window.probes={textures,inspect,layout,focus,tabFocus,openingFocus,stickyCover,hashCover};
})();
