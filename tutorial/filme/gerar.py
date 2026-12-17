# Gera as cenas do tutorial (compositions/*.html) e o index.html a partir dos tempos da narração.
# Rode de novo depois de mudar um tempo: python gerar.py
import json, pathlib

AQUI = pathlib.Path(__file__).parent
(AQUI / "compositions").mkdir(exist_ok=True)

ACENTO = '<svg viewBox="0 0 120 56"><path d="M44 6 H106 Q116 6 110 14 L82 48 Q78 52 70 52 H14 Q4 52 10 44 L36 10 Q39 6 44 6 Z" fill="currentColor"/></svg>'
def logo(cor="#fff", acento="#ffb000"):
    return f'<span class="logo" style="color:{cor}">Mesa<span class="i">ı<span style="color:{acento}">{ACENTO}</span></span></span>'

AJUDA = """
const tl = gsap.timeline({ paused: true });
const mostra = (s, t, d = 0.4) => tl.fromTo(s, { opacity: 0 }, { opacity: 1, duration: d, ease: "power2.out" }, t);
const some = (s, t, d = 0.3) => tl.to(s, { opacity: 0, duration: d, ease: "power2.in" }, t);
const sobe = (s, t, y = 30) => tl.fromTo(s, { opacity: 0, y }, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out" }, t);
const toque = (s, t) => {
  tl.fromTo(s, { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, duration: 0.25, ease: "power2.out" }, t - 0.35);
  tl.to(s, { scale: 0.78, duration: 0.1 }, t);
  tl.to(s, { scale: 1, opacity: 0, duration: 0.35 }, t + 0.12);
};
const pisca = (s, t) => tl.fromTo(s, { backgroundColor: "#2b282e" }, { backgroundColor: "#ffb000", duration: 0.12, yoyo: true, repeat: 1 }, t);
"""

cenas = []  # (id, inicio, fim, html, js)

def cena(id_, ini, fim, html, js):
    cenas.append((id_, ini, fim, html, js))

def passo(rotulo, titulo, texto, caminho=None, pid="p"):
    cam = ""
    if caminho:
        partes = []
        for i, c in enumerate(caminho):
            if i: partes.append(f'<span class="seta" id="{pid}-s{i}">→</span>')
            partes.append(f'<span class="etapa" id="{pid}-c{i}">{c}</span>')
        cam = f'<div class="caminho">{"".join(partes)}</div>'
    return f'''<div class="passo" id="{pid}"><span class="rotulo" id="{pid}-r"><span style="width:30px;color:#b3284c">{ACENTO}</span>{rotulo}</span>
<h2 id="{pid}-h">{titulo}</h2><p id="{pid}-t">{texto}</p>{cam}</div>'''

def anima_passo(pid, t0, caminho_tempos=()):
    js = f'sobe("#{pid}-r", {t0}); sobe("#{pid}-h", {t0 + 0.1}); sobe("#{pid}-t", {t0 + 0.25});\n'
    for i, t in enumerate(caminho_tempos):
        if i: js += f'mostra("#{pid}-s{i}", {t}, 0.25);\n'
        js += f'sobe("#{pid}-c{i}", {t}, 14);\n'
    return js

def caminho_oculto(pid, n):
    # etapas começam escondidas (o fromTo deixa em 0 até a hora)
    return ""

def ipad(conteudo, left=820, top=180, escala=0.8, wid="dev"):
    return f'''<div class="aparelho-w" id="{wid}" style="position:absolute;left:{left}px;top:{top}px">
<div class="ipad" style="transform:scale({escala});transform-origin:0 0"><span class="botao-cima" id="{wid}-botao"></span><div class="tela">{conteudo}</div></div></div>'''

def android(conteudo, left=790, top=200, escala=0.78, wid="dev"):
    return f'''<div class="aparelho-w" id="{wid}" style="position:absolute;left:{left}px;top:{top}px">
<div class="android" style="transform:scale({escala});transform-origin:0 0"><div class="tela">{conteudo}</div></div></div>'''

_z = [30]
def camada(id_, html, estilo=""):
    # cada camada nova fica acima da anterior; a tela de base (opacity:1) fica embaixo dos menus
    if "opacity:1" in estilo: z = 1
    else: _z[0] += 1; z = _z[0]
    return f'<div id="{id_}" style="position:absolute;inset:0;opacity:0;z-index:{z};{estilo}">{html}</div>'

def print_(src, top=0):
    return f'<img class="print" src="assets/telas/{src}.png" style="top:{top}px;height:calc(100% - {top}px)" alt="">'

