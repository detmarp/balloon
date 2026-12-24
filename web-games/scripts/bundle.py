#!/usr/bin/env python3
"""Bundle web-games/core + a game folder (or the full live-demo menu) into a self-contained HTML file."""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORE_MODULES = ['fingers.js', 'ui.js', 'app.js']


def strip_esm(code: str) -> str:
    code = re.sub(r'^\s*import\s+[^;]+;\s*$', '', code, flags=re.MULTILINE)
    code = re.sub(r'^export\s+(?=(const|let|var|function|class)\b)', '', code, flags=re.MULTILINE)
    return code.strip()


def collect_shared_imports(raw_js: str) -> list[str]:
    found: list[str] = []
    for match in re.finditer(r"from\s+['\"]\.\./shared/([\w.-]+\.js)['\"]", raw_js):
        name = match.group(1)
        if name not in found:
            found.append(name)
    return found


def load_shared_blocks(names: list[str]) -> list[str]:
    blocks: list[str] = []
    for name in names:
        mod_path = ROOT / 'shared' / name
        if not mod_path.exists():
            raise FileNotFoundError(f'Missing shared module: shared/{name}')
        blocks.append(f'// --- shared/{name} ---\n{strip_esm(mod_path.read_text())}')
    return blocks


def collect_local_imports(raw_js: str) -> list[str]:
    found: list[str] = []
    for match in re.finditer(r"from\s+['\"]\./([\w.-]+\.js)['\"]", raw_js):
        name = match.group(1)
        if name not in found:
            found.append(name)
    return found


def load_local_blocks(game_dir: str, names: list[str]) -> list[str]:
    blocks: list[str] = []
    for name in names:
        mod_path = ROOT / game_dir / name
        if not mod_path.exists():
            raise FileNotFoundError(f'Missing local module: {game_dir}/{name}')
        blocks.append(f'// --- {game_dir}/{name} ---\n{strip_esm(mod_path.read_text())}')
    return blocks


def find_app_class(raw_js: str, game_dir: str) -> str:
    match = re.search(r'^\s*export\s+class\s+(\w+)', raw_js, flags=re.MULTILINE)
    if not match:
        raise ValueError(f'No exported app class found in {game_dir}/app.js')
    return match.group(1)


def safe_json_for_script(obj) -> str:
    return json.dumps(obj).replace('</', '<\\/').replace('<!--', '<\\!--')


def load_shell_css(inline: bool) -> str:
    shell_css = (ROOT / 'core' / 'shell.css').read_text()
    if inline:
        # Avoid height:100% viewport feedback inside inline embeds
        shell_css = re.sub(r'width:\s*100%;\s*height:\s*100%;\s*(?:overflow:\s*hidden;\s*)?', '', shell_css)
        shell_css = re.sub(r'min-height:\s*100%;\s*', '', shell_css)
    return shell_css


def build(game_dir: str, inline: bool = False, out_path: str | None = None) -> str:
    game_path = ROOT / game_dir
    shell_css = load_shell_css(inline)
    game_html = (game_path / 'index.html').read_text()
    style_match = re.search(r'<style>([\s\S]*?)</style>', game_html)
    game_css = style_match.group(1).strip() if style_match else ''
    title_match = re.search(r'<title>([\s\S]*?)</title>', game_html)
    title = title_match.group(1).strip() if title_match else game_dir

    if inline:
        title = f'{title} (Inline)'

    core_blocks = []
    for mod in CORE_MODULES:
        mod_path = ROOT / 'core' / mod
        if mod_path.exists():
            core_blocks.append(f'// --- core/{mod} ---\n{strip_esm(mod_path.read_text())}')

    raw_game_js = (game_path / 'app.js').read_text()
    shared_blocks = load_shared_blocks(collect_shared_imports(raw_game_js))
    local_blocks = load_local_blocks(game_dir, collect_local_imports(raw_game_js))
    cls_name = find_app_class(raw_game_js, game_dir)
    game_js = strip_esm(raw_game_js)
    extra_opts = 'inlineCap: true, backUrl: null' if inline else 'backUrl: null'
    palettes_path = ROOT / 'palettes.json'
    palettes_js = (
        f'window.__EMBEDDED_PALETTES__ = {safe_json_for_script(json.loads(palettes_path.read_text()))};\n'
        if palettes_path.exists()
        else ''
    )
    boot_js = f'runApp({cls_name}, {{ ...APP_OPTIONS, {extra_opts} }});'

    css_block = f'{shell_css}\n\n{game_css}' if game_css else shell_css
    parts = ([palettes_js.strip()] if palettes_js else []) + core_blocks + shared_blocks + local_blocks + [f'// --- {game_dir}/app.js ---\n{game_js}\n\n{boot_js}']
    scripts = '\n\n'.join(parts)

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>{title}</title>
  <style>
{css_block}
  </style>
</head>
<body>
  <script>
{scripts}
  </script>
