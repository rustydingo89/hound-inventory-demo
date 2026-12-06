#!/usr/bin/env node
// Tiny static server for local runs and the Playwright tests: gzip + max-age=600, like GitHub Pages.
// usage: node tests/serve.js [root=.] [port=8083]
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const root=path.resolve(process.argv[2]||'.'), port=+(process.argv[3]||process.env.PORT||8083);
const T={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';const f=path.join(root,u);
 if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end('404');}
 const ext=path.extname(f),b=fs.readFileSync(f),h={'Content-Type':T[ext]||'application/octet-stream','Cache-Control':'max-age=600'};
 if(/gzip/.test(q.headers['accept-encoding']||'')&&/text|javascript|json|svg|manifest/.test(h['Content-Type'])){h['Content-Encoding']='gzip';s.writeHead(200,h);return s.end(zlib.gzipSync(b));}
 s.writeHead(200,h);s.end(b);}).listen(port,'127.0.0.1',()=>console.log('serving',root,'on',port));
