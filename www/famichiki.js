// Standalone offline data; loading this file does not alter saved recipes.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Famichiki = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const famichikiRecipe = {
    name: 'Famichiki',
    description: 'Japanisches knuspriges Hähnchen – ergibt 4 Stück.',
    meta: '4 Stück', tag: 'Hähnchen', icon: '🍗',
    sourceVideoId: 'dET4bAfwcy0',
    source: 'https://youtu.be/dET4bAfwcy0',
    servings: 4, titleImage: '', extraImages: [], checkedIngredients: [], activeStep: 0,
    ingredients: [
      ['Hähnchenoberkeule (Fleisch)', '280 g'],
      ['Salz (Marinade)', '1,5 g'], ['Zucker (Marinade)', '2,6 g'],
      ['MSG (Marinade)', '1 g'], ['Knoblauchpulver (Marinade)', '1 g'],
      ['Knoblauchpaste (Marinade)', '1,2 g'], ['Sojasauce (Marinade)', '5,9 g'],
      ['Essig (Marinade)', '1,2 g'], ['Natron (Marinade)', '0,9 g'],
      ['Zitronensäure (Marinade)', '0,5 g'], ['Wasser (Marinade)', '52 g'],
      ['Mehl (Marinade)', '34 g'],
      ['Salz (Panade)', '6 g'], ['Zucker (Panade)', '2 g'], ['MSG (Panade)', '3 g'],
      ['Backpulver (Panade)', '2 g'], ['Magermilchpulver (Panade)', '0,5 g'],
      ['Schwarzer Pfeffer (Panade)', '1 g'], ['Knoblauchpulver (Panade)', '0,1 g'],
      ['Paprikapulver (Panade)', '0,5 g'], ['Panko (Panade)', '1,1 g'],
      ['Maisstärke (Panade)', '3 g'], ['Mehl (Panade)', '92 g'],
      ['Verquirltes Ei (Panade)', '8 g'], ['Pflanzenöl (Panade)', '0,6 g'],
      ['Wasser (Panade)', '8,5 g'], ['Frittieröl', 'Menge nicht angegeben']
    ],
    steps: [
      'Hähnchen in vier Stücke schneiden.',
      'Alle Zutaten für die Marinade verrühren und das Hähnchen darin mindestens 3 Stunden im Kühlschrank marinieren. Sicherheitsanpassung: Das Video mariniert bei Raumtemperatur; stattdessen gekühlt marinieren.',
      'Die trockenen Zutaten der Panade vermischen. Verquirltes Ei, Pflanzenöl und Wasser hinzufügen und zu kleinen Klümpchen vermengen. Das marinierte Hähnchen darin panieren.',
      'Bei 170 °C 90 Sekunden frittieren, anschließend bei 140 °C 10 Minuten im Ofen garen.',
      'Sicherheitsanpassung: Mit einem Geflügelthermometer an der dicksten Stelle jedes Stücks mindestens 74 °C (165 °F) Kerntemperatur prüfen. Falls nötig weitergaren, bis diese Temperatur erreicht ist.'
    ]
  };
  function addFamichiki(recipes) {
    if (!Array.isArray(recipes)) throw new TypeError('recipes must be an array');
    if (recipes.some(recipe => recipe && recipe.sourceVideoId === famichikiRecipe.sourceVideoId)) return recipes.slice();
    return recipes.concat(JSON.parse(JSON.stringify(famichikiRecipe)));
  }
  return { famichikiRecipe, addFamichiki };
});