def dedo(id_, x, y):
    return f'<div class="toque" id="{id_}" style="left:{x}px;top:{y}px;opacity:0"></div>'

ICONE_COMPARTILHAR = '<svg class="icone-sis" viewBox="0 0 24 24" fill="none" stroke="#0a84ff" stroke-width="2"><path d="M12 3v12M7 8l5-5 5 5"/><rect x="4" y="10" width="16" height="11" rx="2"/></svg>'
TRES_PONTOS = '<svg class="icone-sis" viewBox="0 0 24 24" fill="#444"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>'
APPS = [("Fotos", "#e8a33d"), ("Câmera", "#5c6670"), ("Mensagens", "#3bb54a"), ("Mapas", "#4a90d9"), ("Música", "#e0445a"),
        ("Notas", "#f2c94c"), ("Relógio", "#2d2d2d"), ("Agenda", "#ef6c57"), ("Ajustes", "#8e8e93"), ("Arquivos", "#2f80ed"), ("Livros", "#f2994a")]

def tela_inicio(android_=False, fundo="#23354d", icid="ic-cardapio"):
    apps = "".join(f'<div class="app{" redondo" if android_ else ""}"><div class="ic" style="background:{c}"></div>{n}</div>' for n, c in APPS)
    apps += f'<div class="app{" redondo" if android_ else ""}" id="{icid}"><img class="ic" src="assets/telas/icone.png" alt="">Cardápio</div>'
    return f'<div style="position:absolute;inset:0;background:{fundo}"></div><div class="inicio">{apps}</div>'

def T(ini):
    return lambda g: round(g - ini, 2)

# ───────── 1. Abertura (0 – 11.2)
t = T(0)
cena("abertura", 0, 11.2, f'''
<div class="fundo-jabu"></div>
<div style="position:absolute;left:120px;top:110px;font-size:64px" id="ab-logo">{logo()}</div>
<h1 id="ab-h" style="position:absolute;left:120px;top:230px;width:900px;font:800 92px/0.98 var(--titulo);letter-spacing:-0.03em;color:#fff">Seu restaurante pronto no Mesaí</h1>
<p id="ab-t" style="position:absolute;left:120px;top:470px;width:640px;font-size:32px;line-height:1.4;color:rgba(255,255,255,.8)">Cardápio no tablet de cada mesa. Painel no tablet da cozinha.</p>
<div id="ab-tempo" style="position:absolute;left:120px;top:640px;display:inline-flex;gap:14px;align-items:center;background:#ffb000;color:#3a1230;border-radius:16px;padding:18px 26px;font:800 32px var(--titulo)">Uns 2 minutos por tablet</div>
{ipad(print_("ipad-boas-vindas"), left=1040, top=120, escala=0.6, wid="ab-ipad")}
{android(print_("painel-pedidos"), left=980, top=560, escala=0.5, wid="ab-and")}
<div id="ab-l1" style="position:absolute;left:1700px;top:90px;background:#fff;color:#3a1230;border-radius:12px;padding:10px 18px;font:800 26px var(--titulo)">Mesa</div>
<div id="ab-l2" style="position:absolute;left:1650px;top:930px;background:#fff;color:#3a1230;border-radius:12px;padding:10px 18px;font:800 26px var(--titulo)">Cozinha</div>
''', f'''
sobe("#ab-logo", 0.2); sobe("#ab-h", 0.5); sobe("#ab-t", {t(4.8)});
sobe("#ab-ipad", {t(4.9)}, 80); mostra("#ab-l1", {t(5.6)});
sobe("#ab-and", {t(6.6)}, 80); mostra("#ab-l2", {t(7.3)});
sobe("#ab-tempo", {t(9.2)});
''')

# ───────── 2. Painel → Mesas → Abrir (11.2 – 25.5)
t = T(11.2)
cena("painel", 11.2, 25.5, f'''
<div class="fundo-louca"></div>
{passo("No painel da casa", "Abra a aba Mesas", "Cada mesa tem a sua plaquinha. No tablet que vai ficar na mesa, toque em “Abrir”.", ["mesaí.com", "Painel", "Mesas", "Abrir"])}
{android(
    camada("pn-a", print_("painel-pedidos")) + camada("pn-b", print_("painel-plaquinhas")) + camada("pn-c", print_("android-boas-vindas"))
    + dedo("pn-d1", 905, 50) + dedo("pn-d2", 277, 542), wid="pn-dev")}
''', anima_passo("p", 0.3, [t(12.5), t(14.5), t(16.0), t(20.5)]) + f'''
sobe("#pn-dev", 0.1, 60); mostra("#pn-a", 0.1);
toque("#pn-d1", {t(16.2)}); mostra("#pn-b", {t(16.4)}, 0.3);
toque("#pn-d2", {t(21.6)}); mostra("#pn-c", {t(22.9)}, 0.45);
''')

