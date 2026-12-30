#!/usr/bin/env python3
"""Evaluate captured OcrPlugin results; never runs OCR or contacts a device."""
import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

FIXTURES = Path(__file__).resolve().parents[1] / 'fixtures' / 'scan'
EXPECTED = {'gerade.png', 'schraeg.png', 'schatten.png', 'zweispaltig.png', 'mengen.png'}


def normalize(text):
    return ' '.join(unicodedata.normalize('NFC', text).casefold().split())


def distance(a, b):
    previous = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        current = [i]
        for j, cb in enumerate(b, 1):
            current.append(min(current[-1] + 1, previous[j] + 1, previous[j-1] + (ca != cb)))
        previous = current
    return previous[-1]


def evaluate(truth, results):
    if set(truth) != EXPECTED or set(results) != EXPECTED:
        raise ValueError('Ground truth and results must each contain exactly the five expected filenames')
    report = {}
    for name in sorted(EXPECTED):
        item = results[name]
        if not isinstance(item, dict) or not isinstance(item.get('text'), str):
            raise ValueError(f'{name}: missing string text (plugin errors are not OCR results)')
        if type(item.get('width')) is not int or type(item.get('height')) is not int or item['width'] <= 0 or item['height'] <= 0:
            raise ValueError(f'{name}: invalid image dimensions')
        lines = item.get('lines')
        if not isinstance(lines, list):
            raise ValueError(f'{name}: lines must be a list')
        for line in lines:
            if not isinstance(line, dict) or not isinstance(line.get('text'), str) or any(type(line.get(k)) is not int for k in ('left', 'top', 'width', 'height')) or line['width'] <= 0 or line['height'] <= 0:
                raise ValueError(f'{name}: malformed line/geometry')
        ref, actual = normalize(truth[name]['text']), normalize(item['text'])
        ref_words, actual_words = ref.split(), actual.split()
        report[name] = {'cer': distance(ref, actual) / len(ref) if ref else None,
                        'wer': distance(ref_words, actual_words) / len(ref_words) if ref_words else None,
                        'reference_characters': len(ref), 'recognized_characters': len(actual),
                        'line_count': len(lines), 'width': item['width'], 'height': item['height']}
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results', type=Path, help='JSON map filename -> raw successful OcrPlugin result')
    args = parser.parse_args()
    try:
        truth = json.loads((FIXTURES / 'ground-truth.json').read_text(encoding='utf-8'))
        results = json.loads(args.results.read_text(encoding='utf-8'))
        print(json.dumps(evaluate(truth, results), ensure_ascii=False, indent=2))
    except (OSError, ValueError, TypeError, KeyError) as exc:
        print(f'Evaluation failed: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
