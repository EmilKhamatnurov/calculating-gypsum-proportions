import test from 'node:test';
import assert from 'node:assert/strict';
import { recipe, massFromMixingWater, massFromMoldVolume, splitRecipe, rebalanceShares } from './calc.js';

test('supplied G-16 example', () => {
  assert.deepEqual(recipe(300, 'strong', 3), {gypsum:300, additive:9, water:75, pigment:15, waterPerKg:250});
});
test('all classic water table entries', () => {
  assert.deepEqual([1,2,3,4].map(p => recipe(1000,'strong',p).water), [365,300,250,225]);
  assert.deepEqual([1,2,3,4].map(p => recipe(1000,'standard',p).water), [510,450,390,340]);
});
test('splits preserve totals', () => {
  const parts = splitRecipe(300,'strong',3,[{share:20},{share:80}]);
  assert.equal(parts.reduce((sum,p) => sum+p.gypsum,0),300);
  assert.equal(parts.reduce((sum,p) => sum+p.additive,0),9);
  assert.equal(parts.reduce((sum,p) => sum+p.water,0),75);
  assert.equal(parts.reduce((sum,p) => sum+p.pigment,0),15);
});
test('water inverse and mold estimate', () => {
  assert.equal(massFromMixingWater(75,'strong',3),300);
  assert.equal(massFromMoldVolume(200,1.5,5),315);
});
test('invalid shares rejected', () => assert.throws(() => splitRecipe(300,'strong',3,[{share:60},{share:30}])));
test('changing one color redistributes other shares proportionally', () => {
  assert.deepEqual(rebalanceShares([40,40,20], 0, 70), [70,20,10]);
  assert.deepEqual(rebalanceShares([50,50], 1, 25), [75,25]);
  assert.deepEqual(rebalanceShares([100,0,0], 0, 50), [50,25,25]);
});