# ───────── 3. iPad: tela de início (25.5 – 51.9)
t = T(25.5)
safari = f'<div class="safari"><span style="color:#0a84ff">‹ ›</span><div class="url">🔒 mesaí.com/m/…</div>{ICONE_COMPARTILHAR}</div>'
folha_share = '''<div class="folha" id="ia-folha" style="left:640px;top:84px;width:500px;opacity:0">
<div class="linha">Copiar</div><div class="linha">Adicionar aos Favoritos</div><div class="linha">Adicionar à Lista de Leitura</div>
<div class="linha dest" id="ia-add">Adicionar à Tela de Início <span style="margin-left:auto;font-size:30px">⊞</span></div><div class="linha">Buscar na Página</div></div>'''
dialogo = '''<div class="folha" id="ia-dlg" style="left:290px;top:180px;width:600px;opacity:0">
<div class="linha" style="justify-content:space-between;font-weight:700"><span style="color:#0a84ff">Cancelar</span>Adicionar à Tela de Início<span style="color:#0a84ff" id="ia-ok">Adicionar</span></div>
<div class="linha" style="gap:22px"><img src="assets/telas/icone.png" style="width:84px;height:84px;border-radius:20px" alt=""><div><b style="font-size:28px">Cardápio</b><br><span style="color:#888">mesaí.com</span></div></div></div>'''
cena("ipad-app", 25.5, 51.9, f'''
<div class="fundo-louca"></div>
{passo("iPad · parte 1", "Cardápio na tela de início", "Como um aplicativo: abre em tela cheia, sem a barra de endereço.", ["Compartilhar", "Adicionar à Tela de Início", "Adicionar"])}
{ipad(
    camada("ia-saf", safari + print_("ipad-boas-vindas", 74), "opacity:1")
    + folha_share + dialogo
    + camada("ia-home", tela_inicio())
    + camada("ia-full", print_("ipad-boas-vindas"))
    + dedo("ia-d1", 1140, 37) + dedo("ia-d2", 880, 330) + dedo("ia-d3", 840, 218) + dedo("ia-d4", 1064, 355),
    wid="ia-dev")}
<div id="ia-sem" style="position:absolute;left:1000px;top:930px;background:#3a1230;color:#fff;border-radius:14px;padding:14px 22px;font:800 28px var(--titulo);opacity:0">Sem barra de endereço e sem abas</div>
''', anima_passo("p", 0.3, [t(33.4), t(37.6), t(41.3)]) + f'''
sobe("#ia-dev", 0.1, 60);
toque("#ia-d1", {t(34.6)}); mostra("#ia-folha", {t(34.8)}, 0.3);
toque("#ia-d2", {t(39.6)}); some("#ia-folha", {t(39.9)}); mostra("#ia-dlg", {t(40.1)}, 0.3);
toque("#ia-d3", {t(42.2)}); some("#ia-dlg", {t(42.5)});
mostra("#ia-home", {t(43.3)}, 0.4); tl.fromTo("#ic-cardapio", {{ scale: 0 }}, {{ scale: 1, duration: 0.5, ease: "back.out(2)" }}, {t(43.8)});
toque("#ia-d4", {t(46.6)}); mostra("#ia-full", {t(47.0)}, 0.45);
sobe("#ia-sem", {t(49.2)});
''')

