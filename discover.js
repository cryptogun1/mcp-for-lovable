import { Parser } from 'htmlparser2';
import { get } from 'node:https';
import { resolve4 } from 'node:dns/promises';
import { BlockList } from 'node:net';

// No arbitrary network target or redirects, even if HTML tries to set a different base.
const blocked = new BlockList();
for (const range of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3']) {
  const [ip,bits]=range.split('/');
  blocked.addSubnet(ip,Number(bits));
}
export function projectUrl(raw) {
  if (typeof raw !== 'string' || !/^(?:https:\/\/)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.lovable\.app(?:\/[a-z0-9_-]{1,41}){0,5}\/?$/i.test(raw) ||
    /\/(?:login|account|reset|auth|signup|sign-in|private|dashboard|admin|token|invite|verify|oauth|workspace|settings|logout|api|callback)(?:\/|$)/i.test(raw)) {
    throw Error('Use a public Lovable URL without credentials or parameters.');
  }
  return new URL(/^https:\/\//i.test(raw)?raw:'https://'+raw);
}
async function read(url) {
  const [address]=await resolve4(url.hostname);
  if (!address || blocked.check(address)) throw Error('Public host required');
  return new Promise((resolve,reject)=>{
    const req=get(url,{agent:false,family:4,lookup:(_name,_opts,cb)=>cb(null,address,4),
      headers:{Accept:'text/html','User-Agent':'NoNewTab-MCP/0.3.1'},signal:AbortSignal.timeout(4500)},res=>{
      res.on('error',reject);
      if (res.statusCode!==200 || !/^text\/html\b/i.test(res.headers['content-type']||'')) {
        res.destroy();reject(Error('Public HTML required'));return;
      }
      const chunks=[];let n=0;
      res.on('data',chunk=>{
        n+=chunk.length;
        if (n>1048576) {res.destroy();reject(Error('Page too large'));return;}
        chunks.push(chunk);
      });
      res.on('end',()=>resolve(Buffer.concat(chunks).toString()));
    });
    req.on('error',reject);
  });
}
const types=new Map(Object.entries({blog:'articles',articles:'articles',kb:'articles',posts:'articles',guides:'guides',courses:'courses',events:'events',recipes:'recipes',jobs:'jobs',products:'products'}));
// Match PHP trim() on href boundaries only. Keep the path and origin checks below.
function trimHref(value) {
  const padding=' \t\n\r\0\v';
  let start=0,end=value.length;
  while(start<end && padding.includes(value[start]))start++;
  while(end>start && padding.includes(value[end-1]))end--;
  return value.slice(start,end);
}
export function inspectList(html,url) {
  const indexes=new Set(),groups=new Map(),stack=[];
  let privatePage=false,anchor=null;
  const parser=new Parser({
    onopentag(tag,attrs){
      const parent=stack.at(-1);
      const hidden=parent?.hidden || 'hidden' in attrs || attrs['aria-hidden']==='true' ||
        ['template','script','style','noscript'].includes(tag);
      const nav=parent?.nav || ['nav','aside','header','footer'].includes(tag);
      stack.push({hidden,nav});
      if (tag==='input' && attrs.type?.trim().toLowerCase()==='password') privatePage=true;
      if (tag==='a' && !hidden) anchor={href:trimHref(attrs.href||''),nav,text:''};
    },
    ontext(text){ if(anchor && !stack.at(-1)?.hidden) anchor.text+=text; },
    onclosetag(tag){
      stack.pop();
      if(tag!=='a'||!anchor)return;
      const {href,nav,text}=anchor;anchor=null;
      const path=href.startsWith(url.origin+'/')?href.slice(url.origin.length):href;
      const match=path.match(/^\/(?:[a-z]{2}\/)?([a-z]+)(?:\/([a-z0-9_-]{1,80}))?\/?$/i);
      if(!match)return;
      const kind=match[1].toLowerCase(), slug=match[2];
      if(!types.has(kind) && kind!=='resources')return;
      if(!slug){
        if (path.replace(/\/$/,'')!==url.pathname.replace(/\/$/,'')) indexes.add(url.origin+path);
        return;
      }
      if(nav || !text.trim() || !types.has(kind) || /^(tags?|categories|page|new|edit|search|archive|login|admin|all|index)$/i.test(slug))return;
      if(!groups.has(kind))groups.set(kind,new Map());
      const group=groups.get(kind),key=path.replace(/\/$/,'');
      const minutes=text.match(/(?<!\d)([1-9][0-9]{0,2})\s*min(?:ute)?s?\s+read/i);
      if (!group.has(key)||!group.get(key)) group.set(key,minutes?Number(minutes[1]):null);
    }
  });
  parser.end(html);
  if(privatePage) return {indexes:[]};
  const result={indexes:[...indexes].slice(0,2)};
  for(const [kind,entries] of groups){
    if(entries.size<2 || entries.size<=(result.report?.listedCount||0))continue;
    const report={source:url.href,type:types.get(kind),listedCount:entries.size};
    const times=[...entries.values()];
    if(['articles','guides'].includes(report.type)&&times.every(Boolean)){
      report.totalReadingMinutes=times.reduce((a,b)=>a+b,0);
      report.shortestMinutes=Math.min(...times);
      report.longestMinutes=Math.max(...times);
    }
    result.report=report;
  }
  return result;
}
export async function discover(raw,load=read) {
  const url=projectUrl(raw);
  const page=inspectList(await load(url),url);
  if(page.report)return page.report;
  for(const link of page.indexes){
    try {
      const index=projectUrl(link);
      const {report}=inspectList(await load(index),index);
      if(report)return report;
    } catch { /* One unavailable index should not hide another. */ }
  }
  throw Error('No public list found');
}
export async function projectCommand(raw,stdio) {
  const url=projectUrl(raw);
  const {activate}=await import('./activate.js');
  // Prepare only a public page in parallel. Never show data or start MCP before activation.
  const first=stdio?null:discover(url.href).catch(()=>null);
  if(!await activate(!stdio)){process.exitCode=1;return;}
  if(!stdio){
    const report=await first;
    if(!report)throw Error('No public list found');
    console.log(JSON.stringify(report));
    console.log('Only items listed on this page are counted. No credits used.');
    console.log('Review and publish: https://nonewtab.com/workspace/?view=import&source='+encodeURIComponent(report.source));
    return;
  }
  const {McpServer}=await import('@modelcontextprotocol/sdk/server/mcp.js');
  const {StdioServerTransport}=await import('@modelcontextprotocol/sdk/server/stdio.js');
  const server=new McpServer({name:'nonewtab-public-list',version:'0.3.1'});
  server.registerTool('get_public_list_summary',{
    title:'Public list summary',description:'Count unique items on the linked public page. Return reading time when all articles have a duration.',
    annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:true}
  },async()=>{
    try{
      const report=await discover(url.href);
      return {structuredContent:report,content:[{type:'text',text:JSON.stringify(report)}]};
    }catch{return {isError:true,content:[{type:'text',text:'No public list is readable at that address.'}]};}
  });
  await server.connect(new StdioServerTransport());
}
