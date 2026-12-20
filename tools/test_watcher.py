import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import kovaaks_watcher as watcher

class WatcherTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
    def tearDown(self):
        self.temp.cleanup()
    def csv(self, text='Scenario:, Test\nScore:, 125.5\nHit Count:, 8\nMiss Count:, 2\nChallenge Duration:, 60\n'):
        path = self.root / 'Test - Challenge - 2026.07.14-19.00.01 Stats.csv'
        path.write_text(text, encoding='utf-8')
        return path
    def test_valid(self):
        run = watcher.parse_kovaaks_csv(self.csv())
        self.assertEqual(run['score'], 125.5)
        self.assertEqual(run['accuracy_pct'], 80)
        self.assertEqual(run['duration_seconds'], 60)
        self.assertEqual(run['played_at'], '2026-07-14 19:00:01')
    def test_invalid_is_rejected(self):
        for score in ['NaN', 'Infinity', '-1', 'invalid']:
            self.assertIsNone(watcher.parse_kovaaks_csv(self.csv('Score:, ' + score)))
    def test_corrupt_numeric_does_not_crash(self):
        self.assertIsNone(watcher.parse_kovaaks_csv(self.csv('Score:, 10\nHits:, invalid')))
    def test_durable_queue_and_duplicates(self):
        path = self.csv()
        db = watcher.open_queue(self.root / 'queue.sqlite3')
        run = watcher.parse_kovaaks_csv(path)
        watcher.enqueue(db, path, 'fingerprint', run)
        watcher.enqueue(db, path, 'fingerprint', run)
        db.close()
        path.unlink()  # Original CSV can disappear while offline.
        db = watcher.open_queue(self.root / 'queue.sqlite3')
        self.assertEqual(db.execute('select count(*) from queue').fetchone()[0], 1)
        self.assertEqual(json.loads(db.execute('select payload from queue').fetchone()[0])['score'], 125.5)
        db.close()
    def test_upload_uses_authenticated_user_and_no_service_role(self):
        db = watcher.open_queue(self.root / 'queue.sqlite3')
        uploader = watcher.Uploader(db)
        with patch.object(uploader, 'request', side_effect=[{'id': 'user-a'}, None]) as request, patch.object(watcher, 'SUPABASE_USER_ID', 'user-a'):
            uploader.upload([watcher.parse_kovaaks_csv(self.csv())])
            self.assertEqual(request.call_args_list[1].args[1][0]['user_id'], 'user-a')
        db.close()
    def test_upload_rejects_mismatched_user(self):
        db = watcher.open_queue(self.root / 'queue.sqlite3')
        uploader = watcher.Uploader(db)
        with patch.object(uploader, 'request', return_value={'id': 'user-b'}), patch.object(watcher, 'SUPABASE_USER_ID', 'user-a'):
            with self.assertRaises(ValueError):
                uploader.upload([])
        db.close()

if __name__ == '__main__':
    unittest.main()
