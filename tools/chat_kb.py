"""Keeps the chat assistant up to date: at Publish, the text of the whole site (_site/chat-knowledge.txt,
made by build.py) becomes the agent's knowledge in ElevenLabs, replacing the previous copy.
Runs only when Settings -> Chat assistant -> "Update the chat when I publish" is on, and only when the
text changed. Needs the GitHub secret ELEVENLABS_API_KEY (a key allowed to edit agents and the knowledge base).
Never stops Publish: any problem is printed and skipped.
"""
import hashlib, json, os, sys, urllib.request

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
AGENT = 'agent_4701m8ecy9vvef6ajvhg18gvmvgx'
NAME = 'rozinglass.com – the whole site (auto) '
API = 'https://api.elevenlabs.io/v1/convai/'


def call(method, path, body=None, key=''):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        t = r.read().decode() or '{}'
        return json.loads(t)


def main():
    key = os.environ.get('ELEVENLABS_API_KEY', '').strip()
    try: s = json.load(open(R + 'content/settings.json', encoding='utf8'))
    except Exception: s = {}
    if (s.get('chat') or {}).get('auto_update') is False: print('chat: updating is switched off in the editor'); return
    if not key: print('chat: no ELEVENLABS_API_KEY secret yet, the chat keeps what it knows'); return
    try: text = open(R + '_site/chat-knowledge.txt', encoding='utf8').read()
    except Exception: print('chat: no chat-knowledge.txt (run build.py first)'); return
    agent = (s.get('chat') or {}).get('agent') or AGENT
    h = hashlib.md5(text.split('\n', 1)[1].encode()).hexdigest()[:10]   # the first line holds the date: not part of "changed"
    a = call('GET', 'agents/' + agent, key=key)
    prompt = a['conversation_config']['agent']['prompt']
    kb = prompt.get('knowledge_base') or []
    if any(d.get('name') == NAME + h for d in kb): print('chat: already up to date'); return
    doc = call('POST', 'knowledge-base/text', {'text': text, 'name': NAME + h}, key=key)
    old = [d for d in kb if str(d.get('name', '')).startswith(NAME) or d.get('name') == 'rozinglass.com website']
    prompt['knowledge_base'] = [d for d in kb if d not in old] + [{'type': 'text', 'name': NAME + h, 'id': doc['id'], 'usage_mode': 'prompt'}]
    call('PATCH', 'agents/' + agent, {'conversation_config': {'agent': {'prompt': prompt}}, 'version_description': 'Site knowledge updated at Publish'}, key=key)
    for d in old:
        try: call('DELETE', 'knowledge-base/%s?force=true' % d['id'], key=key)
        except Exception as e: print('chat: could not remove an old copy', d.get('id'), e)
    print('chat: knowledge updated', doc['id'])


if __name__ == '__main__':
    try: main()
    except Exception as e: print('chat: not updated this time:', e)
