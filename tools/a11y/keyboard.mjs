// Independent browser-key walks. Keep intermediate trees for human review, including popovers.
import { withBook } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [, , book, out='.cache/a11y/keys'] = process.argv;
const walks = {
  menu: 'Tab ArrowDown ArrowDown ArrowRight | ArrowLeft Escape',
  combobox: 'Tab f r ArrowDown | Enter ArrowDown Escape',
  listbox: 'Tab ArrowDown End o Enter',
  tabs: 'Tab ArrowRight | Tab',
  'tabs--manual':'Tab ArrowRight | Enter',
  dialog: 'Tab Enter | Tab Shift+Tab Escape',
  alertdialog:'Tab Enter | Escape',
  table:'Tab ArrowRight ArrowUp ArrowUp ArrowRight Enter',
  tree:'Tab ArrowLeft ArrowRight | ArrowDown ArrowLeft Home a ArrowUp ArrowDown Enter',
  'tree--reorder-locations':'Tab ArrowRight | Enter ArrowDown | Enter',
  datagrid:'Tab Tab Space ArrowDown ArrowRight',
  slider:'Tab ArrowRight End Home PageUp',
  switch:'Tab Space',
  disclosure:'Tab Enter Tab',
  toolbar:'Tab ArrowRight',
  toast:'Tab Enter | Tab Tab Enter',
  'tag--removable':'Tab Backspace',
  'form--validation':'Tab Tab a Enter | A Tab End @ e . c o m Enter',
  'machine-holdtoconfirm':'Tab Enter | Tab Escape',
  'machine-armedaction':'Tab Enter | Escape',
};
mkdirSync(out,{recursive:true});
await withBook(book,async({stories,context,open})=>{
  const page=await context.newPage();
  for(const [widget,keys] of Object.entries(walks)) {
    const id=stories.find(id=>id.endsWith('-'+widget+(widget.includes('--')?'':'--default'))) ||
      (widget.startsWith('machine-') ? widget+'--default':null);
    if(!id) { console.warn('Missing',widget); process.exitCode=1; continue; }
    const log=[];
    try {
      await open(page,id,'friendly','product','light',false);
      await page.evaluate(()=>{
        window.updates=[];
        new MutationObserver(records=>{
          for(const record of records) {
            const region=record.target.parentElement?.closest('[role=status],[role=alert],[aria-live]')||
              record.target.closest?.('[role=status],[role=alert],[aria-live]');
            if(region) window.updates.push(region.textContent);
          }
        }).observe(document.body,{childList:true,characterData:true,subtree:true});
      });
      for(const key of (keys+' |').split(' ')) {
        if(key==='|') {
          await page.waitForTimeout(320);
          log.push(await page.locator('body').ariaSnapshot());
        } else {
          await page.keyboard.press(key);
          await page.waitForTimeout(key==='Escape'||key==='Enter'||key==='Backspace'?320:55);
          log.push(key+' → '+await page.evaluate(()=>{
            const t=document.activeElement;
            const active=document.getElementById(t.getAttribute('aria-activedescendant'));
            return [t.getAttribute('role')||t.localName,t.getAttribute('aria-label')||t.innerText?.slice(0,40),
              t.value,active?.innerText,t.getAttribute('aria-checked')].filter(x=>x!=null).join(' ');
          }));
        }
      }
      log.push('Live mutations '+JSON.stringify(await page.evaluate(()=>window.updates)));
    } catch(e) { log.push(String(e)); process.exitCode=1; }
    writeFileSync(out+'/'+id+'.txt',log.join('\n')+'\n');
    console.log(id);
  }
});
