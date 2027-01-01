#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import json
import subprocess

def git(cmd):
    return subprocess.run(cmd, text=True, stdout=subprocess.PIPE).stdout.strip().splitlines()

def git_tags():
    cmd = ['git', 'tag', '--list', '--sort=version:refname']

    return [tag for tag in git(cmd) if '/' not in tag]

def git_branches():
    cmd = ['git', 'branch', '--remotes', '--format=%(refname:short)']

    return [branch.removeprefix('origin/') for branch in git(cmd)
            if branch not in ['origin/HEAD', 'origin']]

def main():
    tags = git_tags()
    latest = f'refs/tags/{tags[-1]}' if tags else 'refs/heads/main'
    builds = [{'ref': latest, 'path': 'scoreboard'}]

    for branch in git_branches():
        if '/' in branch:
            continue
        prefix = 'main' if branch == 'main' else f'experimental/{branch}'
        builds.append({'ref': f'refs/heads/{branch}', 'path': f'{prefix}/scoreboard'})

    print(json.dumps({'include': builds}))

if __name__ == '__main__':
    main()
