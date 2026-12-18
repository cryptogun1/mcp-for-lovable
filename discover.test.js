import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectList,discover,projectUrl} from './discover.js';
const site=projectUrl('demo.lovable.app');
const article='<a href="/blog/first">First · 3 min read</a><a href="/blog/second">Next · 4 MIN READ</a>';
test('public list discovery only follows a limited same-site index',async()=>{
 const calls=[];
 const report=await discover(site.href,async url=>{
  calls.push(url.href);
  return calls.length===1?'<a href="https://another.lovable.app/blog">Blog</a><a href="//evil.test/kb">x</a><a href="/resources">Read</a>':article;
 });
 assert.deepEqual(calls,[site.href,site.href+'resources']);
 assert.deepEqual(report,{source:site.href+'resources',type:'articles',listedCount:2,totalReadingMinutes:7,shortestMinutes:3,longestMinutes:4});
});
test('no counts for login pages, titles alone, duplicate links or hidden lists',()=>{
 for(const html of ['<title>Hello</title>',article+'<input type=password>','<nav>'+article+'</nav>','<section hidden>'+article+'</section>','<a href="/blog/a">a</a><a href="/blog/a/">a</a>','<script>'+article+'</script>']){
  assert.equal(inspectList(html,site).report,undefined);
 }
});
test('never extrapolate incomplete durations and never include raw titles',()=>{
 const report=inspectList(article+'<a href="/blog/third">Sensitive</a>',site).report;
 assert.deepEqual(report,{source:site.href,type:'articles',listedCount:3});
});
test('counts listings without reading individual items',async()=>{
 const report=await discover(site.href,async()=>'<a href="/products/blue">Blue</a><a href="/products/red">Red</a>');
 assert.deepEqual(report,{source:site.href,type:'products',listedCount:2});
});
test('count numeric product paths including zero and ignore surrounding link whitespace',()=>{
 for (const ids of [['1','2','3'],['0','1','2'],['0','1'],['1 ','2 ','3 '],['01','02','03']]) {
  const html=ids.map(id=>`<a href="/products/${id}">Item</a>`).join('');
  assert.equal(inspectList(html,site).report?.listedCount,ids.length);
 }
});
test('trim same-site links before deduplication and keep path and host checks',()=>{
 const html=[' \t/products/0 ','/products/0/',' https://demo.lovable.app/products/1\n',
  ' /products/2?preview=true ',' /products/3#id ',' /products/bad id ',' //other.lovable.app/products/4 ',
  ' https://other.lovable.app/products/5 ',' /products/category/6 ',' /products/7\u00a0',
  ' /products ',' https://other.lovable.app/blog '].map(href=>`<a href="${href}">Item</a>`).join('');
 const page=inspectList(html,site);
 assert.equal(page.report?.listedCount,2);
 assert.deepEqual(page.indexes,[site.origin+'/products']);
});
test('reject private paths, redirects in parameters, credentials and non-Lovable hosts',()=>{
 for(const s of ['http://demo.lovable.app','https://localhost','https://127.0.0.1','https://demo.lovable.app/login','demo.lovable.app/private','demo.lovable.app/#auth','demo.lovable.app/?key=x','demo.lovable.app/../blog','https://user@demo.lovable.app','demo.lovable.app.attacker.net','lovable.dev/projects/abc']){
   assert.throws(()=>projectUrl(s));
 }
});