# ───────── 4. iPad: Acesso Guiado (51.9 – 66.2)
t = T(51.9)
lado = "".join(f'<div class="linha{" dest" if n == "Acessibilidade" else ""}" id="ig-l-{i}">{n}</div>' for i, n in enumerate(["Wi‑Fi", "Bluetooth", "Geral", "Acessibilidade", "Tela e Brilho", "Bateria", "Privacidade"]))
aces = "".join(f'<div class="linha{" dest" if n == "Acesso Guiado" else ""}">{n}</div>' for n in ["VoiceOver", "Zoom", "Tela e Tamanho do Texto", "Toque", "Acesso Guiado", "Siri"])
ajustes = f'''<div style="position:absolute;inset:0;background:#f2f2f7"></div>
<div style="position:absolute;left:0;top:0;bottom:0;width:400px;background:#fff;padding-top:24px"><div style="font:800 40px var(--titulo);padding:0 26px 18px">Ajustes</div><div class="folha" style="position:relative;box-shadow:none;border-radius:0">{lado}</div></div>
<div id="ig-pane1" style="position:absolute;left:440px;top:30px;width:700px;opacity:0;z-index:25"><div style="font:800 34px var(--titulo);margin-bottom:16px">Acessibilidade</div><div class="folha" style="position:relative;box-shadow:none">{aces}</div></div>
<div id="ig-pane2" style="position:absolute;left:440px;top:30px;width:700px;opacity:0;z-index:26"><div style="font:800 34px var(--titulo);margin-bottom:16px">Acesso Guiado</div>
<div class="folha" style="position:relative;box-shadow:none"><div class="linha">Acesso Guiado <span class="chave" id="ig-chave"><i id="ig-bola"></i></span></div><div class="linha">Ajustes do Código <span style="margin-left:auto;color:#888">›</span></div></div>
<p style="margin-top:14px;font-size:20px;color:#666">Deixa o iPad num app só. Pra começar, aperte 3 vezes o botão de cima.</p></div>
<div id="ig-cod" style="position:absolute;inset:0;background:rgba(0,0,0,.45);opacity:0;z-index:40"><div class="folha" style="left:390px;top:180px;width:400px;padding:30px;text-align:center"><b style="font-size:28px">Defina um código</b>
<div style="display:flex;gap:18px;justify-content:center;margin-top:30px">{"".join(f'<span id="ig-p{i}" style="width:22px;height:22px;border-radius:50%;border:2px solid #333"></span>' for i in range(6))}</div></div></div>'''
cena("ipad-guiado", 51.9, 66.2, f'''
<div class="fundo-louca"></div>
{passo("iPad · parte 2", "Ligue o Acesso Guiado", "Uma vez só em cada iPad. O código pode ser a mesma senha que o garçom usa no tablet.", ["Ajustes", "Acessibilidade", "Acesso Guiado"])}
{ipad(ajustes + dedo("ig-d1", 200, 271) + dedo("ig-d2", 790, 336) + dedo("ig-d3", 1080, 112), wid="ig-dev")}
''', anima_passo("p", 0.3, [t(54.9), t(56.8), t(58.6)]) + f'''
sobe("#ig-dev", 0.1, 60);
toque("#ig-d1", {t(57.0)}); mostra("#ig-pane1", {t(57.3)}, 0.3);
toque("#ig-d2", {t(58.8)}); some("#ig-pane1", {t(59.0)}, 0.2); mostra("#ig-pane2", {t(59.2)}, 0.3);
toque("#ig-d3", {t(60.9)}); tl.to("#ig-chave", {{ backgroundColor: "#34c759", duration: 0.2 }}, {t(61.0)}); tl.fromTo("#ig-bola", {{ x: 0 }}, {{ x: 26, duration: 0.2 }}, {t(61.0)});
mostra("#ig-cod", {t(61.8)}, 0.3);
''' + "".join(f'tl.to("#ig-p{i}", {{ backgroundColor: "#333", duration: 0.05 }}, {t(62.3 + i * 0.22)});\n' for i in range(6)) + f'''
some("#ig-cod", {t(64.4)});
''')

