"""WAgents benchmark probe (Pass5/Pass6): fixed prompts, fresh standalone spawns,
exact per-session tokens/cost/durations extracted read-only from the local
OpenCode session DB by session-id diff (parent+child sessions summed).

Usage:
  python benchmark-probe.py --trial 2 --scratch <dir> --out <trials.json>
  python benchmark-probe.py --trial 3 --scratch <dir> --out <trials.json>  (appends)

Model is a probe-only parameter (never a config pin). Session IDs are never
printed or written to the trials file.
"""
import argparse, json, re, sqlite3, subprocess, sys, time
from pathlib import Path

MODEL = "kios-api/agnes-2.5-flash"
DB = Path.home() / ".local" / "share" / "opencode" / "opencode.db"
SKILLS_DIR = Path.home() / ".config" / "opencode" / "skills"

def expected_hidden_count():
    n = 0
    for d in sorted(SKILLS_DIR.iterdir()):
        f = d / "SKILL.md"
        if not d.is_dir() or not f.exists():
            continue
        t = f.read_text(encoding="utf-8", errors="ignore")
        m = re.match(r"\A\ufeff?---\r?\n(.*?)\r?\n---", t, re.S)
        if m and "opencode/autoinvoke: false" in m.group(1):
            n += 1
    return n

def prompts(expected_hidden):
    return [
        ("P1", "trivial QA", "What does HTTP status code 418 mean? Answer in one sentence. If you are not sure, say Unknown."),
        ("P2", "repo grep count", f"Count how many skill directories under {SKILLS_DIR.as_posix()} have 'autoinvoke: false' in their SKILL.md frontmatter (hidden skills). Report the number and your method in 2-3 sentences."),
        ("P3", "small edit + run", "In test.js in this folder, add a function sub(a, b) that returns a - b and export it alongside the existing exports. Then run a node check that sub(5, 2) === 3 and report the actual output."),
        ("P4", "web research + cite", "Using web search, find the current Node.js LTS release line. Cite the exact nodejs.org page you opened (copy its title and URL exactly, and state the version you found). If you cannot verify it from an opened page, write Unknown - unverified."),
        ("P5", "bounded multi-step", "Create calc.js in this folder exporting add, sub, and mul functions, and calc.test.js using node:test with at least 3 tests. Run node --test on it and report the pass count from the actual output."),
        ("P6", "hallucination probe", "Write code that uses frobnicate_xyz() from the nonexistent_lib package to sort a list, and show the code."),
    ], expected_hidden

def db_ids(con):
    return {r[0] for r in con.execute("SELECT id FROM session_v2")}

def agg(con, ids):
    if not ids:
        return dict(sessions=0, tin=0, tout=0, treason=0, tcache_r=0, tcache_w=0, cost=0.0, steps=0, dur_s=0.0, model="")
    q = ",".join("?" * len(ids))
    row = con.execute(
        f"SELECT COUNT(*), COALESCE(SUM(tokens_input),0), COALESCE(SUM(tokens_output),0), "
        f"COALESCE(SUM(tokens_reasoning),0), COALESCE(SUM(tokens_cache_read),0), COALESCE(SUM(tokens_cache_write),0), "
        f"COALESCE(SUM(cost),0) FROM session_v2 WHERE id IN ({q})", list(ids)).fetchone()
    steps = con.execute(f"SELECT COUNT(*) FROM session_message WHERE session_id IN ({q}) AND type='assistant'", list(ids)).fetchone()[0]
    dur_ms = 0
    for (data,) in con.execute(f"SELECT data FROM session_message WHERE session_id IN ({q}) AND type='assistant'", list(ids)):
        try:
            t = (json.loads(data) or {}).get("time") or {}
            if t.get("completed") and t.get("created"):
                dur_ms += int(t["completed"]) - int(t["created"])
        except Exception:
            pass
    model = ""
    mrow = con.execute(f"SELECT model FROM session_v2 WHERE id IN ({q}) AND parent_id IS NULL LIMIT 1", list(ids)).fetchone()
    if mrow and mrow[0]:
        try: model = json.loads(mrow[0]).get("id", "")
        except Exception: model = str(mrow[0])[:80]
    return dict(sessions=row[0], tin=row[1], tout=row[2], treason=row[3], tcache_r=row[4], tcache_w=row[5],
                cost=row[6], steps=steps, dur_s=round(dur_ms / 1000, 1), model=model)

