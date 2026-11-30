"""One Research-owned POSIX file limiter; explicit one-shot or standing owner allowance, never reset on startup."""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import fcntl
import hashlib
import json
import math
import os
from pathlib import Path
from uuid import UUID
import tempfile
import time

from provider_config import ProviderUnavailable, state_directory, configured

LIMIT, WINDOW = 8, 60
ACCEPTANCE_SCOPE = {'endpoint': '/time_series', 'symbol': 'EUR/USD', 'interval': '1day',
                    'outputsize': 60, 'timezone': 'Europe/Warsaw', 'credits': 1}
ACCEPTANCE_SECONDS = 300


def job_uuid(value):
    try:
        return str(UUID(str(value)))
    except (ValueError, TypeError, AttributeError):
        raise ProviderUnavailable('Acceptance requires a job UUID') from None


def _timestamps(value):
    if not isinstance(value, list) or any(type(t) not in (int, float) or not math.isfinite(t) or t < 0 for t in value):
        raise ProviderUnavailable('Twelve Data reservation state invalid; collection blocked')
    return sorted(value)


class Quota:
    def __init__(self, directory=None, *, clock=None, sleep=None):
        self.directory = Path(directory) if directory is not None else state_directory()
        if not self.directory.is_absolute():
            raise ProviderUnavailable('Twelve Data state directory must be absolute')
        self.clock, self.sleep = clock or time.time, sleep or time.sleep
        self.path = self.directory / 'credits.json'

    @contextmanager
    def locked(self):
        if not self.directory.is_dir():
            raise ProviderUnavailable('Twelve Data state missing; explicit initialization required')
        try:
            fd = os.open(self.directory / 'credits.lock', os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
            with os.fdopen(fd, 'a+') as lock:
                fcntl.flock(lock, fcntl.LOCK_EX)
                yield
        except OSError:
            raise ProviderUnavailable('Twelve Data state unavailable; collection blocked') from None

    def read(self):
        try:
            if self.path.stat().st_size > 1_000_000:
                raise ValueError()
            state = json.loads(self.path.read_text())
            if state['schemaVersion'] != 1:
                raise ValueError()
            state['reservations'] = _timestamps(state['reservations'])
            if not math.isfinite(state['notBefore']) or state['notBefore'] < 0:
                raise ValueError()
            budget = state['accountBudget']
            if budget is not None and (type(budget['remaining']) is not int or budget['remaining'] < 0
                                       or not math.isfinite(budget['validUntil'])):
                raise ValueError()
            policy = state.get('standingManual')
            if policy is not None:
                if (type(policy['dailyLimit']) is not int or not 1 <= policy['dailyLimit'] <= 800
                        or type(policy['jobLimit']) is not int or not 1 <= policy['jobLimit'] <= 41
                        or not math.isfinite(policy['authorizedAt']) or not isinstance(policy['days'], dict)
                        or not isinstance(policy['jobs'], dict) or state['accountBudget'] is not None):
                    raise ValueError()
                for day, used in policy['days'].items():
                    if datetime.strptime(day,'%Y-%m-%d').date().isoformat() != day or type(used) is not int or not 0 <= used <= policy['dailyLimit']:
                        raise ValueError()
                active = []
                for job, row in policy['jobs'].items():
                    job_uuid(job)
                    if type(row['used']) is not int or not 0 <= row['used'] <= policy['jobLimit']:
                        raise ValueError()
                    if row['closedAt'] is None:
                        active.append(job)
                    elif not math.isfinite(row['closedAt']):
                        raise ValueError()
                if active != ([] if policy['activeJob'] is None else [policy['activeJob']]):
                    raise ValueError()
            return state
        except (OSError, ValueError, KeyError, TypeError):
            raise ProviderUnavailable('Twelve Data state missing or invalid; collection blocked') from None

    def manual_budget(self, state, now=None):
        """Read-only view. Standing limits are local spend authority, not a provider balance."""
        policy = state.get('standingManual')
        if policy is None:
            return state['accountBudget']
        now = self.clock() if now is None else now
        day = datetime.fromtimestamp(now, timezone.utc).date().isoformat()
        if (not policy['authorizedAt']-5 <= now or any(d > day for d in policy['days'])):
            raise ProviderUnavailable('Twelve Data clock/state uncertainty; collection blocked')
        active = policy['activeJob']
        used = policy['jobs'][active]['used'] if active else 0
        daily_left = policy['dailyLimit']-policy['days'].get(day, 0)
        return {'manualRefresh': True, 'standing': True, 'jobId': active,
                'remaining': min(policy['jobLimit']-used, daily_left), 'dailyRemaining': daily_left,
                'validUntil': (int(now//86400)+1)*86400,
                'basis': 'owner-approved-local-ledger; not a verified provider balance'}

    def enable_standing(self, daily_limit, job_limit, spent_today):
        if (type(daily_limit) is not int or not 1 <= daily_limit <= 800
                or type(job_limit) is not int or not 1 <= job_limit <= 41
                or type(spent_today) is not int or not 0 <= spent_today <= daily_limit):
            raise ProviderUnavailable('Standing owner limits must fit 800/day and 41/job')
        with self.locked():
            state = self.read()
            if state.get('standingManual') is not None or state['accountBudget'] is not None or state.get('acceptancePermits'):
                raise ProviderUnavailable('Standing approval cannot replace/reset existing authority')
            now = self.clock()
            day = datetime.fromtimestamp(now, timezone.utc).date().isoformat()
            state['standingManual'] = {'dailyLimit': daily_limit, 'jobLimit': job_limit,
                'authorizedAt': now, 'days': {day: spent_today}, 'jobs': {}, 'activeJob': None}
            self.write(state)

    def write(self, state):
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode='w', dir=self.directory, prefix='.credits-', delete=False) as f:
                temporary = f.name
                json.dump(state, f, allow_nan=False)
                f.flush()
                os.fsync(f.fileno())
            os.replace(temporary, self.path)
            temporary = None
            fd = os.open(self.directory, os.O_RDONLY)
            try:
                os.fsync(fd)
            finally:
                os.close(fd)
        finally:
            if temporary is not None:
                os.unlink(temporary)

    def reserve(self, credits):
        if type(credits) is not int or not 1 <= credits <= LIMIT:
            raise ProviderUnavailable('Twelve Data reservation must contain 1 to 8 symbols')
        while True:
            with self.locked():
                state, now = self.read(), self.clock()
                if state.get('acceptancePermits'):
                    raise ProviderUnavailable('Acceptance scope only; ordinary acquisition blocked')
                budget = self.manual_budget(state, now)
                if budget is None or budget['validUntil'] <= now:
                    raise ProviderUnavailable('Twelve Data account remainder unknown or expired; collection blocked')
                if budget.get('manualRefresh') and (os.environ.get('RESEARCH_DAILY_MANUAL')!='1' or not budget.get('jobId') or os.environ.get('RESEARCH_DAILY_JOB_ID')!=budget['jobId']):
                    raise ProviderUnavailable('Manual Daily allowance belongs to another or unclaimed job')
                if budget.get('standing') and budget['dailyRemaining'] < credits:
                    raise ProviderUnavailable('Daily approved credit ceiling reached')
                if budget.get('standing') and budget['remaining'] < credits:
                    raise ProviderUnavailable('Daily run credit ceiling reached')
                if budget['remaining'] < credits:
                    raise ProviderUnavailable('Twelve Data confirmed account remainder exhausted; collection blocked')
                if any(t > now + 5 for t in state['reservations']):
                    raise ProviderUnavailable('Twelve Data clock/state uncertainty; collection blocked')
                recent = [t for t in state['reservations'] if now - t < WINDOW]
                wait = max(0, state['notBefore'] - now)
                if len(recent) + credits > LIMIT:
                    wait = max(wait, WINDOW - (now - recent[0]) + 0.5)
                if not wait:
                    state['reservations'] = recent + [now] * credits
                    if state.get('standingManual') is not None:
                        policy = state['standingManual']
                        day = datetime.fromtimestamp(now, timezone.utc).date().isoformat()
                        policy['days'][day] = policy['days'].get(day, 0)+credits
                        policy['jobs'][budget['jobId']]['used'] += credits
                    else:
                        budget['remaining'] -= credits
                    self.write(state)  # Durable reservation BEFORE HTTP, including failed attempts.
                    return
            self.sleep(max(wait, 0.5))

    def authorize_acceptance(self, job_id, valid_until, account_remaining, observed_at, *,
                             live_authorized=False):
        job_id, now = job_uuid(job_id), self.clock()
        day_end = (int(now // 86400) + 1) * 86400
        if (not live_authorized or type(account_remaining) is not int
                or account_remaining < 1 or not all(math.isfinite(t) for t in (valid_until, observed_at))
                or not now < valid_until <= min(now + ACCEPTANCE_SECONDS, day_end)
                or not now - ACCEPTANCE_SECONDS <= observed_at <= now + 5):
            raise ProviderUnavailable('Acceptance requires fresh balance, live permission and at most five minutes')
        with self.locked():
            state = self.read()
            permits = state.setdefault('acceptancePermits', {})
            if state['accountBudget'] is not None or state.get('standingManual') is not None or job_id in permits:
                raise ProviderUnavailable('Acceptance refuses normal budget or reauthorization of a job')
            if any(p.get('consumedAt') is None and p['validUntil'] > now for p in permits.values()):
                raise ProviderUnavailable('Another acceptance permit is active')
            permits[job_id] = {**ACCEPTANCE_SCOPE, 'jobId': job_id, 'issuedAt': now,
                               'validUntil': valid_until, 'accountRemainingAtApproval': account_remaining,
                               'balanceObservedAt': observed_at, 'remaining': 1, 'consumedAt': None}
            self.write(state)

    def reserve_acceptance(self, job_id, scope):
        job_id = job_uuid(job_id)
        if scope != ACCEPTANCE_SCOPE:
            raise ProviderUnavailable('Cannot guarantee one-credit acceptance scope; no HTTP allowed')
        with self.locked():
            state, now = self.read(), self.clock()
            permit = state.get('acceptancePermits', {}).get(job_id)
            if (state['accountBudget'] is not None or state.get('standingManual') is not None or not permit or permit.get('jobId') != job_id
                    or any(permit.get(k) != v for k, v in ACCEPTANCE_SCOPE.items())
                    or permit.get('remaining') != 1 or permit.get('consumedAt') is not None
                    or not permit['issuedAt'] - 5 <= now < permit['validUntil']
                    or permit['validUntil'] - permit['issuedAt'] > ACCEPTANCE_SECONDS):
                raise ProviderUnavailable('Acceptance missing, expired, consumed or invalid; no HTTP allowed')
            if any(t > now + 5 for t in state['reservations']):
                raise ProviderUnavailable('Twelve Data clock/state uncertainty; no HTTP allowed')
            recent = [t for t in state['reservations'] if now - t < WINDOW]
            if now < state['notBefore'] or len(recent) >= LIMIT:
                raise ProviderUnavailable('Minute allowance unavailable; acceptance does not wait or retry')
            permit.update(remaining=0, consumedAt=now, outcome='reserved')
            state['reservations'] = recent + [now]
            self.write(state)  # Irreversible one-attempt claim BEFORE any HTTP, including a crash.

    def acceptance_result(self, job_id, outcome, *, status=None, used=None, left=None):
        if outcome not in ('received', 'failed'):
            raise ProviderUnavailable('Invalid acceptance evidence')
        with self.locked():
            state = self.read()
            permit = state.get('acceptancePermits', {}).get(job_uuid(job_id))
            if not permit or permit.get('consumedAt') is None:
                raise ProviderUnavailable('Acceptance reservation missing')
            permit.update(outcome=outcome, finishedAt=self.clock())
            for key, value in [('httpStatus', status), ('minuteUsed', used), ('minuteLeft', left)]:
                if type(value) is int and 0 <= value <= 599:
                    permit[key] = value
            self.write(state)

    def initialize(self, legacy=None):
        self.directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        with self.locked():
            if self.path.exists():
                raise ProviderUnavailable('Twelve Data state already exists; refusing budget reset')
            raw, reservations = b'[]', []
            if legacy is not None:
                source = Path(legacy)
                if not source.is_absolute():
                    raise ProviderUnavailable('Legacy state path must be absolute')
                with source.open('rb') as f:
                    fcntl.flock(f, fcntl.LOCK_EX)
                    raw = f.read(1_000_001)
                    try:
                        if len(raw) > 1_000_000:
                            raise ValueError()
                        reservations = _timestamps(json.loads(raw))
                    except (ValueError, TypeError):
                        raise ProviderUnavailable('Legacy state invalid; refusing empty allowance') from None
            now = self.clock()
            self.write({'schemaVersion': 1, 'reservations': reservations, 'notBefore': now + WINDOW + 1,
                        'accountBudget': None,
                        'initialization': {'at': now, 'legacyImported': legacy is not None,
                                           'sourceSha256': hashlib.sha256(raw).hexdigest(),
                                           'sourceReservations': len(reservations)}})

    def claim_manual(self, job_id):
        job_id=job_uuid(job_id)
        with self.locked():
            state=self.read();policy=state.get('standingManual')
            if policy is not None:
                if policy['activeJob'] == job_id:return True
                if policy['activeJob'] is not None:raise ProviderUnavailable('Manual Daily allowance already claimed')
                if job_id in policy['jobs'] or self.manual_budget(state)['dailyRemaining'] < policy['jobLimit']:return False
                policy['jobs'][job_id]={'used':0,'closedAt':None}
                policy['activeJob']=job_id;self.write(state);return True
            budget=state['accountBudget']
            if not budget or not budget.get('manualRefresh'):return False
            if budget['validUntil']<=self.clock():
                state['accountBudget']=None;self.write(state);return False
            if budget.get('jobId') not in (None,job_id):
                raise ProviderUnavailable('Manual Daily allowance already claimed')
            budget['jobId']=job_id;self.write(state);return True

    def close_manual(self, job_id):
        job_id=job_uuid(job_id)
        with self.locked():
            state=self.read();policy=state.get('standingManual')
            if policy is not None:
                if policy['activeJob']!=job_id:return False
                row=policy['jobs'][job_id];row['closedAt']=self.clock();policy['activeJob']=None
                state['lastManualClose']={'jobId':job_id,'closedAt':self.clock(),'unusedCredits':policy['jobLimit']-row['used'],'standing':True}
                self.write(state);return True
            budget=state['accountBudget']
            if not budget or not budget.get('manualRefresh') or budget.get('jobId')!=job_id:return False
            state['lastManualClose']={'jobId':job_id,'closedAt':self.clock(),'unusedCredits':budget['remaining']}
            state['accountBudget']=None;self.write(state);return True

    def confirm_budget(self, remaining, valid_until, *, manual_refresh=False):
        now = self.clock()
        if type(remaining) is not int or remaining < 0 or not math.isfinite(valid_until) or valid_until <= now:
            raise ProviderUnavailable('Provide a verified remaining credit bound and future UTC deadline')
        with self.locked():
            state = self.read()
            if state.get('acceptancePermits') or state.get('standingManual') is not None:
                raise ProviderUnavailable('Routine acquisition requires a separately reviewed reopening')
            if manual_refresh and (not 1<=remaining<=41 or state['accountBudget'] and state['accountBudget']['validUntil']>now):
                raise ProviderUnavailable('Manual Daily allowance must be at most 41 and cannot replace an active allowance')
            state['accountBudget'] = {'remaining': remaining, 'validUntil': valid_until, 'confirmedAt': now}
            if manual_refresh:state['accountBudget'].update(manualRefresh=True,jobId=None,balanceObservedAt=None)
            self.write(state)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    init = commands.add_parser('initialize')
    init.add_argument('--legacy-state')
    commands.add_parser('status')
    standing=commands.add_parser('enable-standing',help='Explicit permanent owner approval; no requests are made')
    standing.add_argument('--daily-limit',required=True,type=int)
    standing.add_argument('--job-limit',required=True,type=int)
    standing.add_argument('--spent-today',required=True,type=int)
    grant = commands.add_parser('confirm-budget')
    grant.add_argument('--remaining', required=True, type=int)
    grant.add_argument('--valid-until', required=True, help='Verified account period deadline, with UTC offset')
    grant.add_argument('--manual-refresh',action='store_true',help='At most 41 credits, claimable by one owner Daily job')
    for name in ('claim-manual','close-manual'):
        operation=commands.add_parser(name)
        operation.add_argument('--job-id',required=True,type=UUID)
    acceptance = commands.add_parser('authorize-acceptance', help='Only after explicit owner live permission')
    acceptance.add_argument('--job-id', required=True, type=UUID)
    acceptance.add_argument('--account-remaining', required=True, type=int)
    acceptance.add_argument('--observed-at', required=True)
    acceptance.add_argument('--valid-until', required=True)
    acceptance.add_argument('--live-authorized', action='store_true', required=True)
    args = parser.parse_args()
    quota = Quota()
    try:
        if args.command == 'initialize':
            quota.initialize(args.legacy_state)
        elif args.command == 'enable-standing':quota.enable_standing(args.daily_limit,args.job_limit,args.spent_today)
        elif args.command == 'confirm-budget':
            deadline = datetime.fromisoformat(args.valid_until.replace('Z', '+00:00'))
            if deadline.tzinfo is None:
                raise ProviderUnavailable('Budget deadline must include a UTC offset')
            quota.confirm_budget(args.remaining, deadline.timestamp(),manual_refresh=args.manual_refresh)
        elif args.command == 'claim-manual':quota.claim_manual(args.job_id)
        elif args.command == 'close-manual':quota.close_manual(args.job_id)
        elif args.command == 'authorize-acceptance':
            dates = [datetime.fromisoformat(v.replace('Z', '+00:00')) for v in [args.valid_until, args.observed_at]]
            if any(d.tzinfo is None for d in dates):
                raise ProviderUnavailable('Acceptance times must include UTC offsets')
            quota.authorize_acceptance(args.job_id, dates[0].timestamp(), args.account_remaining, dates[1].timestamp(),
                                       live_authorized=args.live_authorized)
        with quota.locked():
            state = quota.read()
        budget = quota.manual_budget(state)
        print(json.dumps({'stateDirectory': str(quota.directory), 'minuteReservations': len(state['reservations']),
                          'accountBudget': state['accountBudget'], 'manualAllowance': budget, 'configurationReady': configured(), 'collectionBlocked': budget is None or budget['validUntil'] <= time.time() or budget['remaining'] == 0,
                          'acceptancePermits': state.get('acceptancePermits', {}),
                          'notBeforeUTC': datetime.fromtimestamp(state['notBefore'], timezone.utc).isoformat()}))
    except (ProviderUnavailable, OSError, ValueError):
        parser.exit(1, 'Twelve Data state operation refused; inspect configuration/verified budget, no reset performed.\n')


if __name__ == '__main__':
    main()
