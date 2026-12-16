"""Primeira instalação, Ubuntu 24.04 com Nginx e systemd. Execute como root."""
import hashlib, os, re, shutil, socket, subprocess, sys, tempfile, time, importlib.util
from pathlib import Path

REV='4b7542469b0ee22bb6c29b52f4075d12414270e4'
URL=f'https://raw.githubusercontent.com/camposdecarvalhorenan-ship-it/marmota/{REV}/'
FILES={'index.html': 'f2e369eed05c3e0f0f8c6a8e7e77a65405725b3e73dc760611abce5e5261842e', 'src/game.js': 'e834a6c8a83f4116c087f539d0a16816f44d37908ca5f908cab1ea44a4eb589e', 'src/infectados.js': '6aaf185d015655b08b67d5cd51a48fdcee24f3c62e7ee28743ad35cf79b02d36', 'multiplayer/server.py': 'a360b33136de8e1cdbb1e54d96a7dd32bc1b820c796e72a71ea5aca4a47d85aa', 'multiplayer/test_server.py': '7ff355854a8bbba67989f752e51cfcd0ad2a70b6cbce2c1cd1ec67d785de8f33', 'multiplayer/requirements.txt': '9ff2177e763edd4e9724ffbd5a78794aa24e8492245e2f9e2b3f521fdf956b74', 'multiplayer/mare-morta.service': '1934789e05729740aaf3c4197d12b4a7e4716e698536d0c46403b2193edb0de6', 'multiplayer/nginx.conf.example': 'c85682000327c36283b016d7e40a529a62da9007770900e18f62bca55dbe0c00', 'multiplayer/index.html': '8795715ace338732b1d5f38917d15df99b576d2133071b47f511d269fceff060', 'multiplayer/ui.css': '433c077d9a6b9a39ca3888ed52e8f46f4e5b11508557e09e7af415c2ff3fca53', 'multiplayer/ui.js': '352d203ed9d87eebdd0708457d889dc80a41b7aeb6e3ca5a464d4e9b23ad038e', 'multiplayer/arena.js': '8a399fd8b1cdd0e19ca70a85d31e4415defd16165609ef92c0a2758b69534bb0', 'multiplayer/worker.js': 'db0a3caab05950df93e21db16aa00981b1abde362c2d714b26b84c9c29aa70ef', 'multiplayer/worker.bin': 'dfc30b641f285a6db9b1d40443428abb47cfd5b06ec35ef9c0f5607a9d406726', 'multiplayer/worker.webp': 'f7b54d272fdee11214bc392a6db73657492fd24b2e1729dc4e5fe8f0562506ff', 'multiplayer/heliponto.js': '705a27d6e0d7136388138710c1492ebb80bb6dd56b80fadf35f23558092abc35'}
BASE=Path('/var/www/marmota')
SITE=BASE/'current'
DEST=Path('/opt/mare-morta')
UNIT=Path('/etc/systemd/system/mare-morta.service')
HOST='sala-guerra.com'
INDEX_08='2cd509f3ed01db3a38096c21f857e15d961851ca'  # 884f187
INDEX_09='b6f4c42025135435d7633662abace07547e130bf'  # 216adfb
OLD={'index.html':(INDEX_08,INDEX_09),
     'src/game.js':'4966d50dc058834dbd6a3279e6d6296d197c9f26',
     'src/infectados.js':'ba1f0220ceda7ac0cb9c6ee89d86b70503bfab26'}

def run(*args,**kw):
    subprocess.run(args,check=True,**kw)

def require(condition,message):
    if not condition: raise RuntimeError(message)

def locate(text):
    # Apenas blocos simples e inequívocos, sem incluir dados de outros sites nos logs.
    clean=re.sub(r'#[^\n]*',lambda m:' '*len(m.group()),text)
    for start in re.finditer(r'(?m)^\s*server\s*\{',clean):
        pos=start.end()
        depth=1
        for end in range(pos,len(clean)):
            depth+=(clean[end]=='{')-(clean[end]=='}')
            if not depth: break
        if depth: continue
        block=clean[pos:end]
        names=re.findall(r'(?m)^\s*server_name\s+([^;]+);',block)
        if len(names)!=1 or HOST not in names[0].split(): continue
        if not set(names[0].split())<={HOST,'www.'+HOST}: continue
        if not re.search(r'(?m)^\s*listen\s+(?:[^;\s]+:)?443\b[^;]*\bssl\b',block): continue
        if not re.search(r'(?m)^\s*root\s+/var/www/marmota/current/?\s*;',block): continue
        require(len(re.findall(r'(?m)^\s*root\s+',block))==1,'Mais de uma raiz no mesmo bloco HTTPS. Confira a configuração.')
        require('/multiplayer' not in block,'Já existe uma rota multiplayer. Confira antes de instalar.')
        yield pos

