# Maré Morta • Convés Central e Heliponto

Beta de arena independente em Three.js. A campanha continua local. O servidor mantém as salas em memória em um único processo. Reiniciar encerra as partidas. Não há cadastro, classificação persistente, voz nem infectados. O nome identifica o jogador dentro da sala e não comprova identidade.

## Partida rápida e salas públicas

Jogar agora busca o modo selecionado entre as salas públicas que ainda aguardam jogadores. Prioriza a mais cheia, evita apelidos repetidos e reservas de reconexão e coloca o participante no time menor. Sem uma sala compatível, abre uma pública no Heliponto. Nas salas criadas pela busca rápida, a contagem começa assim que todos os jogadores necessários confirmam presença. Salas personalizadas mantêm o início pelo anfitrião.

As salas personalizadas são públicas por padrão. Marque Sala privada para restringir o acesso a quem tiver o código ou link. A lista é atualizada a cada três segundos enquanto o menu está visível. Salas lotadas, em partida, em reconexão ou encerradas ficam com a entrada desativada. Uma vaga pode ser ocupada antes do próximo ciclo de atualização. O servidor sempre confere o limite ao receber o pedido.

O ranking mostra os dez melhores resultados individuais de rodadas públicas concluídas, em pontos brutos, sem somar apelidos iguais. O servidor mantém os resultados em memória até reiniciar. Partidas privadas ficam fora do ranking e da busca.

## Arenas e convites

O anfitrião escolhe o Convés Central ou o Heliponto ao criar a sala. A segunda arena reutiliza os seis primeiros setores simplificados da popa da campanha, com um piso circular e obstáculos próprios para a partida. Se o carregamento da malha falhar, o cenário básico permanece disponível. Quando uma equipe está cheia, Trocar equipe envia um pedido que um jogador do outro lado pode aceitar. Ambos precisam reconfirmar presença. Há três segundos de contagem antes do início da rodada.

No celular, Compartilhar convite abre a folha de compartilhamento quando disponível. Em outros navegadores, o botão copia o endereço ou apresenta o link para cópia manual. No computador, segure Tab para consultar o placar.

## Teste local

