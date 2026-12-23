// Run with src/index.html on a disposable, isolated HTTP origin and browser profile.
// OCR and local AI are deterministic stubs: this does NOT measure OCR/model accuracy.
// Expected red until quantity/ingredient association and trailing notes are handled.
(async () => {
  const $ = s => document.querySelector(s);
  const file = new File(['stub'], 'scan.jpg', {type: 'image/jpeg'});
  const failures = [];
  const check = (condition, message) => { if (!condition) failures.push(message); };
  const box = (text, top) => ({text, left: 20, top, width: 250, height: 20});
  const lines = [box('Eiersalat',10), box('Zutaten',50), box('2 Eier',80),
    box('3 Tomaten',110), box('Zubereitung',150), box('Alles schneiden.',180),
    box('Tipp: Mit Brot servieren.',220)];
  const raw = lines.map(x => x.text).join('\n');
  async function scan(result) {
    window.Capacitor = {Plugins: {
      Ocr: {recognize: async () => ({text:raw, lines, width:700, height:500})},
      LocalLlm: {analyzeRecipe: async () => ({text:JSON.stringify(result)})}
    }};
    await openOcrReview(file, 'photo');
    return {ingredients: $('#formIngredients').value, steps: $('#formSteps').value,
      status: $('#photoImportStatus').textContent, raw: $('#photoImportRaw').value};
  }
  const correct = await scan({title:'Eiersalat', ingredients:['2 Eier','3 Tomaten'], steps:['Alles schneiden.']});
  check(correct.ingredients.includes('2 Eier') && correct.ingredients.includes('3 Tomaten'),
    'control: faithful AI quantities should reach the editor: '+JSON.stringify(correct));
  check(correct.raw === raw, 'control: OCR text must remain available');
  const swapped = await scan({title:'Eiersalat', ingredients:['3 Eier','2 Tomaten'], steps:['Alles schneiden.']});
  check(!(swapped.ingredients.includes('3 Eier') || swapped.ingredients.includes('2 Tomaten')) || /prüfen|abweich|unsicher|warn/i.test(swapped.status),
    'swapped quantities silently accepted: '+JSON.stringify(swapped));
  const note = await scan({title:'Eiersalat', ingredients:['2 Eier','3 Tomaten'], steps:['Alles schneiden.','Tipp: Mit Brot servieren.']});
  check(!/Tipp: Mit Brot servieren\./.test(note.steps),
    'trailing tip classified as preparation step: '+JSON.stringify(note));
  check(note.raw === raw, 'trailing note must remain available in raw OCR');
  const interleavedLines = [box('Eiersalat',10), box('Zutaten',50), box('2 Eier',80),
    box('3 Tomaten',110), box('Zubereitung',150), box('Alles schneiden.',180),
    box('Tipp: Mit Brot servieren.',220), box('Danach alles mischen.',260),
    box('Anschließend kalt stellen.',300)];
  const interleavedRaw = interleavedLines.map(x => x.text).join('\n');
  const plain = classifyRecipeText(interleavedRaw);
  const layout = classifyRecipeLayout(interleavedRaw, interleavedLines);
  for (const [name, result] of [['text', plain], ['layout', layout]]) {
    check(result.steps.includes('Danach alles mischen.') && result.steps.includes('Anschließend kalt stellen.'),
      name+': steps after note were lost: '+JSON.stringify(result));
    check(!result.steps.includes('Tipp: Mit Brot servieren.'), name+': note became a step');
  }
  window.Capacitor = {Plugins: {
    Ocr: {recognize: async () => ({text:interleavedRaw, lines:interleavedLines, width:700, height:500})},
    LocalLlm: {analyzeRecipe: async () => ({text:JSON.stringify({title:'Eiersalat', ingredients:['2 Eier','3 Tomaten'], steps:['Alles schneiden.\nTipp: Mit Brot servieren.\nDanach alles mischen.\nAnschließend kalt stellen.']})})}
  }};
  await openOcrReview(file, 'photo');
  const interleaved = {steps: $('#formSteps').value, raw: $('#photoImportRaw').value};
  check(interleaved.steps.includes('Danach alles mischen.') && interleaved.steps.includes('Anschließend kalt stellen.'),
    'AI: steps after note were lost: '+JSON.stringify(interleaved));
  check(!interleaved.steps.includes('Tipp: Mit Brot servieren.'), 'AI: note became a step');
  check(interleaved.raw === interleavedRaw, 'interleaved note and steps must remain in raw OCR');
  const multilineRaw = ['Eiersalat','Zutaten','2 Eier','Zubereitung','1. Eier schneiden.',
    'Tipp: Mit Brot servieren.','Auch mit Salat lecker.','2. Danach alles mischen.'].join('\n');
  const pdfParsed = classifyPdfRecipe(multilineRaw);
  check(pdfParsed.steps.includes('Danach alles mischen.'), 'PDF: numbered step after multiline note lost: '+JSON.stringify(pdfParsed));
  check(!pdfParsed.steps.includes('Tipp: Mit Brot servieren.'), 'PDF: note marker became a step');
  check(pdfParsed.steps.includes('Auch mit Salat lecker.'), 'PDF: ambiguous continuation must not be silently deleted');
  const originalReadPdfText = readPdfText;
  try {
    readPdfText = async (_file,onPage) => {const pages=[{page:1,text:multilineRaw}];onPage(pages);return pages;};
    $('#pdfUseAi').checked = false;
    await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
    check($('#formSteps').value.includes('Danach alles mischen.'), 'PDF import: later step lost');
    check($('#photoImportRaw').value===multilineRaw, 'PDF import: raw multiline note lost');
    check(/mehrzeilige notizen/i.test($('#photoImportStatus').textContent), 'PDF import: ambiguity warning missing');
  } finally { readPdfText = originalReadPdfText; }
  const multilineLines = multilineRaw.split('\n').map((text,i)=>box(text,10+i*40));
  window.Capacitor = {Plugins:{Ocr:{recognize:async()=>({text:multilineRaw,lines:multilineLines,width:700,height:500})}}};
  await openOcrReview(file,'photo');
  check($('#formSteps').value.includes('Danach alles mischen.'), 'photo: numbered step after multiline note lost');
  check($('#photoImportRaw').value===multilineRaw, 'photo: multiline note must remain in raw OCR');
  check(/prüfen|unsicher|warn/i.test($('#photoImportStatus').textContent), 'photo: ambiguous continuation requires review');
  for (const heading of ['Tipp','Hinweis','Notiz','Tipps','Hinweise','Notizen']) {
    const source = ['Eiersalat','Zutaten','2 Eier','Zubereitung','1. Eier schneiden.',heading,
      'Auch mit Salat lecker.','2. Danach alles mischen.'].join('\n');
    const boxes = source.split('\n').map((text,i)=>box(text,10+i*40));
    for (const [name, result] of [['text',classifyRecipeText(source)],['layout',classifyRecipeLayout(source,boxes)],['pdf',classifyPdfRecipe(source)]]) {
      check(!result.steps.split(/\n/).some(line=>new RegExp('(?:^|\\s)'+heading+'(?:$|\\s)','i').test(line)), name+': bare heading mixed into steps: '+JSON.stringify(result));
      check(result.steps.includes('Auch mit Salat lecker.') && result.steps.includes('Danach alles mischen.'), name+': following text lost: '+JSON.stringify(result));
      check(result.steps.indexOf('Eier schneiden.') < result.steps.indexOf('Auch mit Salat lecker.') && result.steps.indexOf('Auch mit Salat lecker.') < result.steps.indexOf('Danach alles mischen.'), name+': source order changed: '+JSON.stringify(result));
    }
    window.Capacitor = {Plugins:{Ocr:{recognize:async()=>({text:source,lines:boxes,width:700,height:500})}}};
    await openOcrReview(file,'photo');
    check(!$('#formSteps').value.split(/\n/).some(line=>new RegExp('(?:^|\\s)'+heading+'(?:$|\\s)','i').test(line)), 'photo: bare heading became a step');
    check($('#formSteps').value.includes('Danach alles mischen.') && $('#formSteps').value.includes('Auch mit Salat lecker.'), 'photo: following text lost');
    check($('#formSteps').value.indexOf('Eier schneiden.') < $('#formSteps').value.indexOf('Auch mit Salat lecker.') && $('#formSteps').value.indexOf('Auch mit Salat lecker.') < $('#formSteps').value.indexOf('Danach alles mischen.'), 'photo: source order changed');
    check($('#photoImportRaw').value===source && /mehrzeilige notizen/i.test($('#photoImportStatus').textContent), 'photo: raw or warning missing');
    try {
      readPdfText = async (_file,onPage) => {const pages=[{page:1,text:source}];onPage(pages);return pages;};
      $('#pdfUseAi').checked = false;
      await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
      check(!$('#formSteps').value.split(/\n/).some(line=>new RegExp('(?:^|\\s)'+heading+'(?:$|\\s)','i').test(line)), 'PDF: bare heading became a step');
      check($('#formSteps').value.includes('Danach alles mischen.') && $('#formSteps').value.includes('Auch mit Salat lecker.'), 'PDF: following text lost');
      check($('#formSteps').value.indexOf('Eier schneiden.') < $('#formSteps').value.indexOf('Auch mit Salat lecker.') && $('#formSteps').value.indexOf('Auch mit Salat lecker.') < $('#formSteps').value.indexOf('Danach alles mischen.'), 'PDF: source order changed');
      check($('#photoImportRaw').value===source && /mehrzeilige notizen/i.test($('#photoImportStatus').textContent), 'PDF: raw or warning missing');
    } finally { readPdfText = originalReadPdfText; }
  }
  const numberedRaw = ['Eiersalat','Zutaten','2 Eier','Zubereitung','2. Alles mischen.','1. Eier schneiden.','3. Kalt stellen.'].join('\n');
  const numberedBoxes = numberedRaw.split('\n').map((text,i)=>box(text,10+i*40));
  const ordered = value => value.indexOf('Eier schneiden.') < value.indexOf('Alles mischen.') && value.indexOf('Alles mischen.') < value.indexOf('Kalt stellen.');
  for (const [name, result] of [['text',classifyRecipeText(numberedRaw)],['layout',classifyRecipeLayout(numberedRaw,numberedBoxes)],['pdf',classifyPdfRecipe(numberedRaw)]])
    check(ordered(result.steps), name+': numbered steps not sorted: '+JSON.stringify(result));
  window.Capacitor = {Plugins:{Ocr:{recognize:async()=>({text:numberedRaw,lines:numberedBoxes,width:700,height:500})}}};
  await openOcrReview(file,'photo');
  check(ordered($('#formSteps').value), 'photo: numbered steps not sorted');
  window.Capacitor.Plugins.LocalLlm={analyzeRecipe:async()=>({text:JSON.stringify({title:'Eiersalat',ingredients:['2 Eier'],steps:['Alles mischen.','Eier schneiden.','Kalt stellen.']})})};
  await openOcrReview(file,'photo');
  check(ordered($('#formSteps').value), 'photo: AI undid safe numbered ordering');
  try {
    readPdfText = async (_file,onPage) => {const pages=[{page:1,text:numberedRaw}];onPage(pages);return pages;};
    $('#pdfUseAi').checked = false;
    await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
    check(ordered($('#formSteps').value), 'PDF import: numbered steps not sorted');
  } finally { readPdfText = originalReadPdfText; }
  for (const stepLines of [
    ['2. Alles mischen.','Hinweis','Auch mit Salat lecker.','1. Eier schneiden.','3. Kalt stellen.'],
    ['2. Alles mischen.','1. Eier schneiden.','1. Kalt stellen.'],
    ['3. Alles mischen.','1. Eier schneiden.']
  ]) {
    const source=['Eiersalat','Zutaten','2 Eier','Zubereitung',...stepLines].join('\n');
    const boxes=source.split('\n').map((text,i)=>box(text,10+i*40));
    for (const [name,result] of [['text',classifyRecipeText(source)],['layout',classifyRecipeLayout(source,boxes)],['pdf',classifyPdfRecipe(source)]])
      check(result.steps.indexOf('Alles mischen.')<result.steps.indexOf('Eier schneiden.'), name+': ambiguous order changed: '+JSON.stringify(result));
    window.Capacitor={Plugins:{Ocr:{recognize:async()=>({text:source,lines:boxes,width:700,height:500})}}};
    await openOcrReview(file,'photo');
    check($('#formSteps').value.indexOf('Alles mischen.')<$('#formSteps').value.indexOf('Eier schneiden.') && /uneindeutige schrittnummerierung/i.test($('#photoImportStatus').textContent), 'photo: ambiguity/order warning missing');
    try {
      readPdfText=async (_file,onPage)=>{const pages=[{page:1,text:source}];onPage(pages);return pages;};
      await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
      check($('#formSteps').value.indexOf('Alles mischen.')<$('#formSteps').value.indexOf('Eier schneiden.') && /uneindeutige schrittnummerierung/i.test($('#photoImportStatus').textContent), 'PDF: ambiguity/order warning missing');
    } finally { readPdfText=originalReadPdfText; }
  }
  for (const [label, stepLines, expected, warning] of [
    ['unnumbered', ['Alles schneiden.','Danach mischen.'], ['Alles schneiden.','Danach mischen.'], false],
    ['duplicate hyphen numbers', ['2- Alles mischen.','1- Eier schneiden.','1- Kalt stellen.'], ['Alles mischen.','Eier schneiden.','Kalt stellen.'], true],
    ['wrapped numbered paragraph', ['1. Eier gründlich','schneiden.','2. Alles mischen.'], ['Eier gründlich schneiden.','Alles mischen.'], true]
  ]) {
    const source=['Eiersalat','Zutaten','2 Eier','Zubereitung',...stepLines].join('\n');
    const parsed=classifyPdfRecipe(source);
    check(JSON.stringify(parsed.steps.split('\n'))===JSON.stringify(expected), 'PDF '+label+': wrong step boundaries: '+JSON.stringify(parsed.steps));
    try {
      readPdfText=async (_file,onPage)=>{const pages=[{page:1,text:source}];onPage(pages);return pages;};
      $('#pdfUseAi').checked=false;
      await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
      check(JSON.stringify(getEditorSteps())===JSON.stringify(expected), 'PDF import '+label+': wrong editor steps: '+JSON.stringify(getEditorSteps()));
      check($('#photoImportRaw').value===source, 'PDF import '+label+': raw text changed');
      if(warning)check(/uneindeutige schrittnummerierung/i.test($('#photoImportStatus').textContent), 'PDF import '+label+': warning missing');
    } finally { readPdfText=originalReadPdfText; }
  }
  for (const suffix of [['Rezept online ansehen'], ['Tipp: Mit Brot servieren.']]) {
    const source=numberedRaw+'\n'+suffix.join('\n');
    const parsed=classifyPdfRecipe(source);
    check(ordered(parsed.steps), 'PDF suffix: numbered steps not sorted: '+JSON.stringify(parsed.steps));
    try {
      readPdfText=async (_file,onPage)=>{const pages=[{page:1,text:source}];onPage(pages);return pages;};
      $('#pdfUseAi').checked=false;
      await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
      check(ordered($('#formSteps').value), 'PDF suffix: editor order incorrect');
      check(!/uneindeutige schrittnummerierung/i.test($('#photoImportStatus').textContent), 'PDF suffix: false numbering warning');
      check($('#photoImportRaw').value===source, 'PDF suffix: raw text changed');
    } finally { readPdfText=originalReadPdfText; }
  }
  for (const extra of [[], ['Unklare zusätzliche Zeile.']]) {
    const source=['Eiersalat','Zutaten','2 Eier','Zubereitung','1. Eier schneiden.','2. Alles mischen.','3. Kalt stellen.','Rezept online ansehen',...extra,'4. Danach servieren.'].join('\n');
    const parsed=classifyPdfRecipe(source);
    check(parsed.steps.includes('Danach servieren.') && !parsed.steps.includes('Rezept online ansehen'), 'PDF interleaved footer: lost step or footer became step: '+JSON.stringify(parsed));
    if(extra.length)check(parsed.steps.includes(extra[0]), 'PDF interleaved footer: ambiguous line lost');
    try {
      readPdfText=async (_file,onPage)=>{const pages=[{page:1,text:source}];onPage(pages);return pages;};
      $('#pdfUseAi').checked=false;
      await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
      check($('#formSteps').value.includes('Danach servieren.') && !$('#formSteps').value.includes('Rezept online ansehen'), 'PDF import interleaved footer: lost step or footer became step');
      check($('#photoImportRaw').value===source, 'PDF interleaved footer: raw text changed');
      if(extra.length)check($('#formSteps').value.includes(extra[0]) && /uneindeutige schrittnummerierung/i.test($('#photoImportStatus').textContent), 'PDF interleaved footer: ambiguous line or warning missing');
    } finally { readPdfText=originalReadPdfText; }
  }
  const bulletSource=['Eiersalat','Zutaten','2 Eier','Zubereitung','- Schneiden','• Mischen','* Backen'].join('\n');
  try {
    readPdfText=async (_file,onPage)=>{const pages=[{page:1,text:bulletSource}];onPage(pages);return pages;};
    await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
    check(JSON.stringify(getEditorSteps())===JSON.stringify(['Schneiden','Mischen','Backen']), 'PDF bullets retained in editor steps: '+JSON.stringify(getEditorSteps()));
  } finally { readPdfText=originalReadPdfText; }
  const ambiguousSuffix=numberedRaw+'\nTipp: Servieren.\nAuch mit Salat lecker.';
  const ambiguousParsed=classifyPdfRecipe(ambiguousSuffix);
  check(ambiguousParsed.steps.includes('Auch mit Salat lecker.') && ambiguousParsed.steps.indexOf('Alles mischen.')<ambiguousParsed.steps.indexOf('Eier schneiden.'), 'PDF ambiguous trailing note lost or reordered: '+JSON.stringify(ambiguousParsed));
  try {
    readPdfText=async (_file,onPage)=>{const pages=[{page:1,text:ambiguousSuffix}];onPage(pages);return pages;};
    $('#pdfUseAi').checked=false;
    await openOcrReview(new File(['stub'],'rezept.pdf',{type:'application/pdf'}),'pdf');
    check($('#formSteps').value.includes('Auch mit Salat lecker.') && !ordered($('#formSteps').value), 'PDF ambiguous trailing note: content lost or reordered');
    check(/mehrzeilige notizen/i.test($('#photoImportStatus').textContent) && /uneindeutige schrittnummerierung/i.test($('#photoImportStatus').textContent), 'PDF ambiguous trailing note: warnings missing');
    check($('#photoImportRaw').value===ambiguousSuffix, 'PDF ambiguous trailing note: raw text changed');
  } finally { readPdfText=originalReadPdfText; }
  if (failures.length) throw Error(failures.join('\n'));
  return 'scan quality browser regressions passed (simulated OCR and AI)';
})()
