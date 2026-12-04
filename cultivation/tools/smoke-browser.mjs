// Usage: serve the built site, then: node tools/smoke-browser.mjs http://localhost:PORT/cultivation/
// Prints every uncaught exception and console error from a real (headless Edge) page load. A blank page that
// passes every unit test once happened (update 026: a circular import only the browser bundle hit), so check this after builds.
// Capture console messages and exceptions from a page via the DevTools protocol (headless Edge).
import { spawn } from 'node:child_process';
const url = process.argv[2], port = 9333;
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${process.env.TEMP}/cdp${Date.now()}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let list;
for (let i = 0; i < 40; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (list.length) break; } catch {} await sleep(250); }
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0; const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
const out = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') out.push('EXCEPTION ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled') out.push('CONSOLE.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded') out.push('LOG ' + m.params.entry.level + ' ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
await new Promise(r => (ws.onopen = r));
send('Runtime.enable'); send('Log.enable'); send('Page.enable');
send('Page.navigate', { url });
await sleep(7000);
send('Runtime.evaluate', { expression: 'document.getElementById("app") ? document.getElementById("app").innerHTML.slice(0, 200) : "NO APP"', returnByValue: true });
await sleep(800);
ws.onmessage = null;
console.log(out.join('\n') || '(no console output)');
ws.close(); edge.kill();
process.exit(0);
