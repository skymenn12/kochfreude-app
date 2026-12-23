// Evaluate this expression with browser-harness on a disposable HTTP origin.
// Set the viewport externally before evaluation. Do not use the legacy file:// runner.
(async () => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const fits = (el, label) => {
    const r = el.getBoundingClientRect();
    assert(r.left >= -1 && r.right <= document.documentElement.clientWidth + 1,
      `${label} exceeds viewport: ${r.left}..${r.right} / ${document.documentElement.clientWidth}`);
  };
  const noOverflow = label => assert(document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    `${label}: document overflow ${document.documentElement.scrollWidth} > ${document.documentElement.clientWidth}`);
  document.querySelectorAll('.overlay.open').forEach(el => el.classList.remove('open'));
  document.querySelector('[data-view="recipes"]').click();
  noOverflow('recipes');
  document.querySelectorAll('.searchbar > *').forEach(el => fits(el, el.id));
  document.querySelector('#search').value = 'Kartoffel';
  document.querySelector('#search').dispatchEvent(new Event('input', {bubbles:true}));
  assert(document.querySelectorAll('.recipe').length > 0, 'search must find sample recipe');
  document.querySelector('#clearSearch').click();
  document.querySelector('.recipe').click();
  assert(document.querySelector('#detail').classList.contains('active'), 'recipe detail opens');
  noOverflow('detail');
  const detail = document.querySelector('.detail'), left = detail.children[0].getBoundingClientRect(), right = detail.children[1].getBoundingClientRect();
  // Media queries use the layout viewport (including a classic scrollbar), not clientWidth.
  if (matchMedia('(max-width: 980px)').matches) assert(right.top >= left.bottom - 1, 'narrow detail must stack');
  else assert(right.left >= left.right - 1, 'wide detail must place ingredients right of steps');

  const regressions = [];
  // Check the actual rendered text, not only the button's border box. A label can
  // overflow a narrow grid cell even when the button itself fits the viewport.
  for (const button of detail.querySelectorAll('.detail-actions button')) {
    const range = document.createRange();
    range.selectNodeContents(button);
    const box = button.getBoundingClientRect();
    for (const text of range.getClientRects()) {
      if (text.left < box.left - 1 || text.right > box.right + 1 ||
          text.top < box.top - 1 || text.bottom > box.bottom + 1) {
        regressions.push(`${button.textContent.trim()} text exceeds button: ${text.left}..${text.right} / ${box.left}..${box.right}`);
      }
    }
  }
  // Simulate a 150% CSS text-size override without changing viewport geometry.
  // Snapshot computed sizes first, so inherited sizes are not multiplied twice.
  const elements = [...document.querySelectorAll('*')];
  const styles = elements.map(el => el.getAttribute('style'));
  const fontSizes = elements.map(el => parseFloat(getComputedStyle(el).fontSize));
  try {
    elements.forEach((el, i) => el.style.setProperty('font-size', `${fontSizes[i] * 1.5}px`, 'important'));
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
      regressions.push(`detail at 150% text: document overflow ${document.documentElement.scrollWidth} > ${document.documentElement.clientWidth}`);
    }
  } finally {
    elements.forEach((el, i) => styles[i] === null ? el.removeAttribute('style') : el.setAttribute('style', styles[i]));
  }
  const images = document.querySelector('#stepImages');
  const previousImages = images.innerHTML;
  images.innerHTML = '<div class="step-image"><img alt="Test"></div>';
  const image = images.querySelector('img');
  image.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="300"><rect width="100" height="300" fill="red"/></svg>');
  await image.decode();
  assert(getComputedStyle(image).objectFit === 'contain', 'documentation image must not be cropped');
  assert(Math.abs(image.getBoundingClientRect().height / image.getBoundingClientRect().width - 3) < 0.05, 'documentation image retains its full aspect ratio');
  fits(image, 'documentation image');
  images.innerHTML = previousImages;
  document.querySelector('#editBtn').click();
  assert(document.querySelector('#editorModal').classList.contains('open'), 'editor opens');
  noOverflow('editor');
  for (const el of document.querySelectorAll('#editorModal input:not([type=file]), #editorModal select, #editorModal textarea')) fits(el, el.id || 'editor field');
  document.querySelector('#closeEditor').click();
  document.querySelector('[data-view="recipes"]').click();
  document.querySelector('#settingsBtn').click();
  noOverflow('settings');
  document.querySelectorAll('.overlay.open .modal').forEach(el => fits(el, 'modal'));
  for (const close of document.querySelectorAll('.overlay.open .close')) {
    const r = close.getBoundingClientRect();
    assert(r.width >= 44 && r.height >= 44, `close target too small: ${r.width}x${r.height}`);
  }
  // Exercise each screen at increased text size, including overflow inside scrollable dialogs.
  document.querySelector('#closeSettings').click();
  const inspectLargeText = label => {
    const nodes = [...document.querySelectorAll('*')];
    const old = nodes.map(el => el.getAttribute('style'));
    const sizes = nodes.map(el => parseFloat(getComputedStyle(el).fontSize));
    try {
      nodes.forEach((el, i) => el.style.setProperty('font-size', `${sizes[i] * 1.5}px`, 'important'));
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
        regressions.push(`${label}: document horizontal overflow`);
      const root = document.querySelector('.overlay.open .modal') || document.querySelector('.view.active');
      const bounds = root.getBoundingClientRect();
      if (label === 'list 150%') {
        for (const [selector, maxLines] of [['#clearSearch', 1], ['#settingsBtn', 2]]) {
          const button = root.querySelector(selector), text = button.firstChild;
          const rect = button.getBoundingClientRect(), tops = new Set();
          for (let i = 0; i < text.length; i++) {
            if (/\s/.test(text.textContent[i])) continue;
            const range = document.createRange(); range.setStart(text, i); range.setEnd(text, i + 1);
            tops.add(Math.round(range.getBoundingClientRect().top));
          }
          if (tops.size > maxLines) regressions.push(`${label}: ${selector} wraps to ${tops.size} lines`);
          if (rect.height > 100) regressions.push(`${label}: ${selector} is too tall: ${rect.height}px`);
        }
      }
      for (const el of root.querySelectorAll('*')) {
        if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
        const rect = el.getBoundingClientRect();
        if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)
          regressions.push(`${label}: ${el.id || el.className || el.tagName} exceeds container`);
        if (el.classList.contains('close') && (rect.width < 44 || rect.height < 44))
          regressions.push(`${label}: close target ${rect.width}x${rect.height} below 44px`);
        if (el.matches('button, label, legend')) {
          const range = document.createRange(); range.selectNodeContents(el);
          for (const text of range.getClientRects())
            if (text.left < rect.left - 1 || text.right > rect.right + 1)
              regressions.push(`${label}: text exceeds ${el.id || el.tagName}`);
        }
      }
      if (root.scrollWidth > root.clientWidth + 1) regressions.push(`${label}: internal horizontal overflow`);
    } finally { nodes.forEach((el, i) => old[i] === null ? el.removeAttribute('style') : el.setAttribute('style', old[i])); }
  };
  document.querySelector('[data-view="recipes"]').click();
  inspectLargeText('list 150%');
  document.querySelector('.recipe').click();
  inspectLargeText('detail 150%');
  document.querySelector('#editBtn').click();
  inspectLargeText('editor 150%');
  document.querySelector('#closeEditor').click();
  document.querySelector('[data-view="recipes"]').click();
  document.querySelector('#settingsBtn').click();
  inspectLargeText('settings 150%');
  document.querySelector('#closeSettings').click();
  document.querySelector('#newRecipeBtn').click();
  document.querySelector('#importLinkBtn').click();
  inspectLargeText('link dialog 150%');
  document.querySelector('#closeLinkImport').click();
  // These dialogs normally require an image / OCR; opening their real markup avoids
  // stubbing OCR or mutating persisted data while still testing their layout.
  for (const id of ['ocrReviewModal', 'imageViewerModal']) {
    const dialog = document.getElementById(id); dialog.classList.add('open');
    inspectLargeText(`${id} 150%`);
    dialog.classList.remove('open');
  }
  assert(regressions.length === 0, `responsive regressions:\n${[...new Set(regressions)].join('\n')}`);
  return `responsive checks passed at ${document.documentElement.clientWidth}px`;
})()
