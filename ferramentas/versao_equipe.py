#!/usr/bin/env python3
"""Marca a versão de cada arquivo da Área da Equipe para o navegador nunca usar cópia velha.

Gera em equipe/index.html um importmap com ?v=<hash do conteúdo> para cada módulo .js
(fora de vendor/) e põe o mesmo tipo de marca em app.js e estilo.css. Só o arquivo que
mudou ganha marca nova. Rode antes de cada commit que mexer em equipe/:
    python3 ferramentas/versao_equipe.py
"""
import hashlib, json, pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent.parent / 'equipe'
INDEX = RAIZ / 'index.html'
h = lambda p: hashlib.sha1(p.read_bytes()).hexdigest()[:8]

mapa = {}
for p in sorted(RAIZ.rglob('*.js')):
    rel = p.relative_to(RAIZ).as_posix()
    if rel.startswith('vendor/') or rel == 'app.js':
        continue
    mapa[f'./{rel}'] = f'./{rel}?v={h(p)}'

html = INDEX.read_text(encoding='utf-8')
bloco = ('<!-- versao:inicio (gerado por ferramentas/versao_equipe.py) -->\n<script type="importmap">'
         + json.dumps({'imports': mapa}, ensure_ascii=False, separators=(',', ':'))
         + '</script>\n<!-- versao:fim -->')
if '<!-- versao:inicio' in html:
    html = re.sub(r'<!-- versao:inicio.*?<!-- versao:fim -->', lambda _: bloco, html, flags=re.S)
else:
    html = html.replace('<script type="module" src="app.js', bloco + '\n<script type="module" src="app.js', 1)
geral = hashlib.sha1(json.dumps(mapa, sort_keys=True).encode() + h(RAIZ / 'app.js').encode() + h(RAIZ / 'estilo.css').encode()).hexdigest()[:10]
(RAIZ / 'versao.json').write_text(json.dumps({'versao': geral}) + '\n', encoding='utf-8')
checagem = ('<!-- checagem:inicio -->\n<script>(function(){var v="' + geral + '";'
  'fetch("versao.json?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){'
  'if(j&&j.versao&&j.versao!==v){var u=new URL(location.href);if(u.searchParams.get("v")===j.versao)return;'
  'u.searchParams.set("v",j.versao);location.replace(u.toString())}}).catch(function(){})})();</script>\n<!-- checagem:fim -->')
if '<!-- checagem:inicio' in html:
    html = re.sub(r'<!-- checagem:inicio.*?<!-- checagem:fim -->', lambda _: checagem, html, flags=re.S)
else:
    html = html.replace('<!-- versao:inicio', checagem + '\n<!-- versao:inicio', 1)
html = re.sub(r'src="app\.js(\?v=\w+)?"', f'src="app.js?v={h(RAIZ / "app.js")}"', html)
html = re.sub(r'href="estilo\.css(\?v=\w+)?"', f'href="estilo.css?v={h(RAIZ / "estilo.css")}"', html)
INDEX.write_text(html, encoding='utf-8')
print(f'{len(mapa)} módulos marcados')
