const test = require('node:test');
const assert = require('node:assert/strict');
const { famichikiRecipe, addFamichiki } = require('../src/famichiki.js');

test('adds a recipe without modifying existing data and guards source id', () => {
  const existing = [{ name: 'Altes Rezept', ingredients: [['Salz', '2 g']] }];
  const before = structuredClone(existing);
  const result = addFamichiki(existing);
  assert.deepEqual(existing, before);
  assert.deepEqual(result[0], before[0]);
  assert.equal(result.length, 2);
  assert.equal(result[1].sourceVideoId, 'dET4bAfwcy0');
  assert.equal(addFamichiki(result).length, 2);
  assert.equal(addFamichiki([{ sourceVideoId: 'dET4bAfwcy0', name: 'Bearbeitet' }]).length, 1);
  result[1].ingredients[0][0] = 'changed';
  assert.notEqual(famichikiRecipe.ingredients[0][0], 'changed');
});

test('contains exact ingredient quantities, groups and safe preparation', () => {
  assert.deepEqual(famichikiRecipe.ingredients, [
    ['Hähnchenoberkeule (Fleisch)', '280 g'],
    ['Salz (Marinade)', '1,5 g'], ['Zucker (Marinade)', '2,6 g'], ['MSG (Marinade)', '1 g'],
    ['Knoblauchpulver (Marinade)', '1 g'], ['Knoblauchpaste (Marinade)', '1,2 g'],
    ['Sojasauce (Marinade)', '5,9 g'], ['Essig (Marinade)', '1,2 g'], ['Natron (Marinade)', '0,9 g'],
    ['Zitronensäure (Marinade)', '0,5 g'], ['Wasser (Marinade)', '52 g'], ['Mehl (Marinade)', '34 g'],
    ['Salz (Panade)', '6 g'], ['Zucker (Panade)', '2 g'], ['MSG (Panade)', '3 g'],
    ['Backpulver (Panade)', '2 g'], ['Magermilchpulver (Panade)', '0,5 g'],
    ['Schwarzer Pfeffer (Panade)', '1 g'], ['Knoblauchpulver (Panade)', '0,1 g'],
    ['Paprikapulver (Panade)', '0,5 g'], ['Panko (Panade)', '1,1 g'], ['Maisstärke (Panade)', '3 g'],
    ['Mehl (Panade)', '92 g'], ['Verquirltes Ei (Panade)', '8 g'], ['Pflanzenöl (Panade)', '0,6 g'],
    ['Wasser (Panade)', '8,5 g'], ['Frittieröl', 'Menge nicht angegeben']
  ]);
  assert.equal(famichikiRecipe.servings, 4);
  const steps = famichikiRecipe.steps.join(' ');
  for (const expected of ['Kühlschrank', 'mindestens 3 Stunden', '170 °C 90 Sekunden', '140 °C 10 Minuten', '74 °C (165 °F)', 'Sicherheitsanpassung']) assert.ok(steps.includes(expected), expected);
  assert.throws(() => addFamichiki(null), TypeError);
});