def find_site():
    found=[]
    for link in Path('/etc/nginx/sites-enabled').iterdir():
        if not link.is_file(): continue
        path=link.resolve()
        text=path.read_text()
        for pos in locate(text): found.append((path,text,pos))
    require(len(found)==1,'Não encontrei um único bloco HTTPS com server_name sala-guerra.com e root /var/www/marmota/current. Nenhuma alteração.')
    return found[0]

def write(path,data):
    # Troca atômica de arquivo existente mantendo proprietário e modo.
    stat=path.stat()
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
        tmp.write(data)
        os.fchown(tmp.fileno(),stat.st_uid,stat.st_gid)
        os.fchmod(tmp.fileno(),stat.st_mode&0o777)
    os.replace(tmp.name,path)

def verify_old(path,expected):
    accepted=(expected,) if isinstance(expected,str) else expected
    raw=path.read_bytes().rstrip()+b'\n'
    for data in (raw,raw[:-1]):
        digest=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
        if digest in accepted:return digest
    raise RuntimeError(f'{path} difere da campanha de referência. Parei antes de substituir arquivos.')

def menu_for_edition(data,edition):
    if edition==INDEX_09:return data
    marker=b'FPSO BOTAFOGO &nbsp; / &nbsp; 09</div></footer>'
    require(edition==INDEX_08 and data.count(marker)==1,'Rodapé da campanha incompatível.')
    return data.replace(marker,marker.replace(b' 09<',b' 08<'))

def resolve_site():
    site=SITE.resolve(strict=True)
    require(site.is_dir() and site.is_relative_to(BASE.resolve()) and site!=BASE.resolve(),
            'A raiz current aponta para fora da pasta do jogo. Nenhuma alteração.')
    return site

def check_campaign(site):
    for name,expected in OLD.items():
        file=site/name
        require(file.is_file() and file.resolve()==file,'Caminho inesperado '+str(file))
        digest=verify_old(file,expected)
        if name=='index.html':edition=digest
    for name in ['vendor/three.js','src/malha.js']+[f'assets/setores/{i}-baixo.bin' for i in range(6)]:
        require((site/name).is_file(),'Falta o recurso '+name)

    return edition

def switch_link(target,expected):
    require(SITE.is_symlink() and resolve_site()==expected,'A versão ativa mudou. Confira current.')
    with tempfile.TemporaryDirectory(dir=BASE) as folder:
        link=Path(folder)/'current'
        link.symlink_to(target)
        os.replace(link,SITE)

def stage_campaign(site,backup):
    require(resolve_site()==site,'A versão ativa mudou durante a instalação.')
    for name in OLD:
        require((site/name).read_bytes()==(backup/Path(name).name).read_bytes(),
                'Campanha mudou. Interrompendo.')
    if not SITE.is_symlink():return site
    # Preserva o release anterior. Os três arquivos alterados recebem novos inodes.
    target=site.parent/('mare-mp-'+REV[:10]+'-'+backup.name[-6:])
    require(not os.path.lexists(target),'O destino do release já existe.')
    (backup/'current-target').write_text(os.readlink(SITE))
    (backup/'new-release').write_text(str(target))
    shutil.copytree(site,target,symlinks=True,copy_function=os.link)
    for name in OLD:write(target/name,(DEST/name).read_bytes())
    return target

def preflight():
    require(os.geteuid()==0,'Use o console root da VPS.')
    require(sys.version_info[:2]==(3,12),'Use Python 3.12.')
    run('nginx','-t')
    config=find_site()
    require(importlib.util.find_spec('ensurepip') is not None,
            'Falta o módulo venv. Instale com apt-get install python3.12-venv e repita.')
    require(shutil.which('curl'),'É necessário instalar curl.')
    require(not os.path.lexists(DEST) and not os.path.lexists(UNIT),'O serviço ou diretório já existe. Confira a instalação anterior.')
    with socket.socket() as sock: sock.bind(('127.0.0.1',8787))
    site=resolve_site()
    edition=check_campaign(site)
    print('Edição da campanha:', '08' if edition==INDEX_08 else '09',flush=True)
    print('Configuração compatível em',config[0],flush=True)
    print('Campanha ativa em',site,flush=True)
    return (*config,site,edition)

def fetch(path):
    target=DEST/path
    target.parent.mkdir(parents=True,exist_ok=True)
    run('curl','-fsSL','--proto','=https','--max-time','60','--retry','2',URL+path,'-o',target)
    require(hashlib.sha256(target.read_bytes()).hexdigest()==FILES[path],'Conteúdo divergente em '+path)

