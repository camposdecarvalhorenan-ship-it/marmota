"""Atualiza só a campanha instalada pela versão 3 do instalador."""
from pathlib import Path
import hashlib, os, subprocess, tempfile, sys

BASE=Path('/var/www/marmota')
ROOT=Path('/root')
REV='31321ee73451f9c20ac4d6c97956a73b09b3dd02'
URL=f'https://raw.githubusercontent.com/camposdecarvalhorenan-ship-it/marmota/{REV}/src/'
BEFORE='e834a6c8a83f4116c087f539d0a16816f44d37908ca5f908cab1ea44a4eb589e'
AFTER={'queda.js':'b8479eea3a40871ca65bb441e126a7faa2f4de2f767a789ee9b336375b8e92b2',
       'game.js':'d97be0c5f866f712a7df002d4ddba9eafb9e6b1f83ff9a260fdf4c8f1c99cbb0'}

def digest(data):
    return hashlib.sha256(data).hexdigest()

def get(url,*extra):
    return subprocess.check_output(['curl','--proto','=https','-fsS','--max-time','30','--retry','2',*extra,url])

def check(name):
    data=get('https://sala-guerra.com/src/'+name+'?v='+REV[:10],
             '--noproxy','*','--resolve','sala-guerra.com:443:127.0.0.1')
    if digest(data)!=AFTER[name]:raise RuntimeError('Falha ao conferir '+name+' pelo Nginx.')

def replace(path,data,st):
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
        tmp.write(data)
        os.fchown(tmp.fileno(),st.st_uid,st.st_gid)
        os.fchmod(tmp.fileno(),st.st_mode&0o777)
    os.replace(tmp.name,path)

def main():
    active=BASE/'current'
    site=active.resolve(strict=True)
    src=site/'src'
    if not site.is_relative_to(BASE.resolve()) or site==BASE.resolve() or src.resolve()!=src:
        raise RuntimeError('Caminho de campanha inesperado.')
    game=src/'game.js'
    fx=src/'queda.js'
    if game.is_symlink() or fx.is_symlink():raise RuntimeError('Link inesperado na pasta src.')
    original=game.read_bytes()
    if digest(original)==AFTER['game.js'] and fx.is_file() and digest(fx.read_bytes())==AFTER['queda.js']:
        for name in AFTER:check(name)
        print('Atualização já instalada e conferida.')
        return
    if digest(original)!=BEFORE or fx.exists():
        raise RuntimeError('A versão ativa é diferente da esperada. Nenhuma alteração.')
    files={name:get(URL+name) for name in AFTER}
    for name,data in files.items():
        if digest(data)!=AFTER[name]:raise RuntimeError('Download inválido de '+name)
    backup=Path(tempfile.mkdtemp(prefix='mare-queda-',dir=ROOT))
    (backup/'game.js').write_bytes(original)
    (backup/'destino').write_text(str(game))
    print('Backup em',backup)
    st=game.stat()
    installed=[]
    try:
        for name,data in files.items():
            if active.resolve()!=site or game.read_bytes()!=original:
                raise RuntimeError('A campanha mudou durante a atualização.')
            replace(src/name,data,st)
            installed.append(name)
            check(name)
    except BaseException:
        for name in reversed(installed):
            if digest((src/name).read_bytes())!=AFTER[name]:continue
            if name=='game.js':replace(game,original,st)
            else:fx.unlink()
        raise
    print('OK. Campanha atualizada e conferida em https://sala-guerra.com/')

if __name__=='__main__':
    try:main()
    except Exception as exc:sys.exit('PAREI — '+str(exc))