</body>
</html>
"""
    if out_path:
        Path(out_path).write_text(html)
    return html


def build_menu(inline: bool = False, out_path: str | None = None) -> str:
    index_html = (ROOT / 'index.html').read_text()
    menu_css = (ROOT / 'menu.css').read_text()
    games = json.loads((ROOT / 'games.json').read_text())
    palettes_path = ROOT / 'palettes.json'
    palettes = json.loads(palettes_path.read_text()) if palettes_path.exists() else {}
    shell_css = load_shell_css(inline)

    core_blocks = []
    for mod in CORE_MODULES:
        mod_path = ROOT / 'core' / mod
        if mod_path.exists():
            core_blocks.append(f'// --- core/{mod} ---\n{strip_esm(mod_path.read_text())}')

    # Wrap each unique app in its own closure returning { AppClass, options }
    factory_entries = []
    shared_names: list[str] = []
    seen: set[str] = set()
    for g in games:
        rel = g['path']
        if rel in seen:
            continue
        seen.add(rel)
        clean_dir = rel.strip('./').strip('/')
        raw_js = (ROOT / clean_dir / 'app.js').read_text()
        for name in collect_shared_imports(raw_js):
            if name not in shared_names:
                shared_names.append(name)
        local_blocks = load_local_blocks(clean_dir, collect_local_imports(raw_js))
        cls_name = find_app_class(raw_js, clean_dir)
        game_js = strip_esm(raw_js)
        body_js = '\n\n'.join(local_blocks + [game_js])
        key_json = safe_json_for_script(rel)
        factory_entries.append(
            f'  {key_json}: function() {{\n{body_js}\n    return {{ AppClass: {cls_name}, options: APP_OPTIONS }};\n  }}'
        )

    shared_blocks = load_shared_blocks(shared_names)

    if inline:
        # Avoid min-height:100% feedback inside inline embeds while letting tiles scroll naturally
        menu_css = re.sub(r'min-height:\s*100%;\s*', '', menu_css)

    css_block = menu_css
    html = re.sub(
        r'<link\s+rel="stylesheet"\s+href="\./menu\.css"\s*/>',
        lambda _: f'<style id="active-style">\n{css_block}\n  </style>',
        index_html,
    )

    if inline:
        html = html.replace('<title>Web things</title>', '<title>Web things (Inline)</title>')

    inline_flag_js = 'true' if inline else 'false'
    bootstrap = (
        f'window.__EMBEDDED_GAMES__ = {safe_json_for_script(games)};\n'
        f'window.__EMBEDDED_PALETTES__ = {safe_json_for_script(palettes)};\n'
        f'const __MENU_CSS__ = {safe_json_for_script(css_block)};\n'
        f'const __SHELL_CSS__ = {safe_json_for_script(shell_css)};\n'
        f'const __INLINE_MODE__ = {inline_flag_js};\n\n'
        + '\n\n'.join(core_blocks + shared_blocks)
        + '\n\nconst __APP_FACTORIES__ = {\n'
        + ',\n'.join(factory_entries)
        + '\n};\n\n'
        + """window.__GET_APP_MODULE__ = function(path) {
  const factory = __APP_FACTORIES__[path];
  return factory ? factory() : null;
};

window.__LAUNCH_EMBEDDED_APP__ = function(path) {
  const mod = window.__GET_APP_MODULE__(path);
  if (!mod) return;
  const loop = window.__MENU_LOOP__;
  if (loop && typeof loop.pauseDemos === 'function') loop.pauseDemos();

  const styleEl = document.getElementById('active-style');
  const menuWrap = document.querySelector('.menu-wrap');
  const prevMenuScroll = menuWrap ? (menuWrap.scrollTop || 0) : 0;
  const prevWinScroll = typeof window.scrollY === 'number' ? window.scrollY : 0;
  if (styleEl) styleEl.textContent = __SHELL_CSS__;
  if (menuWrap) menuWrap.remove();

  let launched = null;
  const returnToMenu = () => {
    if (launched && loop && typeof loop.unregisterTick === 'function') {
      loop.unregisterTick(launched);
    }
    launched = null;
    if (styleEl) styleEl.textContent = __MENU_CSS__;
    if (menuWrap && !menuWrap.isConnected) {
      document.body.insertBefore(menuWrap, document.body.firstChild || null);
    }
    if (menuWrap) menuWrap.scrollTop = prevMenuScroll;
    if (typeof window.scrollTo === 'function') window.scrollTo(0, prevWinScroll);
    if (loop && typeof loop.resumeDemos === 'function') loop.resumeDemos();
  };

  launched = runApp(mod.AppClass, {
    ...mod.options,
    inlineCap: __INLINE_MODE__,
    backUrl: null,
    externalRaf: true,
    onExit: returnToMenu,
  });
  if (loop && typeof loop.registerTick === 'function') {
    launched.tick();
    loop.registerTick(launched);
  }
};
"""
    )

    def wrap_module(match: re.Match) -> str:
        body = strip_esm(match.group(1))
        return f'<script>\n{bootstrap}\n(async () => {{\n{body}\n}})();\n  </script>'

    html = re.sub(r'<script type="module">([\s\S]*?)</script>', wrap_module, html)

    if out_path:
        Path(out_path).write_text(html)
    return html


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print('Usage: bundle.py <game-dir|--menu> [--inline] [-o out.html]', file=sys.stderr)
        sys.exit(1)
    target = sys.argv[1]
    inline_flag = '--inline' in sys.argv
    out = None
    if '-o' in sys.argv:
        idx = sys.argv.index('-o')
        out = sys.argv[idx + 1]
    if target == '--menu':
        result = build_menu(inline=inline_flag, out_path=out)
    else:
        result = build(target, inline=inline_flag, out_path=out)
    if not out:
        sys.stdout.write(result)
