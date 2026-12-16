import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import instalar
from instalar import locate, WS_TEST

BLOCK="""server {
    server_name sala-guerra.com www.sala-guerra.com;

    root /var/www/marmota/current;
    index index.html;
    location / {
        try_files $uri $uri/ =404;
    }

    listen 443 ssl; # managed by Certbot
    ssl_certificate /etc/letsencrypt/live/sala-guerra.com/fullchain.pem; # managed by Certbot
    ssl_certificate_key /etc/letsencrypt/live/sala-guerra.com/privkey.pem; # managed by Certbot
    include /etc/letsencrypt/options-ssl-nginx.conf; # managed by Certbot
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem; # managed by Certbot
}
server {
    if ($host = www.sala-guerra.com) {
        return 301 https://$host$request_uri;
    } # managed by Certbot
    if ($host = sala-guerra.com) {
        return 301 https://$host$request_uri;
    } # managed by Certbot
    listen 80;
    server_name sala-guerra.com www.sala-guerra.com;
    return 404; # managed by Certbot
}
"""

class InstallTests(unittest.TestCase):
    def test_domain(self):
        other=BLOCK.replace('sala-guerra.com','outro.example')
        locations=list(locate(other+BLOCK))
        self.assertEqual(locations,[len(other)+8])
        self.assertFalse(list(locate(other)))
        self.assertFalse(list(locate(BLOCK.replace('443 ssl','80'))))
        self.assertFalse(list(locate(BLOCK.replace('marmota','outro'))))
        self.assertFalse(list(locate(BLOCK.replace('www.sala-guerra.com','outro.example'))))
        self.assertFalse(list(locate(BLOCK.replace('/current','/current-old'))))

    def test_existing_route(self):
        with self.assertRaises(RuntimeError):
            list(locate(BLOCK.replace('location /','location /multiplayer/')))

    def test_health_syntax(self):
        compile(WS_TEST,'check','exec')

    def test_direct_and_symlink(self):
        with tempfile.TemporaryDirectory() as tmp:
            base=Path(tmp).resolve()
            site=base/'current'
            backup=base/'backup'
            dest=base/'install'
            release=base/'releases'/'first'
            backup.mkdir()
            release.parent.mkdir()
            with patch.multiple(instalar,BASE=base,SITE=site,DEST=dest):
                for name in instalar.OLD:
                    for folder in (site,dest):
                        (folder/name).parent.mkdir(exist_ok=True,parents=True)
                        (folder/name).write_text('original' if folder==site else 'novo')
                    (backup/Path(name).name).write_text('original')
                self.assertEqual(instalar.stage_campaign(site,backup),site)
                site.rename(release)
                site.symlink_to('releases/first')
                target=instalar.stage_campaign(instalar.resolve_site(),backup)
                instalar.switch_link(target,release)
                for name in instalar.OLD:
                    self.assertEqual((site/name).read_text(),'novo')
                    self.assertEqual((release/name).read_text(),'original')
                instalar.switch_link((backup/'current-target').read_text(),target)
                self.assertEqual(os.readlink(site),'releases/first')
                self.assertEqual((site/'index.html').read_text(),'original')
                site.unlink()
                site.symlink_to(base.parent)
                with self.assertRaises(RuntimeError):instalar.resolve_site()

class CampaignVersions(unittest.TestCase):
    def test_known_versions_and_local_changes(self):
        menu=(Path(__file__).resolve().parent.parent/'index.html').read_bytes()
        with tempfile.TemporaryDirectory() as tmp:
            file=Path(tmp)/'index.html'
            for version,number in [(instalar.INDEX_08,b'08'),(instalar.INDEX_09,b'09')]:
                updated=instalar.menu_for_edition(menu,version)
                self.assertIn(b' '+number+b'</div></footer>',updated)
                self.assertIn(b'id="online"',updated)
                baseline=updated.split(b'<style>')[0]+updated.split(b'</style>')[1]
                baseline=b'\n'.join(line for line in baseline.split(b'\n') if b'id="online"' not in line)
                file.write_bytes(baseline)
                self.assertEqual(instalar.verify_old(file,instalar.OLD['index.html']),version)
                file.write_bytes(baseline+b'<!-- ajuste local -->')
                with self.assertRaises(RuntimeError):
                    instalar.verify_old(file,instalar.OLD['index.html'])
