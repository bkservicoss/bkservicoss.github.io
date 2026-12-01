"""Converte as migrações de um sistema (feitas para o schema public) para um schema próprio."""
import re, sys
from pathlib import Path

def cabecalho(s):
    return f"""-- Área "{s}" do banco BK Serviços & Sistemas (gerado a partir das migrações do sistema).
create schema if not exists {s};
grant usage on schema {s} to anon, authenticated, service_role;
alter default privileges in schema {s} grant all on tables to anon, authenticated, service_role;
alter default privileges in schema {s} grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema {s} grant all on functions to anon, authenticated, service_role;
set search_path = {s}, public, extensions;
"""

def converter(sql, s):
    sql = re.sub(r'\bpublic\.', f'{s}.', sql)
    sql = re.sub(r'search_path\s*=\s*public\b', f'search_path = {s}, public', sql)
    sql = sql.replace("'site'", f"'{s}-site'")
    sql = re.sub(r'create policy (\w+) on storage\.objects', lambda m: f'create policy {s}_{m.group(1)} on storage.objects', sql)
    sql = re.sub(r'drop policy if exists (\w+) on storage\.objects', lambda m: f'drop policy if exists {s}_{m.group(1)} on storage.objects', sql)
    return sql

if __name__ == '__main__':
    s, saida, *arquivos = sys.argv[1:]
    partes = [cabecalho(s)]
    for a in arquivos:
        partes.append(f"\n-- ===== {Path(a).name} =====\n" + converter(Path(a).read_text(encoding='utf-8'), s))
    Path(saida).write_text(''.join(partes), encoding='utf-8')
    print(saida)