# ───────── 5. iPad: travar e soltar (66.2 – 84.2)
t = T(66.2)
barra_ag = '''<div id="it-barra" style="position:absolute;left:0;right:0;top:0;height:80px;background:rgba(20,20,22,.92);display:flex;align-items:center;justify-content:space-between;padding:0 30px;color:#fff;font:700 26px var(--texto);opacity:0;z-index:10">
<span style="color:#0a84ff">Opções</span><span>Acesso Guiado</span><span style="color:#0a84ff" id="it-ini">Iniciar</span></div>'''
teclado = f'''<div id="it-cod" style="position:absolute;inset:0;background:rgba(0,0,0,.5);opacity:0;z-index:12"><div class="folha" style="left:390px;top:200px;width:400px;padding:30px;text-align:center"><b style="font-size:28px">Digite o código</b>
<div style="display:flex;gap:18px;justify-content:center;margin-top:30px">{"".join(f'<span id="it-p{i}" style="width:22px;height:22px;border-radius:50%;border:2px solid #333"></span>' for i in range(6))}</div></div></div>'''
cena("ipad-trava", 66.2, 84.2, f'''
<div class="fundo-louca"></div>
{passo("iPad · parte 3", "Trave no cardápio", "Aperte 3 vezes o botão de cima e toque em Iniciar. Pra soltar, o garçom aperta 3 vezes de novo e digita o código.", ["3× botão de cima", "Iniciar"])}
{ipad(print_("ipad-cardapio-rodizio") + barra_ag + teclado + dedo("it-d1", 1110, 40) + dedo("it-d2", 590, 790) + '<div class="aviso" id="it-av1" style="opacity:0">Acesso Guiado iniciado</div><div class="aviso" id="it-av2" style="opacity:0;top:auto;bottom:40px">Acesso Guiado ativo</div><div class="aviso" id="it-av3" style="opacity:0">Acesso Guiado encerrado</div>', wid="it-dev")}
<div id="it-3x" style="position:absolute;left:1560px;top:110px;font:800 44px var(--titulo);color:#b3284c;opacity:0">3×</div>
<div id="it-cad" style="position:absolute;left:120px;top:880px;display:flex;gap:14px;align-items:center;background:#3a1230;color:#fff;border-radius:16px;padding:18px 26px;font:800 30px var(--titulo);opacity:0">🔒 Preso no cardápio</div>
''', anima_passo("p", 0.3, [t(67.8), t(70.9)]) + f'''
sobe("#it-dev", 0.1, 60);
mostra("#it-3x", {t(67.6)}, 0.2); pisca("#it-dev-botao", {t(68.0)}); pisca("#it-dev-botao", {t(68.45)}); pisca("#it-dev-botao", {t(68.9)}); some("#it-3x", {t(69.6)});
mostra("#it-barra", {t(69.6)}, 0.3);
toque("#it-d1", {t(71.2)}); some("#it-barra", {t(71.4)}); mostra("#it-av1", {t(71.6)}); some("#it-av1", {t(74.0)});
sobe("#it-cad", {t(72.8)});
tl.fromTo("#it-d2", {{ opacity: 0, y: 0 }}, {{ opacity: 1, y: 0, duration: 0.2 }}, {t(76.0)}); tl.to("#it-d2", {{ y: -260, duration: 0.7, ease: "power2.in" }}, {t(76.3)}); tl.to("#it-d2", {{ opacity: 0, duration: 0.2 }}, {t(77.0)});
mostra("#it-av2", {t(77.0)}, 0.2); some("#it-av2", {t(78.8)});
mostra("#it-3x", {t(80.0)}, 0.2); pisca("#it-dev-botao", {t(80.2)}); pisca("#it-dev-botao", {t(80.65)}); pisca("#it-dev-botao", {t(81.1)}); some("#it-3x", {t(81.7)});
mostra("#it-cod", {t(81.5)}, 0.3);
''' + "".join(f'tl.to("#it-p{i}", {{ backgroundColor: "#333", duration: 0.05 }}, {t(82.0 + i * 0.2)});\n' for i in range(6)) + f'''
some("#it-cod", {t(83.4)}); mostra("#it-av3", {t(83.5)}, 0.2);
''')

