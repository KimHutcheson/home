"""Audit every topic in the Mathematics Codex, with no external dependencies.
python mathematics-codex/tools/audit_content.py
python mathematics-codex/tools/audit_content.py --inventory
"""
import argparse, collections, csv, html.parser, json, pathlib, re, urllib.parse
base=pathlib.Path(__file__).resolve().parents[1]
class Links(html.parser.HTMLParser):
    def __init__(self): super().__init__(convert_charrefs=True);self.refs=[];self.ids=set();self.body_node=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:self.ids.add(a['id'])
        if tag=='body':self.body_node=a.get('data-node')
        for key in ('href','src'):
            if key in a:self.refs.append(a[key])
def audit(write=False):
    manifest=json.loads((base/'manifest.json').read_text())
    tree=json.loads((base/'assets/tree-data.js').read_text().strip().removeprefix("window.MATH_TREE = ").rstrip(";"))
    def walk(n):
        yield n['id'],n['file']
        for c in n['children']:yield from walk(c)
    records=manifest['nodes']; targets=[(n['id'],n['file']) for n in records]
    assert len({x[0] for x in targets})==len(targets)==len({x[1] for x in targets})
    assert set(walk(tree))==set(targets)
    assert set(p.name for p in base.glob('*.html'))=={x[1] for x in targets}|{'index.html'}
    errors=[]; statuses=collections.Counter(); rows=[]; links=0
    for n in records:
        p=base/n['file'];s=p.read_text();parser=Links();parser.feed(s)
        if parser.body_node!=n['id']:errors.append((p.name,'body ID mismatch'))
        m=re.search(r'<p class="kicker">(.*?)</p>',s)
        if not m:errors.append((p.name,'status missing'));continue
        status=m.group(1);statuses[status]+=1
        if status=='Article' and 'does not yet contain a full original article' in s:errors.append((p.name,'placeholder marked article'))
        rows.append((n['id'],n['name'],p.name,' > '.join(n['path']),status))
        for ref in parser.refs:
            url=urllib.parse.urlsplit(ref)
            if url.scheme or url.netloc or not url.path:continue
            destination=p.parent/urllib.parse.unquote(url.path);links+=1
            if not destination.exists():errors.append((p.name,ref))
    assert statuses==manifest['page_types'], (statuses,manifest['page_types'])
    print(f'{len(targets)} unique tree records; {links} local references verified')
    print(dict(statuses));print(f'{len(errors)} structural errors')
    for e in errors[:50]:print(*e)
    if write:
        with (base/'codex-content-inventory.csv').open('w',newline='') as f:
            w=csv.writer(f,lineterminator='\n');w.writerow(['node_id','title','file','taxonomy_path','status']);w.writerows(rows)
    if errors:raise SystemExit(1)
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--inventory',action='store_true')
    audit(parser.parse_args().inventory)
