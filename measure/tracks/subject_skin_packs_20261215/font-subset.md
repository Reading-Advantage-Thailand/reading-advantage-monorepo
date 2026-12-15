# Font subsets: subject skin packs

Track: `subject_skin_packs_20261215`. Task 3.15. Spec: FR-4, D-7, AC-9.

## Sources

| Subset file | Source file | Face | Weight | Licence |
| --- | --- | --- | --- | --- |
| `noto-sans-sc-subset.woff2` | `/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc` | Noto Sans CJK SC, font number 2 | 400 | SIL Open Font License 1.1 |
| `noto-sans-latin-subset.woff2` | `/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf` | Noto Sans | 400 | SIL Open Font License 1.1 |

Target folder: `apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/`. Each subset file has its OFL text file beside it
(`OFL-noto-sans-sc.txt` and `OFL-noto-sans.txt`). No pack manifest lists a font file.

## Subset command

The Python is the fontTools venv of the f5tts cache, `~/.cache/f5tts/.venv/bin/python` (fontTools 4.69.1 with brotli). The repository holds no `.venv`, and `pyftsubset` sits on no path.
Each codepoint file holds the comma-separated `U+XXXX` tokens of the lists below.

```
~/.cache/f5tts/.venv/bin/python -m fontTools.subset /usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc --font-number=2 --unicodes-file=<hanzi-codepoints-file> --flavor=woff2 --layout-features='*' --output-file=apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/noto-sans-sc-subset.woff2
~/.cache/f5tts/.venv/bin/python -m fontTools.subset /usr/share/fonts/truetype/noto/NotoSans-Regular.ttf --unicodes-file=<latin-codepoints-file> --flavor=woff2 --layout-features='*' --output-file=apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/noto-sans-latin-subset.woff2
```

## Sizes

Hanzi subset bytes: 25620 (budget 256000)
Latin subset bytes: 19044 (budget 61440)

## Codepoints

The hanzi list is the six characters of the sample sentence `ZHONGWEN_SAMPLE` (U+6211 U+559C U+6B22 U+5403 U+7C73 U+996D) plus the characters of the YCT 1 list in
`measure/tracks/zhongwen_advantage_program_20261006/sources.md` and the numerals one to ten. The count is 98.

Hanzi codepoints: U+4E00 U+4E03 U+4E09 U+4E0D U+4E2A U+4E2D U+4E48 U+4E5D U+4E8C U+4E94 U+4EBA U+4EC0 U+4ECA U+4ED6 U+4EEC U+4F60 U+516B U+516D U+5174 U+518D U+51E0 U+5341 U+53BB U+53D1 U+53E3 U+53EB U+53F7 U+5403 U+5417 U+548C U+54E5 U+54EA U+5546 U+559C U+559D U+56DB U+56FD U+5728 U+591A U+5927 U+5929 U+5934 U+5976 U+5979 U+597D U+5988 U+59D0 U+5B50 U+5B66 U+5BB6 U+5C0F U+5C81 U+5E08 U+5E97 U+5F88 U+6211 U+624B U+660E U+661F U+662F U+6708 U+6709 U+671F U+6735 U+6761 U+679C U+6821 U+6B22 U+6C34 U+70B9 U+7231 U+7238 U+725B U+72D7 U+732B U+73B0 U+7684 U+770B U+773C U+775B U+7C73 U+8001 U+8033 U+82F9 U+89C1 U+8BA4 U+8BC6 U+8C01 U+8C22 U+8FD9 U+90A3 U+957F U+9762 U+996D U+9AD8 U+9C7C U+9E1F U+9F3B

Latin codepoints: U+0020 to U+007E, the 25 pinyin letters (U+0101 U+00E1 U+01CE U+00E0 U+0113 U+00E9 U+011B U+00E8 U+012B U+00ED U+01D0 U+00EC U+014D U+00F3 U+01D2 U+00F2 U+016B U+00FA U+01D4 U+00F9 U+01D6 U+01D8 U+01DA U+01DC U+00FC), U+0261, U+0300 to U+0304 and U+030C.

## cmap check

The check opens the latin subset with fontTools and tests each of the 25 pinyin letters against the cmap. It ran once with the same Python:

```
~/.cache/f5tts/.venv/bin/python cmap-check.py apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/noto-sans-latin-subset.woff2
pinyin letters checked: 25
U+0101 ā present
U+00E1 á present
U+01CE ǎ present
U+00E0 à present
U+0113 ē present
U+00E9 é present
U+011B ě present
U+00E8 è present
U+012B ī present
U+00ED í present
U+01D0 ǐ present
U+00EC ì present
U+014D ō present
U+00F3 ó present
U+01D2 ǒ present
U+00F2 ò present
U+016B ū present
U+00FA ú present
U+01D4 ǔ present
U+00F9 ù present
U+01D6 ǖ present
U+01D8 ǘ present
U+01DA ǚ present
U+01DC ǜ present
U+00FC ü present
Missing pinyin letters: 0
```

Missing pinyin letters: 0