# ───────── 6. Android: tela inicial (84.2 – 100.2)
t = T(84.2)
chrome = f'<div class="chrome"><span>⌂</span><div class="url">mesaí.com/m/…</div>{TRES_PONTOS}</div>'
menu = '''<div class="folha" id="aa-menu" style="left:820px;top:20px;width:440px;border-radius:10px;opacity:0">
<div class="linha">Nova guia</div><div class="linha">Histórico</div><div class="linha">Downloads</div><div class="linha">Compartilhar…</div>
<div class="linha dest">Adicionar à tela inicial</div><div class="linha">Configurações</div></div>'''
inst = '''<div id="aa-dlg" style="position:absolute;inset:0;background:rgba(0,0,0,.4);opacity:0;z-index:20"><div class="folha" style="left:390px;top:220px;width:500px;padding:34px;border-radius:28px">
<b style="font-size:30px">Instalar app</b><div style="display:flex;gap:20px;align-items:center;margin-top:26px"><img src="assets/telas/icone.png" style="width:80px;height:80px;border-radius:50%" alt=""><div><b>Cardápio</b><br><span style="color:#777">mesaí.com</span></div></div>
<div style="display:flex;justify-content:flex-end;gap:40px;margin-top:34px;color:#1a73e8;font-weight:700"><span>Cancelar</span><span>Instalar</span></div></div></div>'''
cena("android-app", 84.2, 100.2, f'''
<div class="fundo-louca"></div>
{passo("Android · parte 1", "Cardápio na tela inicial", "Abre no Chrome. Depois de instalar, abre em tela cheia, junto dos outros apps.", ["⋮ três pontinhos", "Adicionar à tela inicial", "Instalar"])}
{android(camada("aa-chr", chrome + print_("android-boas-vindas", 70), "opacity:1") + menu + inst
    + camada("aa-home", tela_inicio(True, "#1f3a33", "aa-ic")) + camada("aa-full", print_("android-cardapio"))
    + dedo("aa-d1", 1245, 35) + dedo("aa-d2", 1040, 270) + dedo("aa-d3", 820, 436) + dedo("aa-d4", 1115, 350), wid="aa-dev")}
''', anima_passo("p", 0.3, [t(87.9), t(90.2), t(92.8)]) + f'''
sobe("#aa-dev", 0.1, 60);
toque("#aa-d1", {t(88.8)}); mostra("#aa-menu", {t(89.0)}, 0.25);
toque("#aa-d2", {t(91.0)}); some("#aa-menu", {t(91.2)}); mostra("#aa-dlg", {t(91.5)}, 0.3);
toque("#aa-d3", {t(93.6)}); some("#aa-dlg", {t(93.8)});
mostra("#aa-home", {t(95.0)}, 0.4); tl.fromTo("#aa-ic", {{ scale: 0 }}, {{ scale: 1, duration: 0.5, ease: "back.out(2)" }}, {t(95.5)});
toque("#aa-d4", {t(97.6)}); mostra("#aa-full", {t(98.0)}, 0.45);
''')

# ───────── 7. Android: ligar Fixar app (100.2 – 113.5)
t = T(100.2)
cfg = "".join(f'<div class="linha{" dest" if "Segurança" in n else ""}">{n}</div>' for n in ["Rede e internet", "Dispositivos conectados", "Apps", "Notificações", "Bateria", "Segurança e privacidade", "Tela"])
seg = "".join(f'<div class="linha{" dest" if n == "Fixar app" else ""}">{n}</div>' for n in ["Bloqueio de tela", "Encontre o dispositivo", "Criptografia e credenciais", "Fixar app"])
config = f'''<div style="position:absolute;inset:0;background:#f8f9fb"></div>
<div id="ac-p0" style="position:absolute;left:60px;top:40px;width:1160px"><div style="font:800 44px var(--titulo);margin-bottom:22px">Configurações</div><div class="folha" style="position:relative;box-shadow:none;border-radius:18px">{cfg}</div></div>
<div id="ac-p1" style="position:absolute;inset:0;background:#f8f9fb;opacity:0;z-index:30"><div style="position:absolute;left:60px;top:40px;width:1160px"><div style="font:800 44px var(--titulo);margin-bottom:22px">Segurança e privacidade</div><div class="folha" style="position:relative;box-shadow:none;border-radius:18px">{seg}</div></div></div>
<div id="ac-p2" style="position:absolute;inset:0;background:#f8f9fb;opacity:0;z-index:31"><div style="position:absolute;left:60px;top:40px;width:1160px"><div style="font:800 44px var(--titulo);margin-bottom:22px">Fixar app</div>
<div class="folha" style="position:relative;box-shadow:none;border-radius:18px"><div class="linha">Usar fixação de app <span class="chave android" id="ac-k1"><i id="ac-b1"></i></span></div><div class="linha">Pedir PIN antes de liberar <span class="chave android" id="ac-k2"><i id="ac-b2"></i></span></div></div>
<p style="margin-top:18px;font-size:22px;color:#666">Mantém o app na tela até alguém liberar com o PIN.</p></div></div>'''
cena("android-config", 100.2, 113.5, f'''
<div class="fundo-louca"></div>
{passo("Android · parte 2", "Ligue o Fixar app", "Em alguns aparelhos o nome é “Fixação de tela”. Marque pra pedir o PIN na hora de soltar.", ["Configurações", "Segurança", "Fixar app"])}
{android(config + dedo("ac-d1", 400, 427) + dedo("ac-d2", 400, 383) + dedo("ac-d3", 1170, 167) + dedo("ac-d4", 1170, 238), wid="ac-dev")}
''', anima_passo("p", 0.3, [t(100.6), t(102.6), t(105.2)]) + f'''
sobe("#ac-dev", 0.1, 60);
toque("#ac-d1", {t(103.0)}); mostra("#ac-p1", {t(103.3)}, 0.3);
toque("#ac-d2", {t(105.6)}); mostra("#ac-p2", {t(105.9)}, 0.3);
toque("#ac-d3", {t(110.6)}); tl.to("#ac-k1", {{ backgroundColor: "#1a73e8", duration: 0.2 }}, {t(110.7)}); tl.fromTo("#ac-b1", {{ x: 0 }}, {{ x: 26, duration: 0.2 }}, {t(110.7)});
toque("#ac-d4", {t(112.2)}); tl.to("#ac-k2", {{ backgroundColor: "#1a73e8", duration: 0.2 }}, {t(112.3)}); tl.fromTo("#ac-b2", {{ x: 0 }}, {{ x: 26, duration: 0.2 }}, {t(112.3)});
''')