def check_url(url,expected,checksum=None):
    content=subprocess.check_output(['curl','-fsS','--noproxy','*','--max-time','8',
             '--resolve',HOST+':443:127.0.0.1',url])
    require(hashlib.sha256(content).hexdigest()==(checksum or FILES[expected]),'Resposta inesperada em '+url)

def main():
    config,text,pos,site,edition=preflight()
    if '--check' in sys.argv:return
    os.umask(0o022)
    backup=Path(tempfile.mkdtemp(prefix='mare-backup-',dir='/root'))
    print('Backup em',backup,flush=True)
    shutil.copy2(config,backup/'nginx.original')
    (backup/'config-path').write_text(str(config))
    for name in OLD: shutil.copy2(site/name,backup/Path(name).name)
    DEST.mkdir(mode=0o755)
    unit=False
    changed=[]
    switched=False
    try:
        for name in FILES: fetch(name)
        require(verify_old(backup/'index.html',OLD['index.html'])==edition,'A edição mudou durante a instalação.')
        menu=DEST/'index.html'
        menu.write_bytes(menu_for_edition(menu.read_bytes(),edition))
        menu_sha=hashlib.sha256(menu.read_bytes()).hexdigest()
        target=stage_campaign(site,backup)
        python=DEST/'.venv/bin/python'
        run('python3','-m','venv',DEST/'.venv')
        run(python,'-m','pip','install','--only-binary=:all:','-r',DEST/'multiplayer/requirements.txt')
        run(python,'-m','unittest','discover','-s',DEST/'multiplayer')
        shutil.copyfile(DEST/'multiplayer/mare-morta.service',UNIT)
        unit=True
        run('systemctl','daemon-reload')
        run('systemctl','start',UNIT.name)
        for i in range(20):
            try:
                with socket.create_connection(('127.0.0.1',8787),1):break
            except OSError:time.sleep(.3)
        check_url('http://127.0.0.1:8787/multiplayer/','multiplayer/index.html')
        require(config.read_text()==text,'Configuração alterada durante a instalação.')
        include='\n    include /opt/mare-morta/multiplayer/nginx.conf.example;\n'
        write(config,(text[:pos]+include+text[pos:]).encode())
        changed.append((config,backup/'nginx.original'))
        run('nginx','-t')
        run('systemctl','reload','nginx')
        time.sleep(1)
        for path in ['','worker.js','worker.bin','worker.webp']:
            check_url('https://'+HOST+'/multiplayer/'+path,'multiplayer/'+(path or 'index.html'))
        # Confere o upgrade e uma mensagem real do servidor pelo Nginx local.
        run(python,'-c',WS_TEST)
        require(resolve_site()==site,'A versão ativa mudou.')
        if target!=site:
            switch_link(target,site)
            switched=True
        for name in ['src/infectados.js','src/game.js','index.html']:
            original=backup/Path(name).name
            require((site/name).read_bytes()==original.read_bytes(),'Campanha mudou. Interrompendo.')
            if target==site:
                require(resolve_site()==site,'A versão ativa mudou.')
                write(site/name,(DEST/name).read_bytes())
                changed.append((site/name,original))
            check_url('https://'+HOST+'/'+name,name,menu_sha if name=='index.html' else None)
        run('systemctl','enable',UNIT.name)
        print('OK. Abra https://sala-guerra.com/multiplayer/')
    except BaseException:
        print('Instalação interrompida. Restaurando os arquivos alterados.',flush=True)
        if switched:switch_link((backup/'current-target').read_text(),target)
        for path,original in reversed(changed):write(path,original.read_bytes())
        if changed:
            run('nginx','-t')
            run('systemctl','reload','nginx')
        if unit:
            run('systemctl','disable','--now',UNIT.name)
            UNIT.unlink()
            run('systemctl','daemon-reload')
        shutil.move(str(DEST),str(backup/'tentativa'))
        raise

WS_TEST="""
import asyncio,aiohttp
async def check():
    async with aiohttp.ClientSession() as client:
        async with client.ws_connect('wss://127.0.0.1/multiplayer/ws',
            server_hostname='sala-guerra.com',headers={'Host':'sala-guerra.com'},
            origin='https://sala-guerra.com') as ws:
            await ws.send_json({'op':'list'})
            if 'list' not in await ws.receive_json(timeout=5):raise RuntimeError('WebSocket')
asyncio.run(asyncio.wait_for(check(),12))
"""
if __name__=='__main__':
    try:main()
    except Exception as error:sys.exit('PAREI — '+str(error))
