// Smoke test: real scrypt, token and authorization functions; simulated database, not a Postgres integration test.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const crypto = require('node:crypto')
const table = (...keys) => Object.fromEntries(keys.map(k => [k, k]))
const studentAccounts = table('id','name','track','login','enabled','version','expiresAt','passwordHash')
const studentSessions = table('tokenHash','accountId','version','expiresAt')
const studentProgress = table('accountId','moduleId','score','total')
let account, sessions=[]
const fakeDb = {
 select(fields) { return { from(t) { return { where() { return {limit:async()=>account?[account]:[]} }, innerJoin() { return {where() {return {limit:async()=>account?.enabled && (!account.expiresAt || account.expiresAt>new Date()) && sessions.some(s=>s.version===account.version&&s.expiresAt>new Date())?[{id:account.id,name:account.name,track:account.track}]:[]}}}} } } } },
 delete() {return {where:async()=>{}}},
 insert() {return {values:async v=>{sessions.push(v)}}},
}
const src=fs.readFileSync('src/server/student-accounts.server.ts','utf8')
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
const mod={exports:{}}
const fakeRequire=(name)=>name==='../../db'?{db:fakeDb}:name==='../../db/schema'?{studentAccounts,studentSessions,studentProgress}:name==='drizzle-orm'?Object.fromEntries(['and','eq','gt','isNull','lt','or','desc','sql'].map(x=>[x,(...a)=>a])):require(name)
vm.runInNewContext(js,{exports:mod.exports,require:fakeRequire,Buffer,Date,Infinity,Math,Boolean})
const auth=mod.exports
;(async()=>{
 const password='Test-mot-de-passe-2026'
 const hash=await auth.hashPassword(password)
 assert.notEqual(hash,password);assert.notEqual(hash,await auth.hashPassword(password));assert(await auth.matchesPassword(password,hash));assert.equal(await auth.matchesPassword('incorrect',hash),false);assert.equal(await auth.matchesPassword(password,undefined),false)
 account={id:crypto.randomUUID(),name:'Élève test',login:'eleve-001',track:'fr-a1',enabled:true,version:crypto.randomUUID(),expiresAt:null,passwordHash:hash}
 const req=new Request('https://test.example/api/langues')
 assert.equal(await auth.loginStudent(req,'fr-a2',account.login,password),null)
 assert.equal(await auth.loginStudent(req,'fr-a1','autre',password),null)
 assert.equal(await auth.loginStudent(req,'fr-a1',account.login,'incorrect'),null)
 const cookie=await auth.loginStudent(req,'fr-a1',' ELEVE-001 ',password)
 assert.match(cookie,/HttpOnly; Secure; SameSite=Lax/); assert.match(cookie,/vg_student=/);assert.equal(sessions.length,1);assert.equal(sessions[0].tokenHash.length,64)
 const signed=new Request(req.url,{headers:{cookie:cookie.split(';')[0]}})
 assert.equal((await auth.authorizeStudent(signed,'fr-a1')).id,account.id);assert.equal(await auth.authorizeStudent(signed,'fr-b1'),null)
 account.enabled=false;assert.equal(await auth.loginStudent(req,'fr-a1',account.login,password),null);assert.equal(await auth.authorizeStudent(signed,'fr-a1'),null)
 account.enabled=true;account.expiresAt=new Date(Date.now()-5000);assert.equal(await auth.loginStudent(req,'fr-a1',account.login,password),null);assert.equal(await auth.authorizeStudent(signed,'fr-a1'),null)
 account.expiresAt=null;account.version=crypto.randomUUID();assert.equal(await auth.authorizeStudent(signed,'fr-a1'),null)
 assert.match(await auth.logoutStudent(signed),/Max-Age=0/)
 console.log('OK — hachage salé, mot de passe erroné, identifiant, parcours, cookie, expiration, suspension, version, déconnexion (adaptateur simulé).')
})().catch(e=>{console.error(e);process.exitCode=1})
