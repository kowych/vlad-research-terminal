"""Optional offline audit tool; tiktoken is a temporary QA tool, not an app dependency.
Usage: PYTHONPATH=<temporary tiktoken> TIKTOKEN_CACHE_DIR=<preloaded cache>
python3 scripts/daily-scenario-token-count.py private-input.json private-output.json
No credentials, API, database or tokenizer vocabulary downloads are permitted here.
"""
import hashlib
import json
import os
import socket
import sys
import tiktoken


def denied(*_args, **_kwargs):
    raise RuntimeError('Offline tokenizer audit: network denied; preload official vocabulary first')


socket.create_connection = denied
socket.socket.connect = denied
encoding = tiktoken.get_encoding('o200k_base')

def text(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

def count(value):
    s = value if isinstance(value, str) else text(value)
    return len(encoding.encode(s, disallowed_special=()))

result = {'method': 'tiktoken 0.12.0 / o200k_base, measured plain-text BPE; not model-specific Responses billing/framing. GPT-6 Luna encoding is not mapped by this tokenizer. Hard monetary reservation uses UTF-8 bytes + protocol allowance, not these measurements.', 'pairs': {}}
for pair, item in json.load(open(sys.argv[1])).items():
    record = {}
    for label in ['before', 'after']:
        record[label] = {'bytes': len(text(item[label]).encode()), 'tokens': count(item[label])}
    for role in ['analyst', 'verifier']:
        request = item[role]
        record[role] = {'instructions': count(request['instructions']), 'input': count(request['input'][0]['content'][0]['text']), 'schema': count(request['text']['format']['schema']), 'requestHash': hashlib.sha256(text(request).encode()).hexdigest()}
        record[role]['textAndSchemaTokens'] = sum(record[role][k] for k in ['instructions', 'input', 'schema'])
    result['pairs'][pair] = record
fd = os.open(sys.argv[2], os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600)
with os.fdopen(fd, 'w') as output:
    json.dump(result, output, ensure_ascii=False)
print(json.dumps(result, ensure_ascii=False))
