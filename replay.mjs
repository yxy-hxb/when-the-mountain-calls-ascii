import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { journey } from "./traverse.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = fileURLToPath(new URL("./game/",import.meta.url));
const browser = await chromium.launch({args:["--disable-gpu","--no-zygote","--single-process"]});
const errors = [];
try {
  const page = await browser.newPage({viewport:{width:1280,height:800},offline:true});
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", problem => errors.push(problem.message));
  await page.route("**/*", async request => {
    const url = new URL(request.request().url());
    if (url.origin !== "http://pass.local" || !/^\/[a-z]+\.(js|html)$/.test(url.pathname)) {
      errors.push(url.href);
      await request.abort();
    } else await request.fulfill({path:join(root, url.pathname)});
  });
  await page.goto("http://pass.local/index.html");
  const capture = async name => {
    const bytes = await page.screenshot({path:join(root,"..","screenshots",name)});
    assert.equal(bytes.readUInt32BE(16),1280);
    assert.equal(bytes.readUInt32BE(20),800);
    assert.ok(bytes.length <= 262144);
    console.log(name, bytes.length);
  };
  const read = () => page.evaluate(async () => {
    const {game} = await import("./controls.js");
    return [game.seed,game.turn,game.index,game.hp,game.outcome,game.kills,game.back];
  });
  const seed = Number(process.argv[2] ?? 742803);
  assert.ok(Number.isSafeInteger(seed) && seed >= 0 && seed < 1000000);
  if (seed !== 742803) {
    for (const key of ["n",...String(seed),"Enter"]) await page.keyboard.press(key);
  }
  const {keys,stages,turn,hp,kills} = journey(seed);
  const frames = new Map([[3,"1-charge.png"],[stages.duel ?? stages.crown,"2-summit.png"],[stages.return,"3-avalanche.png"],[turn,"4-home.png"]]);
  if (seed === 742803) assert.ok([...frames.keys()].every(Number.isInteger) && frames.size === 4);
  assert.deepEqual(await read(),[seed,0,0,18,"",0,0]);
  await page.keyboard.press("/");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  const canvasLabel = () => page.locator("canvas").getAttribute("aria-label");
  for (const [index,key] of keys.entries()) {
    if (index === 0 || index === stages.return) {
      const before = await read();
      for (const input of ["m","ArrowRight","p","f",".","n"]) await page.keyboard.press(input);
      assert.match(await canvasLabel(),/map$/);
      if (index && process.env.SURVEY_CAPTURE) await page.screenshot({path:process.env.SURVEY_CAPTURE});
      await page.keyboard.press(index ? "Escape" : "m");
      assert.deepEqual(await read(),before);
      assert.doesNotMatch(await canvasLabel(),/map$/);
    }
    if (index === 3) {
      const before = await read();
      await page.keyboard.press("p");
      assert.match(await canvasLabel(),/forecast$/);
      await page.keyboard.press("r");
      assert.match(await canvasLabel(),/forecast$/);
      await page.keyboard.press("Escape");
      assert.deepEqual(await read(),before);
      await page.keyboard.press("p");
    }
    for (const input of key) await page.keyboard.press(index === 3 && input === "." ? "Space" : input);
    if (index === 3) {
      assert.doesNotMatch(await canvasLabel(),/forecast$/);
      assert.equal((await read())[1],4);
    }
    if (seed === 742803 && frames.has(index+1)) {
      assert.equal((await read())[1],index+1);
      await capture(frames.get(index+1));
    }
  }
  assert.deepEqual(await read(),[seed,turn,0,hp,"Home before dawn",kills,8]);
  console.log("Victory",await read());
  await page.keyboard.press("r");
  for (const key of "ddd....................") await page.keyboard.press(key);
  const loss = await read();
  assert.equal(loss[4],"Lost on the pass");
  await page.keyboard.press("h");
  assert.deepEqual(await read(),loss);
  console.log("Defeat",loss);
  for (const key of ["n","2","1","Enter"]) await page.keyboard.press(key);
  assert.deepEqual(await read(),[21,0,0,18,"",0,0]);
  const position = () => page.evaluate(async () => (await import("./controls.js")).game.at);
  await page.setViewportSize({width:960,height:720});
  const canvas = await page.locator("canvas").boundingBox();
  const clickCell = (across,down) => page.mouse.click(canvas.x+(46+21*across)*canvas.width/1280,canvas.y+(185+23*down)*canvas.height/800);
  await clickCell(3,8);
  assert.equal(await position(),315);
  await clickCell(1,0);
  assert.equal((await read())[1],1);
  await clickCell(8,8);
  await page.waitForFunction(() => document.querySelector("canvas").getAttribute("aria-label").startsWith("[3]"),undefined,{timeout:2000});
  const halted = await read();
  await page.waitForTimeout(180);
  assert.deepEqual(await read(),halted);
  assert.equal(halted[3],18);
  for (const key of ["n","2","1","Enter"]) await page.keyboard.press(key);
  await clickCell(8,8);
  await page.keyboard.press("Escape");
  const interrupted = await read();
  await page.waitForTimeout(180);
  assert.deepEqual(await read(),interrupted);
  console.log("Scaled mouse, danger halt and keyboard interruption passed");
  if (seed === 2 || seed === 8) {
    const pulling = seed === 8;
    const ambush = pulling ? 390 : 385;
    const action = pulling ? "r" : "f";
    for (const [direction,expected] of [["ArrowRight",pulling ? 16 : 14],["s",pulling ? 12 : 15]]) {
      for (const key of ["n",String(seed),"Enter",...keys.slice(0,ambush).join("")]) await page.keyboard.press(key);
      const before = await read();
      assert.deepEqual(before.slice(0,4),[seed,ambush,8,pulling ? 18 : 17]);
      for (const key of [action,"ArrowUp"]) await page.keyboard.press(key);
      assert.match(await canvasLabel(),pulling ? /lasso$/ : /shove$/);
      await page.keyboard.press("Escape");
      assert.deepEqual(await read(),before);
      for (const key of ["p",action,direction]) await page.keyboard.press(key);
      assert.deepEqual((await read()).slice(0,4),[seed,ambush+1,8,expected]);
      console.log(pulling ? "Lasso" : "Shove",direction,expected,"HP remaining");
    }
  }
  assert.deepEqual(errors, []);
  console.log("0 console or page errors, 0 external requests",browser.version());
} finally {
  await browser.close();
}
