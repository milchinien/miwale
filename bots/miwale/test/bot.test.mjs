import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
import { Store, Locks, STATUSES } from '../src/store.mjs';
import { isStaff, ticketOverwrites, panel, modal, suggestionPost, ticketPost, welcomePayload, jamPanel, championPost } from '../src/ui.mjs';

test('votes persist, cannot be duplicated, can be changed and removed',()=>{
  const dir=mkdtempSync(join(tmpdir(),'miwale-test-')); const path=join(dir,'bot.sqlite');
  let db=new Store(path);
  try {
    const s=db.createSuggestion('alice','New game mode','Please add an endless game mode.',100000);
    assert.throws(()=>db.vote(s.id,'bob',1),/unavailable/);
    db.publishSuggestion(s.id,'message');
    assert.deepEqual(db.vote(s.id,'bob',1),{yes:1,no:0});
    assert.deepEqual(db.vote(s.id,'bob',1),{yes:1,no:0});
    assert.deepEqual(db.vote(s.id,'bob',-1),{yes:0,no:1});
    db.vote(s.id,'carol',1); db.status(s.id,'Planned');
    db.close(); db=new Store(path);
    assert.equal(db.suggestion(s.id).status,'Planned');
    assert.deepEqual(db.counts(s.id),{yes:1,no:1});
    assert.deepEqual(db.vote(s.id,'bob',0),{yes:1,no:0});
    assert.throws(()=>db.vote(s.id,'bob',99),/Invalid/);
    assert.throws(()=>db.status(s.id,'unknown'),/Invalid/);
    assert.throws(()=>db.createSuggestion('alice','Another idea','This is another suggestion.',100001),/wait/);
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('ticket reservation prevents double creation and persists through restart',()=>{
  const dir=mkdtempSync(join(tmpdir(),'miwale-ticket-')); const path=join(dir,'db.sqlite');
  let db=new Store(path);
  try {
    const t=db.reserveTicket('alice','Cannot load game','My game stops on the loading screen.');
    assert.equal(db.activeTicket('alice').status,'creating');
    assert.throws(()=>db.reserveTicket('alice','Another ticket','Another issue with the game.'),/already/);
    db.openTicket(t.id,'private-channel');
    db.close();db=new Store(path);
    assert.equal(db.activeTicket('alice').channel,'private-channel');
    db.finishTicket(t.id);
    assert.equal(db.activeTicket('alice'),undefined);
    assert.throws(()=>db.reserveTicket('alice','Another ticket','Another issue with the game.'),/wait/);
    assert.equal(db.ticket(t.id).status,'closed');
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('welcome delivery is deduplicated per membership, rejoining is a new welcome',()=>{
  const db=new Store(':memory:');
  db.queueWelcome('alice',100);db.queueWelcome('alice',100);
  assert.equal(db.pendingWelcomes().length,1);
  db.welcomeSent('alice',100);assert.equal(db.pendingWelcomes().length,0);
  db.queueWelcome('alice',100);assert.equal(db.pendingWelcomes().length,0);
  db.queueWelcome('alice',200);assert.equal(db.pendingWelcomes().length,1);
  db.close();
});

test('only owner or exact moderator role can change statuses',()=>{
  const member=(id,roles)=>({id,roles:{cache:new Map(roles.map(r=>[r,{}]))}});
  assert.equal(isStaff(member('owner',[]),'owner','mod'),true);
  assert.equal(isStaff(member('alice',['mod']),'owner','mod'),true);
  assert.equal(isStaff(member('bob',['crew','updates']),'owner','mod'),false);
});

test('private ticket permissions exclude ordinary members and other ticket owners',()=>{
  const entries=ticketOverwrites('guild','bot','mod','alice');
  const effective=(id,roleIds=[])=>{
    let perms=new PermissionsBitField([P.ViewChannel,P.SendMessages,P.ReadMessageHistory]);
    if(id==='bot') perms.add([P.ManageChannels,P.ManageRoles]);
    for(const entry of entries.filter(e=>e.id==='guild')) {perms.remove(entry.deny??[]);perms.add(entry.allow??[]);}
    for(const entry of entries.filter(e=>roleIds.includes(e.id))) {perms.remove(entry.deny??[]);perms.add(entry.allow??[]);}
    for(const entry of entries.filter(e=>e.id===id)) {perms.remove(entry.deny??[]);perms.add(entry.allow??[]);}
    return perms;
  };
  assert.equal(effective('bob',['crew']).has(P.ViewChannel),false);
  assert.equal(effective('alice').has(P.ViewChannel),true);
  assert.equal(effective('staff',['mod']).has(P.ViewChannel),true);
  assert.equal(effective('bot').has(P.ManageChannels),true);
  assert.equal(effective('alice').has(P.ManageChannels),false);
  assert.equal(effective('alice').has(P.CreatePrivateThreads),false);
  assert.equal(entries.some(e=>(e.allow??[]).includes(P.Administrator)),false);
  assert.equal(entries.some(e=>(e.allow??[]).includes(P.ManageRoles)),false);
});

test('all Discord UI payloads serialize and user text cannot ping everyone',()=>{
  const serialize=p=>{
    p.embeds?.forEach(e=>e.toJSON());p.components?.forEach(c=>c.toJSON());return p;
  };
  serialize(panel('ideas'));serialize(panel('help'));
  modal('suggestion').toJSON();modal('ticket').toJSON();
  for(const status of STATUSES) {
    const post=serialize(suggestionPost({id:1,author:'123',title:'@everyone idea',detail:'Hey @here, test this!',status,created:Date.now()},{yes:5,no:2}));
    assert.equal(post.embeds[0].toJSON().description.includes('@here'),false);
  }
  serialize(ticketPost({id:1,owner:'123',subject:'Help',detail:'The game is not loading.'}));
  const welcome=serialize(welcomePayload({id:'123',user:{displayAvatarURL:()=> 'https://cdn.discordapp.com/embed/avatars/0.png'}},{rules:'111',chat:'222',ideas:'333'},'444'));
  assert.equal(welcome.components[0].toJSON().components[0].url,'https://miwale.com');
  assert.deepEqual(welcome.allowedMentions.users,['123']);
});

test('locks serialize same-resource updates and recover from failures',async()=>{
  const locks=new Locks(),events=[];
  const a=locks.run('vote',async()=>{events.push(1);await new Promise(r=>setTimeout(r,10));events.push(2);throw Error('test');});
  const b=locks.run('vote',()=>events.push(3));
  await assert.rejects(a);await b;
  assert.deepEqual(events,[1,2,3]);assert.equal(locks.pending.size,0);
});

test('empty/oversized user text is rejected before persisting',()=>{
  const db=new Store(':memory:');
  assert.throws(()=>db.createSuggestion('alice','   ','          '),/title/);
  assert.throws(()=>db.reserveTicket('alice','x'.repeat(101),'Enough description here'),/title/);
  db.close();
});

test('jam roles queue once per join and champions are recorded per podium place',()=>{
  const dir=mkdtempSync(join(tmpdir(),'miwale-test-'));
  const db=new Store(join(dir,'bot.sqlite'));
  try {
    db.queueRoles('alice',1,true); db.queueRoles('alice',1,false); db.queueRoles('bob',2);
    assert.deepEqual(db.pendingRoles().map(r=>[r.user,r.jam]),[['alice',1],['bob',0]]);
    db.rolesDone('alice',1);
    assert.deepEqual(db.pendingRoles().map(r=>r.user),['bob']);
    const c=db.addChampion('alice','Weekly Jam #1',1,'https://example.itch.io/game');
    assert.equal(c.place,1);
    assert.throws(()=>db.addChampion('alice','Weekly Jam #1',1),/already/);
    assert.throws(()=>db.addChampion('alice','Weekly Jam #1',4),/Place/);
    db.addChampion('alice','Weekly Jam #2',3);
    assert.equal(db.championCount('alice'),2);
    const post=championPost(c,2).embeds[0].toJSON();
    assert.match(post.title,/🥇 1st place · Weekly Jam #1/);
    assert.match(post.description,/<@alice>.*\n.*2/s);
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('jam panel links the chat and only shows the itch.io button when configured',()=>{
  const without=jamPanel({jamChat:'123',jamUrl:''});
  assert.match(without.embeds[0].toJSON().description,/<#123>/);
  assert.equal(without.components[0].toJSON().components.length,2);
  assert.equal(jamPanel({jamChat:'123',jamUrl:'https://itch.io/jam/x'}).components[0].toJSON().components.length,3);
  const welcome=welcomePayload({id:'1',user:{displayAvatarURL:()=>'https://cdn.discordapp.com/x.png'}},{rules:'r',chat:'c',ideas:'i',jamChat:'j'},'h');
  assert.match(welcome.embeds[0].toJSON().description,/<#j>/);
});

test('jam news: start, 24h reminder and end are due once, old jams stay silent',async()=>{
  const { dueEvents, jamAnnouncement }=await import('../src/jamwatch.mjs');
  const jam={id:'j',name:'Jam',thema:'Torch',start:'2026-10-17T03:00:00Z',abgabe:'2026-10-31T03:00:00Z'};
  const t=iso=>Date.parse(iso), none=()=>false;
  assert.deepEqual(dueEvents([jam],t('2026-10-17T04:00:00Z'),none).map(e=>e.type),['start']);
  assert.deepEqual(dueEvents([jam],t('2026-10-30T10:00:00Z'),none).map(e=>e.type),['reminder']);
  assert.deepEqual(dueEvents([jam],t('2026-10-31T05:00:00Z'),none).map(e=>e.type),['end']);
  assert.equal(dueEvents([jam],t('2026-11-20T00:00:00Z'),none).length,0);
  assert.equal(dueEvents([jam],t('2026-10-17T04:00:00Z'),k=>k==='jamwatch:j:start').length,0);
  assert.equal(dueEvents([{id:'x',start:null,abgabe:null}],Date.now(),none).length,0);
  assert.equal(jamAnnouncement('start',jam,'123').content,'<@&123>');
});

test('weekly jam: #2-#5 old times, from #6 Friday 13:00 to Wednesday 18:00 Berlin time',async()=>{
  const { weeklyJams }=await import('../src/jamwatch.mjs');
  const j=weeklyJams(Date.parse('2026-11-21T12:00:00Z')).find(x=>x.id==='weekly-2');
  assert.equal(j.start,'2026-11-20T17:00:00.000Z'); assert.equal(j.abgabe,'2026-11-22T17:00:00.000Z');
  const s=weeklyJams(Date.parse('2027-04-03T12:00:00Z')).find(x=>x.id==='weekly-21');
  assert.equal(s.start,'2027-04-02T11:00:00.000Z'); assert.equal(s.abgabe,'2027-04-07T16:00:00.000Z');
  assert.equal(j.itch,'https://itch.io/jam/miwale-weekly-ai-game-jam-2');
  const four=weeklyJams(Date.parse('2026-12-07T12:00:00Z')).find(x=>x.id==='weekly-4');
  assert.equal(four.start,'2026-12-04T17:00:00.000Z'); assert.equal(four.abgabe,'2026-12-09T17:00:00.000Z');
  const five=weeklyJams(Date.parse('2026-12-12T12:00:00Z')).find(x=>x.id==='weekly-5');
  assert.equal(five.start,'2026-12-11T17:00:00.000Z'); assert.equal(five.abgabe,'2026-12-16T17:00:00.000Z');
  const six=weeklyJams(Date.parse('2026-12-19T12:00:00Z')).find(x=>x.id==='weekly-6');
  assert.equal(six.start,'2026-12-18T12:00:00.000Z'); assert.equal(six.abgabe,'2026-12-23T17:00:00.000Z');
  const seven=weeklyJams(Date.parse('2026-12-24T12:00:00Z')).find(x=>x.id==='weekly-7');
  assert.equal(seven.start,'2026-12-25T12:00:00.000Z'); assert.equal(seven.abgabe,'2026-12-30T17:00:00.000Z');
});
