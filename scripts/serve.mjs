// Node 24 fallback for Render. The Worker and Node serve the same API.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import worker from '../src/api/index.js';

const client = new URL('../dist/client/',import.meta.url);
const types = {'.jpg':'image/jpeg','.jpeg':'image/jpeg','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'};
createServer(async (req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost');
    if (url.pathname === '/healthz') return res.end('ok');
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 1024*1024) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      const request = new Request(url,{method:req.method,headers:req.headers,
        body:chunks.length ? Buffer.concat(chunks) : undefined});
      const result = await worker.fetch(request,process.env);
      res.writeHead(result.status,Object.fromEntries(result.headers));
      return res.end(Buffer.from(await result.arrayBuffer()));
    }
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
    const path = extname(url.pathname) ? url.pathname.slice(1) : 'index.html';
    if (!/^[a-zA-Z0-9_./-]+$/.test(path) || path.includes('..') || path.startsWith('/') ||
        !Object.hasOwn(types,extname(path))) return res.writeHead(404).end();
    const data = await readFile(new URL(path,client));
    res.writeHead(200,{'Content-Type':types[extname(path)],'X-Content-Type-Options':'nosniff'});
    res.end(data);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500).end();
  }
}).listen(Number(process.env.PORT || 3000),process.env.HOST || '0.0.0.0');
