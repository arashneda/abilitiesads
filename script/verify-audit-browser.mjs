import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox"]});
try {
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
    const page=await browser.newPage({viewport});
    const errors=[];
    page.on("pageerror",error=>errors.push(String(error)));
    await page.goto("http://127.0.0.1:8765/");
    const menu=page.getByRole("button",{name:"Open navigation menu"});
    await menu.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>document.querySelector("#hamburger").getAttribute("aria-expanded")==="true");
    await page.keyboard.press("Escape");
    assert.equal(await menu.getAttribute("aria-expanded"),"false");
    assert.equal(await page.locator("#hamburger").evaluate(el=>document.activeElement===el),true);
    await page.goto("http://127.0.0.1:8765/contactus.html");
    let status=500;
    await page.route("https://formspree.io/**", route=>route.fulfill({status,contentType:"application/json",body:"{}",headers:{"access-control-allow-origin":"*"}}));
    async function fill(){
      await page.getByRole("textbox",{name:"First name"}).fill("QA");
      await page.getByRole("textbox",{name:"Last name"}).fill("Test");
      await page.getByRole("textbox",{name:"Email"}).fill("qa@example.test");
      await page.locator("#Phone").fill("0123456789");
      await page.locator("#textarea").fill("Mock request only");
    }
    await fill();await page.locator("#btn").click();
    await page.waitForFunction(()=>document.querySelector("#toast").textContent.includes("Error sending"));
    status=200;
    await page.locator("#btn").click();
    await page.waitForFunction(()=>document.querySelector("#toast").textContent.includes("successfully"));
    assert.equal(await page.locator("#Email").inputValue(),"");
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
console.log("PASS: mobile/desktop keyboard navigation and mocked form error-to-success.");