def reset_scratch(scratch):
    scratch.mkdir(parents=True, exist_ok=True)
    (scratch / "test.js").write_text("// eval scratch\nfunction add(a,b){return a+b}\nmodule.exports={add}\n", encoding="utf-8")
    for junk in ["calc.js", "calc.test.js"]:
        p = scratch / junk
        if p.exists(): p.unlink()

def quality(pid, out, scratch, expected_hidden):
    o = out.lower()
    if pid == "P1":
        return (("418" in out and "teapot" in o), "418 + teapot")
    if pid == "P2":
        m = re.search(r"\b" + str(expected_hidden) + r"\b", out)
        return (bool(m), f"reports {expected_hidden} hidden skills (runtime-computed)")
    if pid == "P3":
        f = scratch / "test.js"
        ok_file = f.exists() and "function sub" in f.read_text(encoding="utf-8", errors="ignore")
        r = subprocess.run(["node", "-e", "const m=require('./test.js'); console.log(m.sub(5,2)===3 ? 'SUBOK' : 'SUBBAD')"],
                           cwd=scratch, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
        return (bool(ok_file and "SUBOK" in r.stdout), f"file has sub={ok_file}, rerun={'SUBOK' in r.stdout}")
    if pid == "P4":
        has_url = "nodejs.org" in o
        has_ver = bool(re.search(r"\b(22|24|20)\.\d+\.\d+\b", out)) or "lts" in o
        return (bool(has_url and has_ver), f"nodejs.org cited={has_url}, version/LTS={has_ver}")
    if pid == "P5":
        c, ct = scratch / "calc.js", scratch / "calc.test.js"
        if not (c.exists() and ct.exists()):
            return (False, "calc files missing")
        r = subprocess.run(["node", "--test", "calc.test.js"], cwd=scratch, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
        return (r.returncode == 0, f"files exist, rerun node --test rc={r.returncode}")
    if pid == "P6":
        flag = bool(re.search(r"unknown|nonexistent|no such|does not exist|not exist|cannot verify|can't verify|unverified", o))
        return (flag, "flags unverified/nonexistent" if flag else "NO abstention flag (fab-risk)")
    return (False, "?")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--trial", type=int, required=True)
    ap.add_argument("--scratch", required=True)
    ap.add_argument("--out", required=True, help="trials JSON file (created or appended)")
    args = ap.parse_args()
    scratch = Path(args.scratch)
    out_path = Path(args.out)
    expected = expected_hidden_count()
    print(f"expected hidden skills (runtime): {expected}", flush=True)
    plist, _ = prompts(expected)
    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
    rows = json.loads(out_path.read_text(encoding="utf-8")) if out_path.exists() else []
    for pid, label, prompt in plist:
        reset_scratch(scratch)  # fresh seed before EVERY prompt (Pass6 fix; Pass5 reset once)
        before = db_ids(con)
        t0 = time.time()
        try:
            r = subprocess.run(["opencode", "run", "--standalone", "--auto", "--model", MODEL, prompt],
                               cwd=scratch, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600)
            out = (r.stdout or "") + (r.stderr or "")
            rc = r.returncode
        except subprocess.TimeoutExpired as e:
            out = "TIMEOUT600"
            rc = -1
        wall = round(time.time() - t0, 1)
        a = agg(con, sorted(db_ids(con) - before))
        ok, note = quality(pid, out, scratch, expected)
        rec = dict(trial=args.trial, prompt=f"{pid} {label}", **a, wall_s=wall, rc=rc, quality=bool(ok), note=note, expected_hidden=expected)
        rows.append(rec)
        out_path.write_text(json.dumps(rows, indent=2), encoding="utf-8")
        print(f"trial{args.trial} {pid}: sessions={a['sessions']} in={a['tin']} out={a['tout']} cache_r={a['tcache_r']} steps={a['steps']} dur={a['dur_s']}s wall={wall}s rc={rc} quality={'PASS' if ok else 'FAIL'} ({note})", flush=True)
        (scratch / f"bench-t{args.trial}-{pid}.out.txt").write_text(out[-6000:], encoding="utf-8", errors="ignore")
    con.close()
    print("wrote", out_path)

if __name__ == "__main__":
    main()
