// Run with Node and Playwright. Only a temporary Chrome profile and demo data are used.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
async function test() {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(3000);
    const url = pathToFileURL(process.argv[2]||path.join(__dirname,'index.html')).href;
    const go = async hash => {
      await page.goto(url+'#'+hash);
      await page.waitForFunction(hash=>location.hash==='#'+hash,hash);
      await page.waitForTimeout(60);
    };
    const click = selector => page.locator(selector).first().click();
    const fill = (k,value) => page.locator(`form [name="${k}"]`).fill(String(value));
    const save = async () => {
      await click('button[type=submit]');
      await page.waitForSelector('dialog',{state:'hidden'});
    };
    const state = () => page.evaluate(()=>JSON.parse(localStorage.getItem('ukrcraft.ui.demo.v1')));
    const totals = async () => (await page.locator('.totals strong').allTextContents()).map(v=>Number(v.replace(/[\s₴]/g,'')));
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:820});
      for(const hash of ['login','worker','finance','admin','admin/shop','admin/stock','admin/accounting','admin/accounting/costs','admin/accounting/sales','admin/history']){
        await go(hash);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,hash);
        if(['admin','worker','finance'].includes(hash)){
          const expected=hash==='worker'?['Цех','Склад']:['Цех','Склад','Бухгалтерія'];
          assert.deepEqual(await page.locator('.card h2').allTextContents(),expected);
        }
        if(hash==='admin/accounting'){
          assert.deepEqual(await totals(),[-410,3600,4010]);
          assert.deepEqual(await page.locator('.account-nav a').allTextContents(),['Баланс','Витрати','Продажі']);
        }
      }
    }
    await page.setViewportSize({width:390,height:844});
    await go('login');
    await click('[href="#worker"]');
    await page.waitForSelector('.card');
    assert.equal(await page.locator('.card[href]').count(),2);
    await click('[href="#worker/shop"]');
    await click('[data-action=batch]');
    await fill('name','G-027');
    await save();
    await click('[data-batch="3"]');
    await click('dialog [data-action=shift]');
    await fill('hours',2);await fill('qty',30);await fill('input',10);
    await save();
    assert.equal((await state()).stock.flour,210);
    assert.equal((await state()).batches['G-027'],1);
    await go('worker/stock/1');
    await click('.list [data-stock]');
    assert.doesNotMatch(await page.innerText('dialog'),/₴/);
    await click('[data-close]');
    for(const hash of ['worker/accounting','worker/accounting/costs','worker/accounting/sales','worker/sales','worker/costs/1']){
      await go(hash);
      assert.deepEqual(await page.locator('.card h2').allTextContents(),['Цех','Склад']);
      assert.doesNotMatch(await page.innerText('main'),/₴|Продажі|Витрати|Бухгалтерія|Баланс|Немає доступу/);
    }
    await click('[href="#worker/history"]');
    await page.waitForSelector('#search');
    assert.doesNotMatch(await page.innerText('main'),/₴|Продаж|Закупівля/);
    await click('.switch');
    await click('[href="#finance"]');
    await click('[href="#finance/accounting"]');
    await page.selectOption('#balance-period','today');
    assert.equal((await totals()).length,3);
    await page.selectOption('#balance-period','all');
    assert.deepEqual(await totals(),[-410,3600,4010]);
    await click('[href="#finance/accounting/costs"]');
    await click('[data-action=buy]');
    await fill('qty',25);await fill('name','Млин');await fill('total',500);
    await save();
    assert.equal((await state()).stock.flour,235);
    await click('[data-action=expense]');
    await fill('name','Оренда');await fill('total',2500);await save();
    await click('[data-report]');
    await page.selectOption('#period','today');
    assert.match(await page.innerText('dialog'),/Загальні витрати/);
    await click('[data-close]');
    await click('[href="#finance/accounting"]');
    await page.waitForSelector('.totals');
    assert.deepEqual(await totals(),[-3410,3600,7010]);
    await click('[href="#finance/accounting/sales"]');
    await click('[data-action=sell]');
    await fill('name','Прототип');await fill('qty',999);
    await click('[type=submit]');
    assert.match(await page.innerText('[role=alert]'),/Недостатньо/);
    await fill('qty',2);await save();
    assert.equal((await state()).stock.ready,184);
    await click('[data-action=send]');
    await fill('name','Тест');await fill('qty',5);await save();
    await go('finance/accounting');
    assert.deepEqual(await totals(),[-2610,4400,7010]);
    await click('[href="#finance/accounting/sales"]');
    await click('[data-action=pay]');
    await fill('qty',2);await save();
    assert.equal((await state()).stock.ready,179);
    await go('finance/accounting');
    assert.deepEqual(await totals(),[-1810,5200,7010]);
    await go('finance/accounting/sales/3');
    await click('[data-doc]');
    await page.waitForSelector('[data-print]');
    await click('[data-close]');
    await click('.switch');await click('[href="#admin"]');
    await click('[href="#admin/stock"]');await click('[data-stock="0"]');
    await click('dialog [data-action=adjust]');
    await fill('qty',170);await fill('name','Перерахунок');await save();
    await page.reload();
    assert.equal((await state()).stock.ready,170);
    await page.fill('#search','борошно');
    assert.equal(await page.locator('.row:visible:not(.thead)').count(),1);
    await click('[data-reset]');await click('[data-confirm]');
    assert.equal((await state()).stock.ready,186);
    assert.deepEqual(errors,[]);
    console.log('Passed: 4 widths, 3 roles, shifts, inventory, purchases, expenses, reports, orders, payments, documents, search, persistence and reset.');
  } finally { await browser.close(); }
}
test().catch(error=>{console.error(error);process.exitCode=1});
