"""Only test55432 sockets. Real adapter/cycle/classifier; external HTTP replaced."""
import sys,os,socket,io,json
from pathlib import Path
from unittest.mock import patch
from contextlib import redirect_stdout
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'_support'))
from test_database import install
install()
ROOT=Path(os.environ.get('SMA_RUNTIME_UNDER_TEST',Path(__file__).resolve().parents[2]))
sys.path.insert(0,str(ROOT/'ingestion'))
import psycopg,macro_adapters as a,macro_refresh as w,classify_news,thread_news_events
original=socket.socket.connect
def local_only(sock,address):
 if not isinstance(address,tuple) or address[:2]!=('127.0.0.1',55432):raise AssertionError('External transport forbidden')
 return original(sock,address)
socket.socket.connect=local_only
out=io.StringIO()
with redirect_stdout(out):
 if sys.argv[1]=='news':
  classify_news.run(os.environ['DATABASE_URL']);thread_news_events.run(os.environ['DATABASE_URL'])
 else:
  from urllib.error import URLError
  import ssl
  from datetime import datetime,timezone
  from decimal import Decimal
  class Response:
   url='https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.DFR.LEV'
   def __enter__(self):return self
   def __exit__(self,*args):pass
   def read(self,n):return b'KEY,TIME_PERIOD,OBS_VALUE\nFM.B.U2.EUR.4F.KR.DFR.LEV,2026-09-16,2.5\n'
  with psycopg.connect(os.environ['DATABASE_URL']) as db:
   with patch.object(a,'urlopen',return_value=Response()) as http:
    first=w.cycle(db,economy='euro-area',dataset='ecb:dfr');assert first['updated']==1;http.assert_called_once()
   def due():db.execute("update macro_dataset_refresh_state set next_check_at=clock_timestamp()-interval '1 second' where dataset_key='ecb:dfr'");db.commit()
   due()
   with patch.object(a,'urlopen',return_value=Response()) as http:
    unchanged=w.cycle(db,economy='euro-area',dataset='ecb:dfr');assert unchanged['unchanged']==1;http.assert_called_once()
   prior=db.execute("select checked_at from macro_dataset_refresh_state where dataset_key='ecb:dfr'").fetchone()[0]
   rows=db.execute('select id,value,period_start from observations').fetchall();db.commit();due()
   with patch.object(a,'urlopen',side_effect=URLError(ssl.SSLCertVerificationError(1,'SECRET token'))) as http:
    failure=w.cycle(db,economy='euro-area',dataset='ecb:dfr');assert failure['failed']==1;http.assert_called_once()
   assert failure['sourceFailures'][0]['request']['observed']=='tls-certificate-verification'
   assert 'SECRET' not in json.dumps(failure)
   assert db.execute('select id,value,period_start from observations').fetchall()==rows
   state=db.execute("select checked_at,error_code,status,next_check_at>attempted_at from macro_dataset_refresh_state where dataset_key='ecb:dfr'").fetchone()
   assert state==(prior,'ecb-tls-certificate-verification','failed',True),state
   result=db.execute('select result from macro_refresh_runs order by started_at desc limit 1').fetchone()[0];assert result['sourceFailures']==failure['sourceFailures']
print(json.dumps({'ok':True,'mode':sys.argv[1],'runtime':str(ROOT),'log':out.getvalue()}))