# ───────── 8. Android: fixar o cardápio (113.5 – 125.5)
t = T(113.5)
navbar = '<div style="position:absolute;left:0;right:0;bottom:0;height:56px;background:rgba(0,0,0,.75);display:flex;justify-content:center;gap:180px;align-items:center;color:#fff;font-size:30px;z-index:8"><span>◁</span><span>○</span><span>▢</span></div>'
recentes = '''<div style="position:absolute;inset:0;background:#2b2d31"></div>
<img src="assets/telas/android-cardapio.png" style="position:absolute;left:290px;top:150px;width:700px;height:438px;border-radius:22px;object-fit:cover" alt="">
<img src="assets/telas/icone.png" style="position:absolute;left:608px;top:84px;width:64px;height:64px;border-radius:50%" alt="">
<div class="folha" id="af-menu" style="left:500px;top:160px;width:300px;border-radius:14px;opacity:0"><div class="linha">Informações do app</div><div class="linha">Tela dividida</div><div class="linha dest">Fixar</div></div>'''
cena("android-fixar", 113.5, 125.5, f'''
<div class="fundo-louca"></div>
{passo("Android · parte 3", "Fixe o cardápio", "Aplicativos recentes, toque no ícone do cardápio e escolha Fixar. Só sai com o PIN.", ["▢ Recentes", "Ícone do cardápio", "Fixar"])}
{android(print_("android-cardapio") + navbar + camada("af-rec", recentes) + camada("af-fix", print_("android-cardapio"))
    + dedo("af-d1", 820, 772) + dedo("af-d2", 640, 116) + dedo("af-d3", 650, 290)
    + '<div class="aviso" id="af-av" style="opacity:0">App fixado</div>', wid="af-dev")}
<div id="af-cad" style="position:absolute;left:120px;top:880px;display:flex;gap:14px;align-items:center;background:#3a1230;color:#fff;border-radius:16px;padding:18px 26px;font:800 30px var(--titulo);opacity:0">🔒 Só sai com o PIN</div>
''', anima_passo("p", 0.3, [t(114.8), t(117.8), t(119.6)]) + f'''
sobe("#af-dev", 0.1, 60);
toque("#af-d1", {t(116.0)}); mostra("#af-rec", {t(116.2)}, 0.3);
toque("#af-d2", {t(118.4)}); mostra("#af-menu", {t(118.6)}, 0.25);
toque("#af-d3", {t(120.0)}); mostra("#af-fix", {t(120.3)}, 0.35);
mostra("#af-av", {t(120.8)}); some("#af-av", {t(123.6)}); sobe("#af-cad", {t(121.4)});
''')

# ───────── 9. Cozinha (125.5 – 139.6)
t = T(125.5)
cena("cozinha", 125.5, 139.6, f'''
<div class="fundo-louca"></div>
{passo("Na cozinha", "Painel na tela de início", "No tablet da cozinha, abra o painel e adicione à tela de início do mesmo jeito. Cada pedido chega com o número da mesa e um aviso sonoro.", ["Painel", "Adicionar à tela de início"])}
{android(print_("painel-pedidos") + '<div id="cz-cobre" style="position:absolute;left:28px;top:310px;width:386px;height:232px;background:#fdf3d9;border-radius:14px"></div>'
    + '<div class="aviso" id="cz-av" style="opacity:0;background:#b3284c">🔔 Plim! Pedido da mesa 5</div>', wid="cz-dev")}
''', anima_passo("p", 0.3, [t(129.0), t(131.0)]) + f'''
sobe("#cz-dev", 0.1, 60);
tl.to("#cz-cobre", {{ opacity: 0, duration: 0.45 }}, {t(134.4)});
mostra("#cz-av", {t(134.3)}, 0.25); tl.fromTo("#cz-av", {{ y: -30 }}, {{ y: 0, duration: 0.4, ease: "back.out(2)" }}, {t(134.3)}); some("#cz-av", {t(138.6)});
''')

