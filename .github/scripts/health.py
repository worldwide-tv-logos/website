"""Health check (workflow `health`, every day): what went wrong, for Claude to fix it in the same workflow.

- the last run on main of a workflow failed (in the last eight days): the contract of the published files, the
  checks of the code, the clock;
- the website does not answer (SITE_URL, the repository variable of its address, when it is set);
- a pull request of the bot still open after two days.

The list is written to temp/health.md (and the number to the workflow output `problems`); one issue labelled
`health` keeps the last list and what Claude did, and is closed when all is clear. Uses the GitHub CLI (GH_TOKEN).
"""
from __future__ import annotations

import datetime
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

TITLE = 'Health check'
LABEL = 'health'
IGNORED = {'pages-build-deployment'}


def gh(*args: str) -> str:
    return subprocess.run(['gh', *args], capture_output=True, text=True, check=True).stdout


# Cloudflare (worldwide-tv.dev, cdn.worldwide-tv.dev) refuses the default User-Agent of urllib (Python-urllib) with
# HTTP 403: every request names itself
USER_AGENT = 'worldwide-tv-website-workflows (+https://github.com/worldwide-tv-logos/website)'


def read_json(url: str, timeout: int):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': USER_AGENT}),
                                timeout=timeout) as r:
        return json.load(r)


def ago(iso: str, now: datetime.datetime) -> float:
    return (now - datetime.datetime.fromisoformat(iso)).total_seconds() / 86400


def site_down() -> list[str]:
    site = os.environ.get('SITE_URL', '').rstrip('/')
    if not site:
        return []
    try:
        health = read_json(f'{site}/api/health', 60)
    except Exception as exc:  # noqa: BLE001
        return [f'- website: {site}/api/health does not answer ({exc})']
    return [] if health.get('ok') else [f'- website: {site}/api/health answers {health}']


def problems(now: datetime.datetime) -> list[str]:
    out = site_down()
    runs = json.loads(gh('run', 'list', '--branch', 'main', '--limit', '200', '--json',
                         'workflowName,status,conclusion,url,createdAt'))
    latest: dict[str, dict] = {}
    for r in runs:                                   # newest first
        if r['status'] == 'completed' and r['workflowName'] not in latest and r['conclusion'] != 'skipped':
            latest[r['workflowName']] = r
    for name, r in sorted(latest.items()):
        if name not in IGNORED and r['conclusion'] in ('failure', 'startup_failure', 'timed_out') \
                and ago(r['createdAt'], now) <= 8:
            out.append(f'- workflow **{name}**: last run {r["conclusion"]} ({r["createdAt"][:10]}): {r["url"]}')
    for p in json.loads(gh('pr', 'list', '--state', 'open', '--limit', '100', '--json',
                           'number,title,author,createdAt')):
        days = ago(p['createdAt'], now)
        if p['author'].get('login', '').startswith(('github-actions', 'app/github-actions')) and days > 2:
            out.append(f'- pull request #{p["number"]} of the bot open for {days:.0f} days: {p["title"]}')
    return out


def main() -> int:
    now = datetime.datetime.now(datetime.UTC)
    found = problems(now)
    Path('temp').mkdir(exist_ok=True)
    Path('temp/health.md').write_text('\n'.join(found) + '\n', encoding='utf-8')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            f.write(f'problems={len(found)}\n')
    issues = json.loads(gh('issue', 'list', '--state', 'open', '--label', LABEL, '--limit', '5', '--json', 'number'))
    number = issues[0]['number'] if issues else None
    if not found:
        if number:
            gh('issue', 'close', str(number), '--comment', f'All clear on {now:%Y-%m-%d}: closed.')
        print('all clear')
        return 0
    body = (f'Checked on {now:%Y-%m-%d %H:%M} UTC by the `health` workflow (every day; Claude fixes what is listed in '
            'the same run and comments here; closed when all is clear).\n\n' + '\n'.join(found) + '\n')
    if number:
        gh('issue', 'edit', str(number), '--body', body)
    else:
        subprocess.run(['gh', 'label', 'create', LABEL, '--color', 'd93f0b', '--description',
                        'something went wrong: fixed by Claude in the health workflow'],
                       capture_output=True, check=False)
        gh('issue', 'create', '--title', TITLE, '--label', LABEL, '--body', body)
    print('\n'.join(found))
    return 0


if __name__ == '__main__':
    sys.exit(main())
