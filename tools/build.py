"""Build the LG webOS app from your own Heroes III Complete installation.

Usage:
  python tools/build.py --game "C:/Games/HoMM 3 Complete" \
      --engine ../homm3-engine/build/client-cmake/artifacts \
      --web ../homm3-web/web/port --stage stage [--ipk-out dist]

The original installation is never modified; files are only copied into the stage.
The resulting stage/IPK contains retail game data: keep it private.
"""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
ARCHIVES = ('h3bitmap.lod', 'h3sprite.lod', 'h3ab_bmp.lod', 'h3ab_spr.lod', 'heroes3.snd', 'h3ab_ahd.snd')


def find_case_insensitive(folder, name):
    for path in folder.iterdir():
        if path.name.lower() == name:
            return path
    raise FileNotFoundError(folder / name)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--game', type=Path, required=True, help='Heroes III Complete folder (with Data, Maps, Mp3)')
    parser.add_argument('--engine', type=Path, required=True, help='Folder with game.js and game.wasm from homm3-engine')
    parser.add_argument('--web', type=Path, required=True, help='homm3-web/web/port (music.js, sfx.js)')
    parser.add_argument('--stage', type=Path, required=True)
    parser.add_argument('--ipk-out', type=Path)
    args = parser.parse_args()

    stage = args.stage.resolve()
    if stage.exists():
        shutil.rmtree(stage)
    shutil.copytree(ROOT / 'app', stage)
    for name in ('game.js', 'game.wasm'):
        shutil.copyfile(args.engine / name, stage / name)
    shutil.copyfile(args.web / 'sfx.js', stage / 'sfx.js')
    music = (args.web / 'music.js').read_text(encoding='utf-8')
    # A decoded track takes tens of MB; the TV keeps only one in memory.
    old = 'if (cache.size > 4) cache.delete'
    if music.count(old) != 1:
        raise ValueError('Unexpected music.js; check the homm3-web revision')
    (stage / 'music.js').write_text(music.replace(old, 'if (cache.size > 1) cache.delete'), encoding='utf-8')

    files = {'archives': [], 'maps': [], 'music': {}}
    data = find_case_insensitive(args.game, 'data')
    (stage / 'data').mkdir()
    for name in ARCHIVES:
        source = find_case_insensitive(data, name)
        shutil.copyfile(source, stage / 'data' / source.name)
        files['archives'].append({'name': source.name, 'url': 'data/' + source.name, 'size': source.stat().st_size})
    (stage / 'maps').mkdir()
    for source in sorted(find_case_insensitive(args.game, 'maps').iterdir()):
        if source.suffix.lower() in ('.h3m', '.h3c'):
            shutil.copyfile(source, stage / 'maps' / source.name)
            files['maps'].append({'name': source.name, 'url': 'maps/' + source.name, 'size': source.stat().st_size})
    (stage / 'mp3').mkdir()
    for source in sorted(find_case_insensitive(args.game, 'mp3').iterdir()):
        if source.suffix.lower() == '.mp3':
            shutil.copyfile(source, stage / 'mp3' / source.name)
            files['music'][source.name.lower()] = {'name': source.name, 'url': 'mp3/' + source.name}
    (stage / 'files.js').write_text('const gameFiles = ' + json.dumps(files) + ';\n', encoding='utf-8')
    total = sum(path.stat().st_size for path in stage.rglob('*') if path.is_file())
    print(f'stage {stage}: {total / 1048576:.1f} MiB, {len(files["maps"])} maps, {len(files["music"])} music tracks')

    if args.ipk_out:
        command = shutil.which('ares-package.cmd') or shutil.which('ares-package')
        if not command:
            raise FileNotFoundError('ares-package (webOS CLI) not found')
        args.ipk_out.mkdir(parents=True, exist_ok=True)
        subprocess.run([command, '--no-minify', '-o', str(args.ipk_out.resolve()), str(stage)], check=True)


if __name__ == '__main__':
    main()
