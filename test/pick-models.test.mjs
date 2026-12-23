import test from 'node:test';
import assert from 'node:assert/strict';
import { NEEDS, activePresets } from '../scripts/pick.mjs';
import { modelKey, modelAnchors, isGenericModel } from '../scripts/models.mjs';

const need = (id, flags) => NEEDS.find((n) => n.id === id).test(flags);

test('고르기: 모르는 값은 맞음으로 치지 않는다', () => {
  assert.equal(need('wm', { watermark: 'none' }), 'y');
  assert.equal(need('wm', { watermark: 'invisible' }), 'y');
  assert.equal(need('wm', { watermark: 'visible' }), 'n');
  for (const id of ['wm', 'login', 'com', 'daily']) assert.equal(need(id, { watermark: 'unknown', reset: 'unknown', commercial: null }), 'u');
  assert.equal(need('daily', { reset: 'once' }), 'n');
});

test('고르기: 무료가 끝난 곳은 세지 않고, 맞는 곳이 없는 일은 뺀다', () => {
  const t = (status) => ({ status, category: 'video', flags: { watermark: 'none', reset: 'once', login: true, commercial: null } });
  assert.deepEqual(activePresets([t('active'), t('ended')]).map((p) => [p.cat, p.need, p.count]), [['video', 'wm', 1]]);
});

test('모델: 표기 차이는 같은 모델, 버전 차이는 다른 모델', () => {
  assert.equal(modelKey('Z-Image-Turbo'), modelKey('Z-Image Turbo (무료)'));
  assert.equal(modelKey('Claude 4.5 Haiku'), modelKey('Claude Haiku 4.5'));
  assert.notEqual(modelKey('Veo 3.1'), modelKey('Veo 3.1 Fast'));
});

test('모델: 이름을 모르는 모델은 비교표를 만들지 않는다', () => {
  assert.ok(isGenericModel('Auto'));
  assert.ok(isGenericModel('모델명 비공개'));
  assert.ok(!isGenericModel('Veo 3.1'));
  const two = [{}, {}];
  assert.deepEqual(modelAnchors({ a: { label: 'Veo 3.1', cat: 'video', list: two }, b: { label: '불명', cat: 'code', list: two }, c: { label: 'Sora 2', cat: 'video', list: [{}] } }), { a: 'video-veo-3-1' });
});