Na raiz do repositório, com Python 3.12 e o arquivo vendor/three.js da campanha disponível, execute os comandos abaixo.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r multiplayer/requirements.txt
.venv/bin/python -m unittest discover -s multiplayer -v
.venv/bin/python multiplayer/server.py
```

Abra http://127.0.0.1:8787/multiplayer/ em duas janelas. Use esse endereço exato para a validação de origem. O servidor local serve apenas o multiplayer e o Three.js. O link para a campanha requer o site completo.

Escolha um nome de 2 a 20 caracteres e crie a sala. Copie o convite para a outra janela e entre com outro nome. Todos devem confirmar presença. A estrela indica quem pode iniciar. X1, 2x2 e 3x3 exigem times completos. Livre aceita de 1 a 3 por lado. Tecla Espaço ou clique emite pulsos. Esc libera o cursor. No celular use as duas metades para movimento e visão e o botão Pulso. A mira é horizontal. A partida termina por pontos ou tempo. Queda de conexão reserva a vaga por 30 segundos depois que o servidor detectar a desconexão, com retorno automático na mesma aba. Com sessionStorage disponível, recarregar a mesma aba com o código da sala permite retomar a vaga dentro desse prazo. O botão Sair libera a vaga imediatamente. A saída definitiva de alguém interrompe a rodada e devolve o grupo à sala.

## Implantação isolada na VPS

Os exemplos pressupõem Linux com systemd, Python 3.12, Nginx local e HTTPS no domínio sem www. Confirme o proxy, o domínio canônico, a disponibilidade da porta local 8787 e das rotas /multiplayer/ws e /multiplayer/ antes de instalar. Guarde uma cópia da configuração atual. Se a origem mudar, ajuste ORIGIN no serviço para o endereço exato, sem barra final.

1. Disponibilize a branch feature/multiplayer em /opt/mare-morta, fora da raiz pública, com leitura para o serviço. Não substitua a instalação da campanha. Crie o ambiente virtual e rode os testes conforme acima nesse diretório. Evite publicar a pasta .venv, os testes e o código Python como arquivos estáticos.
2. Instale a unidade a seguir com privilégios administrativos, a partir de /opt/mare-morta.

```sh
sudo install -m 644 multiplayer/mare-morta.service /etc/systemd/system/mare-morta.service
sudo systemctl daemon-reload
sudo systemctl enable --now mare-morta.service
curl -fI http://127.0.0.1:8787/multiplayer/
```

3. Incorpore somente as rotas de nginx.conf.example ao bloco HTTPS do site. Mantenha as rotas estáticas da campanha /vendor/three.js, /src/malha.js e /assets/setores/0-baixo.bin até /assets/setores/5-baixo.bin. Confira que retornam os arquivos corretos e não a página inicial. Não abra a porta 8787 para a internet. Execute `sudo nginx -t && sudo systemctl reload nginx`.
4. Valide https://sala-guerra.com/multiplayer/ com dois aparelhos e confirme o upgrade de /multiplayer/ws, a entrada por convite, o placar, a reconexão e a revanche. Faça um teste com seis participantes antes de divulgar. Confirme também a campanha atual. Só depois publique a alteração do menu em index.html pelo fluxo normal do site.
5. Para reverter, restaure o menu e a configuração anterior, valide e recarregue o Nginx e execute `sudo systemctl disable --now mare-morta.service`.

Para diagnóstico use `sudo journalctl -u mare-morta.service -n 60`. A capacidade de salas simultâneas depende da carga real da VPS. A configuração de exemplo não foi testada em produção.

## Zumbi operário

![Prévia do modelo otimizado](worker-preview.jpg)

A campanha usa a malha reduzida do GLB do projeto. O ator básico permanece disponível durante o carregamento e em caso de falha. No multiplayer, o jogador pode escolher o operário ou o avatar original. O aro nos pés e a barra acima do capacete mostram a equipe. A escolha é visual e não altera a pontuação nem a área de contato.

A malha de 19.420 triângulos e o atlas WebP são compartilhados entre os jogadores. Cada instância recebe um esqueleto próprio de 11 ossos e animação procedural. Para validar a malha execute `node multiplayer/test_worker.mjs` com Node 24 na raiz do projeto. A imagem acima é uma renderização do modelo no Blender.

## Instalador para a primeira publicação

O arquivo instalar.py contém o identificador da versão e os hashes do conteúdo que será baixado. Use Python 3.12 como root e execute primeiro com `--check` para conferir o ambiente sem instalar. Sem esse argumento, o instalador verifica o Nginx, a raiz /var/www/marmota/current, os três arquivos da campanha e a porta local antes de instalar. Se faltar suporte ao venv, o programa para e informa o pacote necessário.

A instalação cria /opt/mare-morta, um ambiente Python, uma unidade systemd e um backup em /root. Inclui as rotas /multiplayer/ e /multiplayer/ws apenas no bloco HTTPS selecionado, recarrega o Nginx e verifica a página, a malha, a textura e o WebSocket antes de trocar os arquivos da campanha. Em caso de falha tratada tenta restaurar os arquivos alterados. Uma interrupção externa exige conferir o backup manualmente.

Quando current é um link para uma versão dentro de /var/www/marmota, o instalador cria uma versão irmã com links físicos para os arquivos inalterados, grava os três arquivos novos separadamente e troca o link current. O destino anterior fica registrado em current-target no backup. Nesse caso, para reverter a campanha, restaure o destino anterior de current em vez de copiar os três arquivos. Se current for uma pasta comum, os arquivos serão substituídos individualmente com backup.

O instalador foi preparado para uma primeira implantação. Se já houver uma instalação, ele para. Para reversão manual, restaure a campanha conforme o tipo de current e nginx.original no caminho guardado em config-path. Teste o Nginx, recarregue-o e desabilite o serviço conforme a seção anterior.

O instalador reconhece as edições 08 (884f187) e 09 (216adfb) pelos hashes do menu e dos módulos da campanha. Preserva a edição do rodapé e interrompe a instalação se os arquivos locais não corresponderem a essas referências.

## Corpos e gosma na campanha

Após a instalação inicial, execute atualizar_queda.py na VPS como root. Ele confere a versão, cria um backup e publica os dois módulos da campanha. O multiplayer mantém o retorno dos jogadores. A prévia abaixo foi renderizada no Blender com a pose final e os respingos gerados pelo jogo.

![Queda no convés](queda-preview.jpg)

A cena preserva os seis corpos mais recentes em modo leve e doze em modo normal. O jogo oculta os corpos além de 32 metros e volta a exibi-los quando o jogador retorna. Reiniciar a campanha limpa os corpos. Para verificar a animação e a limpeza, execute `node multiplayer/test_queda.mjs` na raiz do repositório.
