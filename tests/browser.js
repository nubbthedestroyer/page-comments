// Drives the real extension and add-on in a throwaway Chromium and home folder (macOS or Linux).
// Unit tests can't see Chrome running an old background script; this can.
//   npm i --no-save playwright-core
//   CHROME="/path/to/Google Chrome for Testing" node tests/browser.js [folder for screenshots]
const {chromium}=require('playwright-core');const fs=require('fs'),path=require('path'),http=require('http'),cp=require('child_process');
const SRC=require('path').dirname(__dirname), SHOTS=process.argv[2]||'', T=fs.mkdtempSync(fs.realpathSync(require('os').tmpdir())+'/pc-e2e-');
const base=process.env.CHROME;
const home=T+'/home', app=home+'/Documents/page-comments/app', root=home+'/Documents/page-comments', prof=T+'/prof';
const ok=(n,c,x)=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':'  -> '+x));if(!c)process.exitCode=1};
const old=home+'/page-comments';
fs.mkdirSync(home+'/.local/bin',{recursive:true});fs.mkdirSync(old+'/host',{recursive:true});cp.execSync(`git -C "${SRC}" archive efbdfde extension | tar -x -C "${old}"`); // 1.6.0
fs.writeFileSync(home+'/.local/bin/claude','#!/bin/bash\ncat > "$HOME/told.txt"; if [ -f "$HOME/broken" ]; then echo \'{"ok":false,"error":"Session not found"}\'; else echo \'{"ok":true}\'; fi\n',{mode:0o755});
console.log(cp.execSync(`bash "${SRC}/install.sh"`,{env:{...process.env,HOME:home}}).toString());
// Updates come from a copy of this folder, already installed.
const repo=T+'/repo',git=a=>cp.execSync(`git -c user.name=t -c user.email=t@example.com -C "${repo}" ${a}`).toString().trim();fs.mkdirSync(repo);
cp.execSync(`cp -R "${SRC}/extension" "${SRC}/host" "${SRC}/install.sh" "${repo}/"`);git('init -q -b main');git('add -A');git('commit -qm one');
fs.writeFileSync(app+'/host/update.json',JSON.stringify({repo,commit:git('rev-parse HEAD')}));
// Chrome for Testing starts the host with the real HOME, so wrap it with the test one.
const nm=home+'/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.desktopninjas.page_comments.json';
const wrap=T+'/wrap.sh';fs.writeFileSync(wrap,`#!/bin/bash\nexport HOME="${home}"\nexec "${app}/host/host.py"\n`,{mode:0o755});
const nmOut=prof+'/NativeMessagingHosts/com.desktopninjas.page_comments.json';
const host=on=>{fs.mkdirSync(path.dirname(nmOut),{recursive:true});if(on)fs.writeFileSync(nmOut,JSON.stringify({...JSON.parse(fs.readFileSync(nm)),path:wrap}));else fs.rmSync(nmOut,{force:true})};
const launch=ext=>chromium.launchPersistentContext(prof,{executablePath:base,headless:true,viewport:{width:1280,height:800},deviceScaleFactor:2,args:['--headless=new',`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]});
const sw=async c=>c.serviceWorkers()[0]||c.waitForEvent('serviceworker');
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<title>Shop</title><body style="font:18px system-ui;margin:60px"><h1>Checkout</h1><p id=total>Total: $42</p><button id=pay style="padding:12px 20px">Pay now</button></body>')}).listen(0);
// The toolbar's shadow root is closed, so open it for the test only.
const openShadow=dir=>{const f=dir+'/picker.js';fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('mode: "closed"','mode: "open"'))};
(async()=>{
 const url=`http://localhost:${srv.address().port}/cart?token=secret`;
 host(true);
 // 1. old install with an unsent comment, then the new folder
 let c=await launch(old+'/extension');let w=await sw(c);await w.evaluate(()=>chrome.storage.local.set({marker:'kept',nameBySite:{}}));await new Promise(r=>setTimeout(r,800));await c.close();
 openShadow(app+'/extension');
 // allow scripting without a click on the toolbar icon
 const mf=app+'/extension/manifest.json';const m=JSON.parse(fs.readFileSync(mf));m.host_permissions=['<all_urls>'];fs.writeFileSync(mf,JSON.stringify(m));
 c=await launch(app+'/extension');w=await sw(c);await new Promise(r=>setTimeout(r,1000));
 ok('new folder keeps id and settings',await w.evaluate(async()=>chrome.runtime.id+(await chrome.storage.local.get('marker')).marker)==='clffbconolbenkgpaplcghfjajkcdgnnkept','');
 ok('an upgrade keeps going without the welcome page',await w.evaluate(async()=>(await chrome.storage.local.get('agreed')).agreed)==='before 1.12'&&!c.pages().some(x=>/welcome/.test(x.url())),'');
 ok('new background is running',await w.evaluate(()=>typeof VERSION!=='undefined'&&VERSION)==='1.12.0','old script');
 const p=await c.newPage();await p.goto(url);
 const inject=()=>w.evaluate(async u=>{const [t]=(await chrome.tabs.query({})).filter(t=>t.url===u);await inject(t.id)},url);
 const comment=async(sel,text)=>{await p.mouse.move(5,5);const b=await p.locator(sel).boundingBox();await p.mouse.move(b.x+5,b.y+5);await p.mouse.down();await p.mouse.up();await p.locator('textarea').waitFor();await p.locator('textarea').fill(text);await p.keyboard.press('Enter');await p.waitForTimeout(300)};
 const msg=()=>p.locator('.msg').innerText();const settle=async()=>{for(let i=0;i<60;i++){await p.waitForTimeout(250);if(!/Sending/.test(await msg()))return}};
 // What the page would paste: catch it on the way to the clipboard.
 const copied=async()=>{await p.locator('.copy').click();await p.waitForTimeout(900);await p.evaluate(()=>{document.querySelector('#paste')?.remove();const t=document.createElement('textarea');t.id='paste';document.body.append(t)});if(await p.locator('.pick').innerText()==='Picking')await p.locator('.pick').click();await p.locator('#paste').focus();await p.keyboard.press('ControlOrMeta+v');await p.waitForTimeout(200);const v=await p.inputValue('#paste');await p.evaluate(()=>document.querySelector('#paste').remove());return v};
 await inject();await p.waitForTimeout(600);
 // 2. nobody known: saved, says so, copy has the words
 await comment('#pay','make this green');
 ok('nobody known: no Send, Copy prompt leads',await p.locator('.send').isHidden()&&/\bmain\b/.test(await p.locator('.copy').getAttribute('class')),'');
 if(SHOTS)await p.screenshot({path:SHOTS+'/1-fallback.png'});
 let t=await copied();
 ok('prompt has the comment, element and folder',/Comment: make this green/.test(t)&&/button#pay/.test(t)&&t.includes(root+'/inbox/'),t);
 ok('prompt leaves out the query string',!/secret/.test(t),t);
 fs.rmSync(home+'/told.txt',{force:true});
 // 3. two known names: asks once, then remembers
 for(const [n,s] of [['Other chat','session_B']])cp.execSync(`/usr/bin/python3 "${app}/host/setup.py" send-to "${n}" claude ${s}`,{env:{...process.env,HOME:home}});
 // One from a terminal, one through the settings panel.
 await p.locator('.gear').click();await p.locator('.agent').first().waitFor();if(SHOTS)await p.screenshot({path:SHOTS+'/settings-list.png'});
 await p.locator('.add').click();await p.locator('[name=session]').fill('https://claude.ai/code/');await p.locator('[name=name]').fill('Shop chat');await p.keyboard.press('Enter');
 ok('a link without a session is refused',/no session in it/.test(await p.locator('.panel .bad').innerText()),'');
 await p.locator('[name=session]').fill('https://claude.ai/code/session_A?x=1');if(SHOTS)await p.screenshot({path:SHOTS+'/settings-form.png'});
 await p.keyboard.press('Enter');await p.locator('.agent',{hasText:'Shop chat'}).waitFor();
 ok('connected in settings and chosen',await p.locator('.agent',{hasText:'Shop chat'}).locator('input').isChecked()&&/to Shop chat/.test(await p.locator('.send').textContent()),await p.locator('.send').textContent());
 await p.locator('.version button').click();await p.waitForFunction(()=>true);for(let i=0;i<80&&/Checking/.test(await p.locator('.version span').innerText());i++)await p.waitForTimeout(250);
 ok('the update button says how it went',/newest version/.test(await p.locator('.version span').innerText()),await p.locator('.version span').innerText());
 if(SHOTS)await p.screenshot({path:SHOTS+'/settings-connected.png'});
 await p.locator('.agent input').first().check();await p.keyboard.press('Escape');ok('Escape closes settings',await p.locator('.panel').isHidden(),'');
 await p.locator('.pick').click();await comment('#total','show tax');await p.locator('.send').click();await p.locator('.ask button').first().waitFor();
 ok('asks who, before sending anything',!fs.existsSync(home+'/told.txt'),'');
 if(SHOTS)await p.screenshot({path:SHOTS+'/2-ask.png'});
 await p.locator('.ask button',{hasText:'Shop chat'}).click();await settle();
 ok('sent after one click',/^Sent to Shop chat/.test(await msg()),await msg());
 ok('message holds the words',/show tax/.test(fs.readFileSync(home+'/told.txt','utf8')),'');
 if(SHOTS)await p.screenshot({path:SHOTS+'/3-sent.png'});
 await p.reload();await p.waitForTimeout(600);if(!await p.locator('.bar').count())await inject();await p.waitForTimeout(600);
 await comment('#pay','round corners');await p.locator('.send').click();await settle();
 ok('second time does not ask',/^Sent to Shop chat/.test(await msg()),await msg());
 // 4. delivery fails
 fs.writeFileSync(home+'/broken','');await p.locator('.pick').click();await comment('#pay','bigger');await p.locator('.send').click();await settle();
 ok('failed delivery says why and points at Copy',/Session not found/.test(await msg())&&/Copy prompt/.test(await msg()),await msg());
 t=await copied();ok('prompt after a failure',/Comment: bigger/.test(t)&&/inbox\//.test(t),t);
 // 5. copy without Send
 await p.locator('.pick').click();await comment('#total','bold');t=await copied();
 ok('Copy without Send saves and copies',/Comment: bold/.test(t)&&/inbox\//.test(t),t);
 // 6. add-on missing
 host(false);await p.locator('.pick').click();await comment('#total','italic');t=await copied();
 ok('no add-on: copy still has the words, comment kept',/Comment: italic/.test(t)&&!/inbox\//.test(t)&&await p.locator('.pin').count()===1,t+await msg());
 await p.locator('.gear').click();await p.locator('.leave').waitFor();ok('no add-on: settings say so',/add-on/.test(await p.locator('.about').innerText())&&await p.locator('.add').isHidden(),'');
 if(SHOTS)await p.screenshot({path:SHOTS+'/settings-no-addon.png'});
 await p.locator('.leave').click();await p.waitForTimeout(400);ok('no add-on: left on page, points at Copy',/press Copy prompt/.test(await msg())&&await p.locator('script#page-comments').count()===1,await msg());
 host(true);
 const xp=await c.newPage();await xp.goto('chrome://extensions');
 await xp.evaluate(on=>chrome.developerPrivate.updateProfileConfiguration({inDeveloperMode:on}),true);
 // 7. a newer version on disk: reloads itself, once
 for(const f of ['manifest.json','worker.js']){const q=app+'/extension/'+f;fs.writeFileSync(q,fs.readFileSync(q,'utf8').replace('1.12.0','1.12.1'))}
 // The add-on's open connection notices, with no toolbar needed.
 await p.waitForTimeout(4000);
 const q=await c.newPage();await q.goto('chrome-extension://clffbconolbenkgpaplcghfjajkcdgnn/setup.html');
 const h=await q.evaluate(()=>chrome.runtime.sendMessage({type:'hello'}).catch(e=>({version:String(e)})));
 ok('reloads itself into the new version',h.version==='1.12.1',JSON.stringify(h));
 ok('settings survive the reload',await q.evaluate(async()=>(await chrome.storage.local.get('marker')).marker)==='kept','');
 const p2=await c.newPage();await p2.goto(url+'&b=1');
 // 7b. the button, as a store install would see it: the toolbar can't tell the difference
 const store=await c.newPage();await store.goto('chrome-extension://clffbconolbenkgpaplcghfjajkcdgnn/setup.html');
 const w3=c.serviceWorkers().at(-1);
 const asked=await w3.evaluate(async()=>{const m=chrome.runtime.getManifest,r=chrome.runtime.requestUpdateCheck,out=[];chrome.runtime.getManifest=()=>({...m(),update_url:'x'});
  for(const a of [{status:'no_update'},{status:'throttled'},{status:'update_available',version:'9.9'}]){chrome.runtime.requestUpdateCheck=async()=>a;out.push((await update()).text)}chrome.runtime.getManifest=m;chrome.runtime.requestUpdateCheck=r;return out}).catch(e=>[String(e)]);
 ok('store install: the button asks Chrome',/newest/.test(asked[0])&&/later/.test(asked[1])&&/9\.9 is ready/.test(asked[2]),JSON.stringify(asked));await store.close();
 // 8. the same version number with other files, while a toolbar is open: waits for it to close
 const ctl=await c.newPage();await ctl.goto('chrome-extension://clffbconolbenkgpaplcghfjajkcdgnn/setup.html');
 const tab=await ctl.evaluate(async u=>{const [t]=(await chrome.tabs.query({})).filter(t=>t.url===u);await chrome.storage.session.set({open:[t.id]});return t.id},url+'&b=1');
 fs.writeFileSync(app+'/host/build.txt','another build\n');await p.waitForTimeout(3000);
 ok('an open toolbar holds the reload back, with a mark on the icon',!ctl.isClosed()&&await ctl.evaluate(t=>chrome.action.getBadgeText({tabId:t}),tab)==='new','');
 await p2.close();await p.waitForTimeout(3000);
 const after=await c.newPage();await after.goto('chrome-extension://clffbconolbenkgpaplcghfjajkcdgnn/setup.html');
 ok('loads it once the toolbar is closed',/another build/.test(await after.evaluate(async()=>(await chrome.storage.local.get('renewed')).renewed))&&ctl.isClosed(),'closed: '+ctl.isClosed());
 await c.close();srv.close();fs.rmSync(T,{recursive:true,force:true});
})().catch(e=>{console.error(e);process.exit(1)});
