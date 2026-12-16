import test from 'node:test';
import assert from 'node:assert/strict';
import { createMuxAdapter } from '../src/index.ts';

function fixture() {
  const listeners = new Set(), events = [];
  const api = {
    async open(id, source) { events.push([id, 'open', source.playbackToken]); },
    async command(...args) { events.push(args); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  const adapter = createMuxAdapter(api);
  return { api, adapter, events, listeners };
}
const source = { provider:'mux', playbackId:'film', tokens:{ playback:'signed' } };
test('signed playback and command order survive delayed native open', async () => {
  const {adapter,events,listeners} = fixture();
  const s = adapter.open(source, () => {});
  await Promise.all([s.command('seekTo', 23), s.command('play')]);
  await Promise.all([s.release(),s.release()]);
  assert.deepEqual(events.map(([, ...args]) => args), [['open','signed'],['seekTo',23],['play',0],['release',0]]);
  assert.equal(listeners.size,0);
  await assert.rejects(s.command('play'));
});
test('stale updates and queued play cannot escape a closed session', async () => {
  const {adapter,events,listeners} = fixture();
  const updates = [];
  const s = adapter.open(source, v => updates.push(v));
  const fn = [...listeners][0];
  fn({ id:'other' }); fn({ id:s.id, currentTime:3 });
  const play = s.command('play');
  await s.release(); await play;
  fn({id:s.id, currentTime:4});
  assert.deepEqual(updates,[{currentTime:3}]);
  assert.deepEqual(events.map(e=>e[1]),['open','release']);
});
test('missing module and protected video never start a decoder', () => {
  const {adapter,listeners} = fixture();
  assert.equal(createMuxAdapter(null), undefined);
  assert.throws(()=>adapter.open({...source,tokens:{drm:'protected'}},()=>{}), /secure/);
  assert.equal(listeners.size,0);
});
test('failed initialization is reported and release remains safe', async () => {
  const {api,adapter,listeners} = fixture();
  api.open = async () => { throw new Error('failed'); };
  const s = adapter.open(source,()=>{});
  await assert.rejects(s.command('pause'),/failed/);
  await s.release();
  assert.equal(listeners.size,0);
});

import { createMuxGuideLoader } from '../src/index.ts';
test('guide requests the selected section only and maps Mux response times', async () => {
  const requests = [];
  const signal = new AbortController().signal;
  const responses = {
    'summarize': {title:'Earth',description:'Orbit'},
    'chapters': [{title:'Start', startTime:0}],
    'key-moments': [{title:'Sunrise', startTime:4, endTime:10}],
    'transcript': {cues:[{text:'Hello',startTime:1,endTime:2}, {startTime:-3,text:'bad'}]},
  };
  const load = createMuxGuideLoader({baseUrl:'https://app.example/api/',assetId: id => id + '-asset',
    request: async (url, init) => {
      assert.equal(init.signal,signal);
      assert.equal(init.body,'{"assetId":"p-asset"}');
      requests.push(url);
      return Response.json(responses[url.split('/').at(-1)]);
    }});
  assert.equal(requests.length,0);
  assert.deepEqual(await load('moments','p',signal),[{start:4,end:10,text:'Sunrise'}]);
  assert.deepEqual(requests,['https://app.example/api/mux/robots/key-moments']);
  assert.equal(await load('summary','p',signal),'Earth\n\nOrbit');
  assert.deepEqual(await load('chapters','p',signal),[{start:0,text:'Start'}]);
  assert.deepEqual(await load('transcript','p',signal),[{start:1,end:2,text:'Hello'}]);
});
test('a failed guide request never displays backend details',async()=>{
  const load = createMuxGuideLoader({baseUrl:'https://app.example',assetId:()=> 'asset',
    request: async()=>new Response('secret',{status:403})});
  await assert.rejects(load('summary','id',new AbortController().signal),/^Error: Video guide unavailable\.$/);
});
