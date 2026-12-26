"""生成 Web 用字体。

策略：
  1. NotoSansHans-Black 切成两份——
     - common.woff2：GB2312 常用字 + 标点 + ASCII，随页面加载（约 1.4MB）
     - full.woff2：完整字库，只在常用字缺失时按需回退（约 6.3MB）
  2. 其余字体直接转 woff2（都很小）。

输出到 assets/fonts/web/。
"""
import os
import json

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "fonts", "web")
os.makedirs(OUT, exist_ok=True)


def build_charset():
    chars = set()
    for cp in range(0x20, 0x7F):
        chars.add(chr(cp))
    chars.update(
        "、。〃々〈〉《》「」『』【】〔〕〖〗！＂＃％＆＇（）＊＋，－．／：；＜＝＞？＠［＼］＾＿｀｛｜｝～￥…—–·•‘’“”"
        "　０１２３４５６７８９ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ"
    )
    for hi in range(0xB0, 0xF8):
        for lo in range(0xA1, 0xFF):
            try:
                chars.add(bytes([hi, lo]).decode("gb2312"))
            except UnicodeDecodeError:
                pass
    return chars


def subset_to_woff2(src, dst, text):
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.recalc_bounds = True
    opts.drop_tables += ["DSIG"]
    font = subset.load_font(src, opts)
    sub = subset.Subsetter(options=opts)
    sub.populate(text=text)
    sub.subset(font)
    subset.save_font(font, dst, opts)
    font.close()


def plain_woff2(src, dst):
    f = TTFont(src)
    f.flavor = "woff2"
    f.save(dst)
    f.close()


def kb(path):
    return os.path.getsize(path) / 1024


def main():
    cn_src = os.path.join(ROOT, "assets", "NotoSansHans-Black.otf")

    # 1. 常用字子集
    chars = build_charset()
    print(f"common charset: {len(chars)} chars", flush=True)
    common = os.path.join(OUT, "NotoSansHans-Black-common.woff2")
    subset_to_woff2(cn_src, common, "".join(chars))
    print(f"  common.woff2: {kb(common):.0f} KB", flush=True)

    # 2. 完整字库（回退用，平时不加载）
    full = os.path.join(OUT, "NotoSansHans-Black.woff2")
    if not os.path.exists(full):
        plain_woff2(cn_src, full)
    print(f"  full.woff2  : {kb(full):.0f} KB", flush=True)

    # 3. 其余小字体
    for src, dst in [
        ("assets/NovecentoWideUltraBold.otf", "NovecentoWideUltraBold.woff2"),
        ("assets/EndfieldByButan.ttf", "EndfieldByButan.woff2"),
        ("assets/fonts/Saira.ttf", "Saira.woff2"),
    ]:
        sp = os.path.join(ROOT, src)
        dp = os.path.join(OUT, dst)
        if os.path.exists(sp):
            plain_woff2(sp, dp)
            print(f"  {dst}: {kb(dp):.0f} KB", flush=True)

    # 4. 记录常用字范围，供运行时判断是否需要回退到全量字库
    ranges = []
    for ch in sorted(chars):
        cp = ord(ch)
        if ranges and cp == ranges[-1][1] + 1:
            ranges[-1][1] = cp
        else:
            ranges.append([cp, cp])
    meta = {"ranges": ranges, "count": len(chars)}
    with open(os.path.join(OUT, "charset.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  charset.json: {len(ranges)} ranges")

    # 清理测试产物
    test = os.path.join(OUT, "_test-subset.woff2")
    if os.path.exists(test):
        os.remove(test)

    print("DONE")


if __name__ == "__main__":
    main()
