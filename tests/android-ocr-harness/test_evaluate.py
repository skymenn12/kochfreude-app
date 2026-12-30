import copy
import json
import unittest
from pathlib import Path
import evaluate


class EvaluatorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.truth = json.loads((evaluate.FIXTURES / 'ground-truth.json').read_text(encoding='utf-8'))
        cls.results = {n: {'text': value['text'], 'width': 1400, 'height': 900, 'lines': []}
                       for n, value in cls.truth.items()}

    def test_exact_and_unicode(self):
        results = copy.deepcopy(self.results)
        results['mengen.png']['text'] = results['mengen.png']['text'].replace('Rühren', 'Ru\u0308hren')
        for item in evaluate.evaluate(self.truth, results).values():
            self.assertEqual(item['cer'], 0)
            self.assertEqual(item['wer'], 0)

    def test_wrong_order_is_penalized(self):
        results = copy.deepcopy(self.results)
        results['zweispaltig.png']['text'] = '\n'.join(reversed(results['zweispaltig.png']['text'].splitlines()))
        self.assertGreater(evaluate.evaluate(self.truth, results)['zweispaltig.png']['wer'], 0)

    def test_missing_and_extra_rejected(self):
        for mutation in ('missing', 'extra'):
            results = copy.deepcopy(self.results)
            if mutation == 'missing': del results['mengen.png']
            else: results['other.png'] = results['mengen.png']
            with self.assertRaises(ValueError): evaluate.evaluate(self.truth, results)

    def test_error_and_bad_geometry_rejected(self):
        results = copy.deepcopy(self.results)
        results['mengen.png'] = {'error': 'failure'}
        with self.assertRaises(ValueError): evaluate.evaluate(self.truth, results)
        results = copy.deepcopy(self.results)
        results['mengen.png']['lines'] = [{'text': 'x', 'left': 0, 'top': 0, 'width': -1, 'height': 1}]
        with self.assertRaises(ValueError): evaluate.evaluate(self.truth, results)


if __name__ == '__main__': unittest.main()
