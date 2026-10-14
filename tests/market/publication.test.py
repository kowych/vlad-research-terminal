"""Offline publication failure/order checks; no providers or environment writes."""
import contextlib
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from types import SimpleNamespace
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import publish_context as publication
import run_news_pipeline as pipeline
import fred_us as fred

class Publication(unittest.TestCase):
    def test_fixed_command_no_secret_arguments_and_failure_visibility(self):
        with patch.dict('os.environ', {'RESEARCH_NODE_BINARY':'/fixture/node','DATABASE_URL':'private-fixture-url'}), patch.object(publication.subprocess,'run',return_value=SimpleNamespace(returncode=0)) as run:
            publication.publish_context('news')
            args=run.call_args.args[0];self.assertEqual(args[0],'/fixture/node');self.assertNotIn('private-fixture-url',' '.join(args));self.assertEqual(run.call_args.kwargs['timeout'],90)
            run.return_value.returncode=1
            with self.assertRaisesRegex(RuntimeError,'previous published evidence remains'):publication.publish_context('macro')
            with self.assertRaises(ValueError):publication.publish_context('arbitrary-script')
    def test_news_publication_follows_successful_classification_and_threading(self):
        events=[]
        with patch.dict('os.environ',{'DATABASE_URL':'fixture'},clear=True), patch.object(sys,'argv',['news-worker']), patch.object(pipeline,'run_worker',side_effect=lambda name,*a,**k:events.append(name) or True), patch.object(pipeline,'publish_context',side_effect=lambda kind:events.append('publish-'+kind)), contextlib.redirect_stdout(io.StringIO()):
            pipeline.main()
        self.assertLess(events.index('thread_news_events.py'),events.index('publish-news'));self.assertNotIn('fomc_calendar.py',events)
    def test_us_macro_publication_follows_successful_ingest(self):
        events=[]
        with patch.dict('os.environ',{'DATABASE_URL':'fixture','FRED_API_KEY':'fixture'},clear=True), patch.object(sys,'argv',['fred-worker','--country','US']), patch.object(fred,'run',side_effect=lambda *args:events.append('ingest')), patch.object(publication,'publish_context',side_effect=lambda kind:events.append('publish-'+kind)):
            fred.main()
        self.assertEqual(events,['ingest','publish-macro'])
    def test_failed_us_ingest_keeps_last_published_context(self):
        with patch.dict('os.environ',{'DATABASE_URL':'fixture','FRED_API_KEY':'fixture'},clear=True), patch.object(sys,'argv',['fred-worker','--country','US']), patch.object(fred,'run',side_effect=RuntimeError('fixture source failed')), patch.object(publication,'publish_context') as publish:
            with self.assertRaises(RuntimeError):fred.main()
            publish.assert_not_called()
    def test_failed_classification_does_not_publish_new_context(self):
        def worker(name,*a,**k):
            if name=='classify_news.py':raise RuntimeError('fixture classification failed')
            return True
        with patch.dict('os.environ',{'DATABASE_URL':'fixture'},clear=True), patch.object(sys,'argv',['news-worker']), patch.object(pipeline,'run_worker',side_effect=worker), patch.object(pipeline,'publish_context') as publish:
            with self.assertRaises(RuntimeError):pipeline.main()
            publish.assert_not_called()

if __name__=='__main__':unittest.main()
