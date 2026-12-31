#!/usr/bin/env python3
"""
Aureole 站点群统一数据更新入口（纯 Python 标准库）
==================================================
依次调用 ai-radar / 860608-radar / sec 三个站点的数据管道脚本，
并在末尾输出各站点的执行状态与耗时汇总。

用法示例：
  python3 tools/update_all.py
  python3 tools/update_all.py --only ai,sec --no-translate
  python3 tools/update_all.py --site-base https://860608.xyz
  python3 tools/update_all.py --date 2026-12-30 --fail-fast
"""

import argparse
import os
import subprocess
import sys
import time

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from tools.pipeline_common import get_github_token, validate_date  # noqa: E402

PIPELINES = {
    "ai": {
        "label": "智讯雷达 (ai-radar)",
        "script": os.path.join(ROOT_DIR, "ai-radar", "build_data.py"),
        "site_env": "AI_RADAR_SITE_BASE",
        "site_path": "ai-radar",
        "supports_no_translate": True,
        "supports_no_contributors": False,
        "supports_no_kev_cvss": False,
    },
    "radar": {
        "label": "开源趋势雷达 (860608-radar)",
        "script": os.path.join(ROOT_DIR, "860608-radar", "build_radar.py"),
        "site_env": "RADAR_SITE_BASE",
        "site_path": "860608-radar",
        "supports_no_translate": False,
        "supports_no_contributors": True,
        "supports_no_kev_cvss": False,
    },
    "sec": {
        "label": "AI 安全雷达 (sec)",
        "script": os.path.join(ROOT_DIR, "sec", "build_sec.py"),
        "site_env": "SEC_SITE_BASE",
        "site_path": "sec",
        "supports_no_translate": True,
        "supports_no_contributors": False,
        "supports_no_kev_cvss": True,
    },
}


def parse_only(raw):
    keys = [k.strip().lower() for k in raw.split(",") if k.strip()]
    if not keys:
        raise SystemExit("错误：--only 不能为空，可选值：ai, radar, sec")
    invalid = [k for k in keys if k not in PIPELINES]
    if invalid:
        raise SystemExit(f"错误：未知站点标识 {invalid}，可选值：{', '.join(PIPELINES.keys())}")
    # 去重并保持传入顺序
    return list(dict.fromkeys(keys))


def build_command(key, args):
    spec = PIPELINES[key]
    cmd = [sys.executable, spec["script"]]
    if args.date:
        cmd += ["--date", args.date]
    if args.no_translate and spec["supports_no_translate"]:
        cmd.append("--no-translate")
    if args.no_contributors and spec["supports_no_contributors"]:
        cmd.append("--no-contributors")
    if args.no_kev_cvss and spec["supports_no_kev_cvss"]:
        cmd.append("--no-kev-cvss")
    if args.allow_empty:
        cmd.append("--allow-empty")
    if args.verbose:
        cmd.append("-v")
    return cmd


def build_env(key, site_base):
    env = os.environ.copy()
    spec = PIPELINES[key]
    if site_base and not env.get(spec["site_env"]):
        env[spec["site_env"]] = f"{site_base.rstrip('/')}/{spec['site_path']}"
    return env


def main():
    ap = argparse.ArgumentParser(description="Aureole 站点群统一数据更新脚本")
    ap.add_argument("--only", default="ai,radar,sec", help="指定运行站点，逗号分隔（默认：ai,radar,sec）")
    ap.add_argument("--date", default=None, help="指定数据日期 YYYY-MM-DD")
    ap.add_argument("--no-translate", action="store_true", help="跳过中文翻译（透传给 ai 与 sec）")
    ap.add_argument("--no-contributors", action="store_true", help="跳过仓库贡献者抓取（透传给 radar）")
    ap.add_argument("--no-kev-cvss", action="store_true", help="跳过 KEV 的 NVD 单条补查（透传给 sec）")
    ap.add_argument("--allow-empty", action="store_true", help="允许空数据覆盖写入（透传给全部站点）")
    ap.add_argument("--site-base", default=None, help="站点根 URL，自动派生各子站 *_SITE_BASE（未单独设置时生效）")
    ap.add_argument("--fail-fast", action="store_true", help="任一站点失败时立即中止后续站点")
    ap.add_argument("-v", "--verbose", action="store_true", help="透传 -v 给子脚本")
    args = ap.parse_args()

    keys = parse_only(args.only)
    if args.date:
        validate_date(args.date)

    has_gh_tok = bool(get_github_token())
    has_nvd_key = bool(os.environ.get("NVD_API_KEY", "").strip())
    print(f"=== Aureole 统一更新开始：{', '.join(keys)} ===")
    print(f"    认证状态：GitHub={'已配置' if has_gh_tok else '匿名'} · NVD={'已配置' if has_nvd_key else '匿名'}")

    results = []
    for key in keys:
        spec = PIPELINES[key]
        cmd = build_command(key, args)
        env = build_env(key, args.site_base)
        print(f"\n>>> [{key}] {spec['label']}")
        t0 = time.monotonic()
        proc = subprocess.run(cmd, cwd=ROOT_DIR, env=env)
        elapsed = time.monotonic() - t0
        results.append((key, spec["label"], proc.returncode, elapsed))
        if proc.returncode != 0 and args.fail_fast:
            print(f"✗ [{key}] 失败 (exit={proc.returncode})，--fail-fast 已中止后续任务", file=sys.stderr)
            break

    print("\n=== 更新汇总 ===")
    failed = 0
    for key, label, code, elapsed in results:
        status = "OK" if code == 0 else f"FAIL(exit={code})"
        if code != 0:
            failed += 1
        print(f"  - {key:<5} {label:<26} {status:<14} {elapsed:5.1f}s")

    if failed:
        print(f"\n存在 {failed} 个站点更新失败。", file=sys.stderr)
        sys.exit(1)
    print("\n全部站点更新完成。")


if __name__ == "__main__":
    main()
