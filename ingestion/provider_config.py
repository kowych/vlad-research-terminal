"""Server-only provider settings. No vault reads and no implicit secret fallback."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ProviderUnavailable(RuntimeError):
    """Safe to report: never contains a request URL, response body or credential."""


def state_directory():
    value = os.environ.get('TWELVEDATA_STATE_DIR')
    directory = Path(value) if value else ROOT / 'var/providers/twelvedata'
    if not directory.is_absolute():
        raise ProviderUnavailable('Twelve Data state directory must be absolute')
    return directory


def api_key():
    if 'TWELVEDATA_API_KEY' in os.environ:
        value = os.environ['TWELVEDATA_API_KEY'].strip()
    else:
        try:
            secret = state_directory() / 'api-key'
            if secret.stat().st_mode & 0o077:
                raise ProviderUnavailable('Twelve Data secret file permissions must be private')
            value = secret.read_text().strip()
        except OSError:
            value = ''
    if not value:
        raise ProviderUnavailable('Twelve Data server configuration missing')
    return value


def configured():
    try:
        return bool(api_key())
    except ProviderUnavailable:
        return False
