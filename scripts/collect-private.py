import json, subprocess, datetime, collections, pathlib, shutil, sys, base64
GH = shutil.which('gh') or r'C:\Program Files\GitHub CLI\gh.exe'
def gh(*args, payload=None):
    result = subprocess.run([GH, 'api', *args, '--input', '-'] if payload else [GH, 'api', *args],
        input=json.dumps(payload).encode() if payload else None, capture_output=True)
    if result.returncode:
        raise RuntimeError('GitHub API request failed. No private details logged.')
    return json.loads(result.stdout)

def query(q, **variables):
    response = gh('graphql', payload=dict(query=q, variables=variables))
    if response.get('errors'):
        raise RuntimeError('Incomplete private activity')
    return response['data']

def collect():
    now = datetime.datetime.now(datetime.timezone.utc)
    start = now.date() - datetime.timedelta(days=83)
    since = start.isoformat() + 'T00:00:00Z'
    days = collections.Counter()
    cursor = None
    count = 0
    fields = """history(first:100,since:$since,after:$page){
        nodes{committedDate} pageInfo{hasNextPage endCursor}
    }"""
    while True:
        user = query("""query($cursor:String,$since:GitTimestamp!,$page:String){
          viewer{login repositories(first:15,after:$cursor,privacy:PRIVATE,ownerAffiliations:OWNER){
            totalCount pageInfo{hasNextPage endCursor}
            nodes{id defaultBranchRef{target{... on Commit{oid """+fields+"""}}}}
          }}
        }""", cursor=cursor,since=since,page=None)['viewer']
        if user['login'] != 'nickzsche':
            raise RuntimeError('Unexpected account')
        repos = user['repositories']
        for repo in repos['nodes']:
            count += 1
            if not repo['defaultBranchRef']:
                continue
            tip = repo['defaultBranchRef']['target']
            history = tip['history']
            while True:
                for item in history['nodes']:
                    date = item['committedDate'][:10]
                    if start.isoformat() <= date <= now.date().isoformat():
                        days[date] += 1
                if not history['pageInfo']['hasNextPage']:
                    break
                history = query("""query($id:ID!,$oid:GitObjectID!,$since:GitTimestamp!,$page:String){
                    node(id:$id){... on Repository{object(oid:$oid){... on Commit{"""+fields+"""}}}}
                }""",id=repo['id'],oid=tip['oid'],since=since,page=history['pageInfo']['endCursor'])['node']['object']['history']
        if not repos['pageInfo']['hasNextPage']:
            break
        cursor = repos['pageInfo']['endCursor']
    if count != repos['totalCount'] or not count:
        raise RuntimeError('Incomplete repository count')
    return dict(asOf=now.date().isoformat(), repositories=count, days=dict(sorted(days.items())))

if __name__ == '__main__':
    data = collect()
    print(data['repositories'], 'repositories,', sum(data['days'].values()), 'commits,', len(data['days']), 'days')
    content = (json.dumps(data, indent=2)+'\n').encode()
    if sys.argv[1:] == ['--publish']:
        endpoint = 'repos/nickzsche/nickzsche/contents/assets/profile/private-totals.json'
        current = gh(endpoint)
        if base64.b64decode(current['content']) != content:
            gh(endpoint, '--method', 'PUT', payload=dict(message='chore(profile): refresh anonymous activity totals',
                branch='main',sha=current['sha'],content=base64.b64encode(content).decode()))
    else:
        pathlib.Path('assets/profile/private-totals.json').write_bytes(content)
