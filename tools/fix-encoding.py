"""把 backend.js 里被 PowerShell 弄乱的注释修回正常中文。

PowerShell 5 的 Set-Content -Encoding UTF8 会加 BOM 并可能按 ANSI 重新解码，
导致中文注释变成乱码。这里统一按 UTF-8 读写，并顺带修掉已知的乱码片段。
"""
import io
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = os.path.join(ROOT, "js", "backend.js")

# 已知乱码 -> 正确文本
FIXES = {
    "// 璐寸焊鍦ㄦ渶涓婂眰": "// 贴纸在最上层",
    "// 浼炵洊": "// 伞盖",
    "// 鑿屾焺": "// 菌柄",
    "// 鏂囧瓧": "// 文字",
    "// 閲嶅奖": "// 重影",
}

def main():
    with io.open(TARGET, "r", encoding="utf-8", errors="replace") as f:
        text = f.read()

    # 去掉可能存在的 BOM
    text = text.lstrip("\ufeff")

    for bad, good in FIXES.items():
        text = text.replace(bad, good)

    # 找出仍含替换字符或明显乱码的行，报告出来
    bad_lines = []
    for i, line in enumerate(text.splitlines(), 1):
        if "\ufffd" in line:
            bad_lines.append((i, line))

    with io.open(TARGET, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)

    print(f"wrote {TARGET}")
    if bad_lines:
        print(f"still {len(bad_lines)} lines with replacement chars:")
        for i, line in bad_lines[:20]:
            print(f"  {i}: {line}")
    else:
        print("no replacement chars remain")


if __name__ == "__main__":
    main()
