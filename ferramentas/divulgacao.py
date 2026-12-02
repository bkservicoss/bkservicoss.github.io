"""Prévia do WhatsApp: grava no index.html as metatags og:/twitter: salvas na Área da Equipe
(Comunicação → Link de divulgação, tabela equipe.divulgacao).

O WhatsApp, o Facebook e o LinkedIn não rodam JavaScript: só leem a prévia que está escrita no arquivo.
Por isso a rotina de cada site roda este script a cada 30 minutos e publica só se algo mudou.

Uso: python divulgacao.py <modulo> <index.html>
Saída: "mudou" ou "igual" (e código 0); erro de rede não quebra o site (código 0 com aviso).
Só biblioteca padrão. Arquivo canônico em bkservicoss/bkservicoss.github.io (ferramentas/divulgacao.py);
as cópias nos repositórios dos sites são iguais a ele.
"""
import html, json, re, sys, urllib.request

# Banco integrado da BK. Chave publishable (pública por natureza): a tabela só libera leitura.
SUPABASE_URL = 'https://nmrxdymgxqlgrgeizgso.supabase.co'
CHAVE_PUBLICA = 'sb_publishable_oomuLRswW7UKZJQoE9Bu-g_ejRtVgZO'


def buscar(modulo):
    req = urllib.request.Request(
        f'{SUPABASE_URL}/rest/v1/divulgacao?modulo=eq.{modulo}&select=titulo,texto,imagem_url,imagem_alt',
        headers={'apikey': CHAVE_PUBLICA, 'Accept-Profile': 'equipe', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=20) as r:
        linhas = json.load(r)
    return linhas[0] if linhas else None


def aplicar(pagina, d):
    """Troca (ou cria) cada metatag da prévia. Devolve a página nova."""
    img = d['imagem_url']
    tipo = 'image/png' if img.lower().split('?')[0].endswith('.png') else 'image/jpeg'
    valores = [
        ('property', 'og:title', d['titulo']),
        ('property', 'og:description', d['texto']),
        ('property', 'og:image', img),
        ('property', 'og:image:secure_url', img),
        ('property', 'og:image:type', tipo),
        ('property', 'og:image:width', '1200'),
        ('property', 'og:image:height', '630'),
        ('property', 'og:image:alt', d.get('imagem_alt') or d['titulo']),
        ('name', 'twitter:card', 'summary_large_image'),
        ('name', 'twitter:title', d['titulo']),
        ('name', 'twitter:description', d['texto']),
        ('name', 'twitter:image', img),
    ]
    for attr, chave, valor in valores:
        conteudo = html.escape(valor, quote=True)
        padrao = re.compile(r'<meta\s+' + attr + r'="' + re.escape(chave) + r'"\s+content="[^"]*"\s*/?>')
        nova = f'<meta {attr}="{chave}" content="{conteudo}">'
        if padrao.search(pagina):
            pagina = padrao.sub(lambda _m: nova, pagina, count=1)
        else:
            pagina = re.sub(r'(\s*)</head>', lambda m: f'\n  {nova}{m.group(1)}</head>', pagina, count=1)
    return pagina


def main():
    modulo, arquivo = sys.argv[1], sys.argv[2]
    try:
        d = buscar(modulo)
    except Exception as e:  # sem rede ou banco fora: o site fica como está
        print(f'::warning::Não consegui ler a prévia de "{modulo}" no banco: {e}')
        print('igual')
        return
    if not d:
        print('igual')
        return
    with open(arquivo, encoding='utf-8') as f:
        antes = f.read()
    depois = aplicar(antes, d)
    if depois != antes:
        with open(arquivo, 'w', encoding='utf-8') as f:
            f.write(depois)
        print('mudou')
    else:
        print('igual')


if __name__ == '__main__':
    main()