# ───────── 10. Boas-vindas (139.6 – 152.0)
t = T(139.6)
cena("boasvindas", 139.6, 152.0, f'''
<div class="fundo-louca"></div>
{passo("Na mesa", "Boas-vindas da casa", "O cliente senta e já escolhe rodízio ou à la carte. Quem está junto pede pelo celular, lendo o QR.", ["Rodízio ou à la carte", "QR na tela"])}
{ipad(print_("ipad-boas-vindas") + camada("bv-esc", print_("ipad-escolha")) + camada("bv-vol", print_("ipad-boas-vindas"))
    + '<div id="bv-qr" style="position:absolute;left:880px;top:250px;width:256px;height:330px;border:8px solid #ffb000;border-radius:26px;opacity:0"></div>', wid="bv-dev")}
''', anima_passo("p", 0.3, [t(143.5), t(147.0)]) + f'''
sobe("#bv-dev", 0.1, 60);
mostra("#bv-esc", {t(142.8)}, 0.4); mostra("#bv-vol", {t(146.2)}, 0.4);
tl.fromTo("#bv-qr", {{ opacity: 0, scale: 1.15 }}, {{ opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2)" }}, {t(147.0)});
''')

# ───────── 11. Final (152.0 – 167.0)
t = T(152.0)
cena("final", 152.0, 167.0, f'''
<div class="fundo-jabu"></div>
<div id="fi-l1" style="position:absolute;left:0;right:0;top:250px;text-align:center;font:800 88px/1 var(--titulo);letter-spacing:-0.03em;color:#fff">Tablet na mesa.</div>
<div id="fi-l2" style="position:absolute;left:0;right:0;top:360px;text-align:center;font:800 88px/1 var(--titulo);letter-spacing:-0.03em;color:#ffb000">Painel na cozinha.</div>
<div id="fi-logo" style="position:absolute;left:0;right:0;top:560px;text-align:center;font-size:150px">{logo()}</div>
<p id="fi-t" style="position:absolute;left:0;right:0;top:780px;text-align:center;font-size:36px;color:rgba(255,255,255,.85)">O pedido sai da mesa e vai direto pra cozinha.</p>
<p id="fi-u" style="position:absolute;left:0;right:0;top:860px;text-align:center;font:800 40px var(--titulo);color:#ffb000">mesaí.com</p>
''', f'''
sobe("#fi-l1", {t(153.8)}); sobe("#fi-l2", {t(156.0)});
sobe("#fi-logo", {t(161.0)}); sobe("#fi-t", {t(162.0)}); sobe("#fi-u", {t(163.0)});
''')

TOTAL = 167.0

# ───────── escreve as cenas
for id_, ini, fim, html, js in cenas:
    html = html.replace('id="p-', f'id="{id_}-p-').replace('id="p"', f'id="{id_}-p"')
    js = js.replace('"#p-', f'"#{id_}-p-')
    doc = f'''<template>
  <style>#root {{ position: absolute; inset: 0; }}</style>
  <div id="root" data-composition-id="{id_}" data-width="1920" data-height="1080" class="cena">
{html}
  </div>
  <script>
{AJUDA}
{js}
window.__timelines["{id_}"] = tl;
  </script>
</template>
'''
    (AQUI / "compositions" / f"{id_}.html").write_text(doc, encoding="utf-8")

hosts = "\n".join(
    f'      <div id="{id_}" class="clip" data-composition-id="{id_}" data-composition-src="compositions/{id_}.html" data-start="{ini}" data-duration="{round(fim - ini, 2)}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>'
    for id_, ini, fim, _, _ in cenas)

index = f'''<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <link rel="stylesheet" href="assets/comum.css" />
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #f6f1f5; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-width="1920" data-height="1080">
{hosts}
      <audio id="voz" class="clip" src="assets/audio/narracao.mp3" data-start="0" data-duration="165.3" data-track-index="2" data-volume="1"></audio>
      <audio id="musica" class="clip" src="assets/audio/musica.mp3" data-start="0" data-duration="{TOTAL}" data-track-index="3" data-volume="0.14" data-fade-in="1" data-fade-out="3"></audio>
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
'''
(AQUI / "index.html").write_text(index, encoding="utf-8")
print("cenas:", len(cenas), "duração:", TOTAL)
