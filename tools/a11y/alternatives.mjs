// Spot checks for operations where keyboard access alone is insufficient.
import assert from 'node:assert/strict';
import { withBook } from './browser.mjs';
import { mkdirSync } from 'node:fs';
const [, , directory, out='.cache/a11y/alternatives'] = process.argv;
mkdirSync(out,{recursive:true});
await withBook(directory, async ({context,open})=>{
  const page=await context.newPage();
  await open(page,'components-slider--default');
  const track=page.locator('.able-Slider-track');
  const {width,height}=await track.boundingBox();
  await track.click({position:{x:width*.8,y:height/2}});
  const value=Number(await page.getByRole('slider').inputValue());
  assert.ok(value>70 && value<90, 'Clicking the rail should set the value');
  console.log('Rail click',value);
  await open(page,'components-switch--default');
  await page.locator('.able-Switch-track').click();
  assert.ok(await page.getByRole('switch').isChecked());
  console.log('Track click toggled switch');

  await open(page,'machine-armedaction--default');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const start=Date.now();
  await page.getByRole('status').filter({hasText:'Disarmed'}).waitFor();
  assert.ok(Date.now()-start>4000);
  assert.equal(await page.locator(':focus').innerText(),'Arm');
  console.log('Expired and returned focus',Date.now()-start,'ms');

  await open(page,'components-toast--default');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const undo=page.getByRole('button',{name:'Undo'});
  await undo.waitFor();
  await page.waitForTimeout(6000);
  assert.ok(await undo.isVisible());
  console.log('Undo remains visible after six seconds');

  for(const scheme of ['light','dark']) {
    await page.emulateMedia({forcedColors:'active',colorScheme:scheme,reducedMotion:'reduce'});
    for(const widget of ['listbox','slider','switch','textfield']) {
      await open(page,'components-'+widget+'--default','technical','product',scheme);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(150);
      await page.locator('.sb-single').screenshot({path:out+'/'+widget+'-'+scheme+'.png'});
    }
  }
});
