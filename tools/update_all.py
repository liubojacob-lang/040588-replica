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
from concurrent.futures import ThreadPoolExecutor, as_completed
import os
import subprocess
import sys
import time

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from tools.pipeline_common import get_github_token, update_sitemap_xml, validate_date  # noqa: E402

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


def run_one_pipeline(key, args, capture=False):
    spec = PIPELINES[key]
    cmd = build_command(key, args)
    env = build_env(key, args.site_base)
    t0 = time.monotonic()
    if capture:
        proc = subprocess.run(
            cmd,
            cwd=ROOT_DIR,
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        return key, spec["label"], proc.returncode, time.monotonic() - t0, proc.stdout or ""
    print(f"\n>>> [{key}] {spec['label']}", flush=True)
    proc = subprocess.run(cmd, cwd=ROOT_DIR, env=env)
    return key, spec["label"], proc.returncode, time.monotonic() - t0, ""


def main():
    ap = argparse.ArgumentParser(description="Aureole 站点群统一数据更新脚本")
    ap.add_argument("--only", default="ai,radar,sec", help="指定运行站点，逗号分隔（默认：ai,radar,sec）")
    ap.add_argument("--date", default=None, help="指定数据日期 YYYY-MM-DD")
    ap.add_argument("--no-translate", action="store_true", help="跳过中文翻译（透传给 ai 与 sec）")
    ap.add_argument("--no-contributors", action="store_true", help="跳过仓库贡献者抓取（透传给 radar）")
    ap.add_argument("--no-kev-cvss", action="store_true", help="跳过 KEV 的 NVD 单条补查（透传给 sec）")
    ap.add_argument("--allow-empty", action="store_true", help="允许空数据覆盖写入（透传给全部站点）")
    ap.add_argument("--site-base", default=None, help="站点根 URL，自动派生各子站 *_SITE_BASE（未单独设置时生效）")
    ap.add_argument("--sequential", action="store_true", help="按顺序串行执行各站点（默认多站并行）")
    ap.add_argument("--fail-fast", action="store_true", help="任一站点失败时立即中止后续站点（自动切换串行模式）")
    ap.add_argument("-v", "--verbose", action="store_true", help="透传 -v 给子脚本")
    args = ap.parse_args()

    keys = parse_only(args.only)
    if args.date:
        validate_date(args.date)

    parallel = len(keys) > 1 and not args.sequential and not args.fail_fast
    has_gh_tok = bool(get_github_token())
    has_nvd_key = bool(os.environ.get("NVD_API_KEY", "").strip())
    mode_label = f"并行({len(keys)}路)" if parallel else "串行"
    print(f"=== Aureole 统一更新开始：{', '.join(keys)} [{mode_label}] ===", flush=True)
    print(f"    认证状态：GitHub={'已配置' if has_gh_tok else '匿名'} · NVD={'已配置' if has_nvd_key else '匿名'}", flush=True)

    wall_t0 = time.monotonic()
    results_map = {}

    if parallel:
        with ThreadPoolExecutor(max_workers=len(keys)) as pool:
            fut_map = {pool.submit(run_one_pipeline, k, args, True): k for k in keys}
            for fut in as_completed(fut_map):
                key, label, code, elapsed, output = fut.result()
                results_map[key] = (key, label, code, elapsed)
                print(f"\n>>> [{key}] {label} ({elapsed:.1f}s)", flush=True)
                if output:
                    print(output.rstrip(), flush=True)
        results = [results_map[k] for k in keys if k in results_map]
    else:
        results = []
        for key in keys:
            k, label, code, elapsed, _ = run_one_pipeline(key, args, capture=False)
            results.append((k, label, code, elapsed))
            if code != 0 and args.fail_fast:
                print(f"✗ [{k}] 失败 (exit={code})，--fail-fast 已中止后续任务", file=sys.stderr)
                break

    wall_elapsed = time.monotonic() - wall_t0
    succeeded = sum(1 for _, _, code, _ in results if code == 0)
    if succeeded and not args.date:
        try:
            update_sitemap_xml(ROOT_DIR, site_base=args.site_base or "https://860608.xyz")
        except Exception as e:  # noqa: BLE001
            print(f"  [warn] sitemap.xml 更新失败: {e}", file=sys.stderr)

    print(f"\n=== 更新汇总（总耗时 {wall_elapsed:.1f}s）===")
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
